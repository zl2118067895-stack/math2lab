import {
  db,
  DEFAULT_GIST_CONFIG,
  getSetting,
  getSettingSync,
  setSetting,
  setSettingSync,
} from './database';
import type { BackupPayload, CustomQuestionRecord, GistConfig } from '../types';

const GIST_FILENAME = 'math2lab-sync-data.json';

export async function buildBackupPayload(): Promise<BackupPayload> {
  const [
    topicProgress,
    attempts,
    mistakes,
    flashcards,
    customNotes,
    customQuestions,
    dailyActivity,
    videoProgress,
    customVideos,
    warmupSolvedIds,
  ] = await Promise.all([
    db.topicProgress.toArray(),
    db.attempts.toArray(),
    db.mistakes.toArray(),
    db.flashcards.toArray(),
    db.customNotes.toArray(),
    db.customQuestions.toArray(),
    db.dailyActivity.toArray(),
    db.videoProgress.toArray(),
    db.customVideos.toArray(),
    getSetting<string[]>('warmupSolvedIds', []),
  ]);

  return {
    schemaVersion: 1,
    app: 'Math2Lab',
    exportedAt: new Date().toISOString(),
    data: {
      topicProgress,
      attempts,
      mistakes,
      flashcards,
      customNotes,
      customQuestions,
      dailyActivity,
      videoProgress,
      customVideos,
      warmupSolvedIds,
    },
  };
}

export function validateBackupPayload(raw: unknown): BackupPayload {
  if (!raw || typeof raw !== 'object') {
    throw new Error('备份文件格式无效：必须是 JSON 对象');
  }
  const obj = raw as Partial<BackupPayload>;
  if (obj.app !== 'Math2Lab' || obj.schemaVersion !== 1 || !obj.data) {
    throw new Error('无法识别的 Math2Lab 备份文件（请确认 schemaVersion = 1 且 app = "Math2Lab"）');
  }
  return obj as BackupPayload;
}

export async function restoreBackupPayload(
  payload: BackupPayload,
  mode: 'replace' | 'merge' = 'replace'
): Promise<{ counts: Record<string, number> }> {
  const validated = validateBackupPayload(payload);
  const { data } = validated;

  await db.transaction(
    'rw',
    [
      db.topicProgress,
      db.attempts,
      db.mistakes,
      db.flashcards,
      db.customNotes,
      db.customQuestions,
      db.dailyActivity,
      db.videoProgress,
      db.customVideos,
    ],
    async () => {
      if (mode === 'replace') {
        await Promise.all([
          db.topicProgress.clear(),
          db.attempts.clear(),
          db.mistakes.clear(),
          db.flashcards.clear(),
          db.customNotes.clear(),
          db.customQuestions.clear(),
          db.dailyActivity.clear(),
          db.videoProgress.clear(),
          db.customVideos.clear(),
        ]);
      }

      if (data.topicProgress?.length) await db.topicProgress.bulkPut(data.topicProgress);
      if (data.attempts?.length) {
        const sanitizedAttempts = data.attempts.map(({ id: _id, ...rest }) => rest);
        if (mode === 'replace') {
          await db.attempts.bulkAdd(sanitizedAttempts);
        } else {
          const existing = await db.attempts.toArray();
          const sigs = new Set(existing.map((a) => `${a.questionId}|${a.attemptedAt}`));
          const fresh = sanitizedAttempts.filter((a) => !sigs.has(`${a.questionId}|${a.attemptedAt}`));
          if (fresh.length) await db.attempts.bulkAdd(fresh);
        }
      }
      if (data.mistakes?.length) await db.mistakes.bulkPut(data.mistakes);
      if (data.flashcards?.length) await db.flashcards.bulkPut(data.flashcards);
      if (data.customNotes?.length) await db.customNotes.bulkPut(data.customNotes);
      if (data.customQuestions?.length) await db.customQuestions.bulkPut(data.customQuestions);
      if (data.dailyActivity?.length) await db.dailyActivity.bulkPut(data.dailyActivity);
      if (data.videoProgress?.length) await db.videoProgress.bulkPut(data.videoProgress);
      if (data.customVideos?.length) await db.customVideos.bulkPut(data.customVideos);
    }
  );

  if (Array.isArray(data.warmupSolvedIds)) {
    if (mode === 'replace') {
      await setSetting<string[]>('warmupSolvedIds', data.warmupSolvedIds);
    } else {
      const existingWarmup = await getSetting<string[]>('warmupSolvedIds', []);
      await setSetting<string[]>(
        'warmupSolvedIds',
        Array.from(new Set([...existingWarmup, ...data.warmupSolvedIds]))
      );
    }
  }

  return {
    counts: {
      topicProgress: data.topicProgress?.length ?? 0,
      attempts: data.attempts?.length ?? 0,
      mistakes: data.mistakes?.length ?? 0,
      flashcards: data.flashcards?.length ?? 0,
      customNotes: data.customNotes?.length ?? 0,
      customQuestions: data.customQuestions?.length ?? 0,
      dailyActivity: data.dailyActivity?.length ?? 0,
      videoProgress: data.videoProgress?.length ?? 0,
      customVideos: data.customVideos?.length ?? 0,
    },
  };
}

export function triggerJsonDownload(filename: string, obj: unknown): void {
  const blob = new Blob([JSON.stringify(obj, null, 2)], { type: 'application/json;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export function triggerTextDownload(filename: string, content: string, mime = 'text/markdown;charset=utf-8'): void {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export async function pushToGitHubGist(config: GistConfig): Promise<{ gistId: string; syncedAt: string; created: boolean }> {
  const token = config.token.trim();
  if (!token) throw new Error('请先填写 GitHub Personal Access Token（需包含 gist 权限）');

  // Persist credentials immediately before network call so iOS background kills never lose them
  setSettingSync<GistConfig>('gistConfig', { ...config, token, gistId: config.gistId.trim() });

  const payload = await buildBackupPayload();
  const content = JSON.stringify(payload, null, 2);
  const headers: Record<string, string> = {
    Authorization: `Bearer ${token}`,
    Accept: 'application/vnd.github+json',
    'Content-Type': 'application/json',
  };

  let gistId = config.gistId.trim();
  let created = false;

  if (!gistId) {
    const res = await fetch('https://api.github.com/gists', {
      method: 'POST',
      headers,
      body: JSON.stringify({
        description: 'Math2Lab 考研数学二学习进度与错题本私有云同步数据',
        public: false,
        files: {
          [GIST_FILENAME]: { content },
        },
      }),
    });
    if (!res.ok) {
      const errText = await res.text();
      throw new Error(`创建私有 Gist 失败（HTTP ${res.status}）：${errText.slice(0, 180)}`);
    }
    const json = (await res.json()) as { id: string };
    gistId = json.id;
    created = true;
  } else {
    const res = await fetch(`https://api.github.com/gists/${encodeURIComponent(gistId)}`, {
      method: 'PATCH',
      headers,
      body: JSON.stringify({
        description: 'Math2Lab 考研数学二学习进度与错题本私有云同步数据',
        files: {
          [GIST_FILENAME]: { content },
        },
      }),
    });
    if (!res.ok) {
      const errText = await res.text();
      throw new Error(`更新 Gist 失败（HTTP ${res.status}）：${errText.slice(0, 180)}`);
    }
  }

  const syncedAt = new Date().toISOString();
  await setSetting<GistConfig>('gistConfig', {
    token,
    gistId,
    lastSyncAt: syncedAt,
    lastSyncDirection: 'push',
  });

  return { gistId, syncedAt, created };
}

export async function pullFromGitHubGist(
  config: GistConfig,
  mode: 'replace' | 'merge' = 'merge'
): Promise<{ syncedAt: string; counts: Record<string, number> }> {
  const token = config.token.trim();
  const gistId = config.gistId.trim();
  if (!token) throw new Error('请先填写 GitHub Personal Access Token');
  if (!gistId) throw new Error('请先填写 Gist ID（或先在另一台设备上点击一次“推送到云端”自动生成）');

  // Persist credentials immediately before network call so iOS background kills never lose them
  setSettingSync<GistConfig>('gistConfig', { ...config, token, gistId });

  const res = await fetch(`https://api.github.com/gists/${encodeURIComponent(gistId)}`, {
    headers: {
      Authorization: `Bearer ${token}`,
      Accept: 'application/vnd.github+json',
    },
  });

  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`拉取 Gist 失败（HTTP ${res.status}）：${errText.slice(0, 180)}`);
  }

  const json = (await res.json()) as {
    files?: Record<string, { content?: string; raw_url?: string; truncated?: boolean }>;
  };

  const fileObj = json.files?.[GIST_FILENAME] ?? Object.values(json.files ?? {})[0];
  if (!fileObj) {
    throw new Error(`Gist 中未找到同步文件 ${GIST_FILENAME}`);
  }

  let rawText = fileObj.content ?? '';
  if (fileObj.truncated && fileObj.raw_url) {
    const rawRes = await fetch(fileObj.raw_url);
    rawText = await rawRes.text();
  }

  const parsed = JSON.parse(rawText) as BackupPayload;
  const { counts } = await restoreBackupPayload(parsed, mode);

  const syncedAt = new Date().toISOString();
  await setSetting<GistConfig>('gistConfig', {
    token,
    gistId,
    lastSyncAt: syncedAt,
    lastSyncDirection: 'pull',
  });

  return { syncedAt, counts };
}

export function getGistConfigSync(): GistConfig {
  return getSettingSync<GistConfig>('gistConfig', DEFAULT_GIST_CONFIG);
}

export async function getGistConfig(): Promise<GistConfig> {
  return getSetting<GistConfig>('gistConfig', DEFAULT_GIST_CONFIG);
}

// Custom Question Bank Schema Validation
const VALID_MODULES = new Set(['m0', 'm1', 'm2', 'm3', 'm4', 'm5']);
const VALID_DIFFICULTIES = new Set(['foundation', 'standard', 'exam']);

export function parseAndValidateQuestionImport(raw: unknown): CustomQuestionRecord[] {
  const list = Array.isArray(raw)
    ? raw
    : raw && typeof raw === 'object' && Array.isArray((raw as { questions?: unknown[] }).questions)
      ? (raw as { questions: unknown[] }).questions
      : null;

  if (!list || list.length === 0) {
    throw new Error('JSON 题库格式无效：顶层应为题目数组，或包含非空 "questions" 数组的对象');
  }

  const nowIso = new Date().toISOString();
  return list.map((item, idx) => {
    if (!item || typeof item !== 'object') {
      throw new Error(`第 ${idx + 1} 题格式错误：不是有效对象`);
    }
    const q = item as Record<string, unknown>;
    const moduleId = String(q.moduleId ?? 'm1');
    if (!VALID_MODULES.has(moduleId)) {
      throw new Error(`第 ${idx + 1} 题 moduleId 无效（仅支持 m0 ~ m5，禁止非数二章节）`);
    }
    const stem = String(q.stem ?? '').trim();
    if (!stem) {
      throw new Error(`第 ${idx + 1} 题缺少题干 stem`);
    }
    const difficulty = VALID_DIFFICULTIES.has(String(q.difficulty))
      ? (String(q.difficulty) as CustomQuestionRecord['difficulty'])
      : 'standard';

    const type = q.type === 'choice' ? 'choice' : 'solve';
    const rawHints = Array.isArray(q.hints) ? q.hints.map(String) : [];
    const hints: [string, string] = [
      rawHints[0] || '先回顾本题所属章节的核心定义或公式。',
      rawHints[1] || '尝试进行标准变形（如通分、换元或求导/积分转化）。',
    ];
    const solutionSteps = Array.isArray(q.solutionSteps)
      ? q.solutionSteps.map(String)
      : q.solution
        ? String(q.solution).split('\n').filter(Boolean)
        : ['请参考标准答案核对每一步推导。'];

    return {
      id: String(q.id || `custom-${Date.now()}-${idx}`),
      moduleId: moduleId as CustomQuestionRecord['moduleId'],
      topicId: String(q.topicId || `${moduleId}-t1`),
      difficulty,
      type,
      title: String(q.title || `自定义题目 #${idx + 1}`),
      stem,
      options: Array.isArray(q.options)
        ? q.options.map((o: unknown, i: number) => {
            const opt = o as Record<string, unknown>;
            return {
              label: String(opt?.label || String.fromCharCode(65 + i)),
              text: String(opt?.text ?? opt ?? ''),
            };
          })
        : undefined,
      answer: String(q.answer ?? ''),
      hints,
      solutionSteps,
      source: String(q.source || '用户导入'),
      isCustom: true,
      createdAt: nowIso,
    };
  });
}
