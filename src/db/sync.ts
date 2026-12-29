import {
  db,
  DEFAULT_GIST_CONFIG,
  getSetting,
  getSettingSync,
  registerMutationHook,
  setSetting,
  setSettingSync,
} from './database';
import type { BackupPayload, CustomQuestionRecord, GistConfig, StudyGoalConfig } from '../types';

const GIST_FILENAME = 'math2lab-sync-data.json';

export type SyncStatusState = {
  state: 'idle' | 'syncing' | 'synced' | 'error';
  message?: string;
  lastSyncAt?: string;
};

type SyncListener = (status: SyncStatusState) => void;
const syncListeners = new Set<SyncListener>();
let currentSyncStatus: SyncStatusState = {
  state: 'idle',
  lastSyncAt: getSettingSync<GistConfig>('gistConfig', DEFAULT_GIST_CONFIG).lastSyncAt,
};

function emitSyncStatus(next: SyncStatusState) {
  currentSyncStatus = next;
  syncListeners.forEach((fn) => fn(next));
}

export function subscribeSyncStatus(fn: SyncListener): () => void {
  syncListeners.add(fn);
  fn(currentSyncStatus);
  return () => syncListeners.delete(fn);
}

let isApplyingRemoteRestore = false;
let autoPushTimer: ReturnType<typeof setTimeout> | null = null;

export function scheduleAutoPush(): void {
  if (isApplyingRemoteRestore) return;
  if (typeof navigator !== 'undefined' && !navigator.onLine) return;

  const cfg = getSettingSync<GistConfig>('gistConfig', DEFAULT_GIST_CONFIG);
  if (!cfg.token.trim() || !cfg.gistId.trim() || cfg.autoSync === false) return;

  if (autoPushTimer) clearTimeout(autoPushTimer);
  autoPushTimer = setTimeout(async () => {
    autoPushTimer = null;
    if (typeof navigator !== 'undefined' && !navigator.onLine) return;
    const latestCfg = await getGistConfig();
    if (!latestCfg.token.trim() || !latestCfg.gistId.trim() || latestCfg.autoSync === false) return;
    emitSyncStatus({ state: 'syncing', message: '自动上传中...' });
    try {
      const res = await pushToGitHubGist(latestCfg);
      emitSyncStatus({ state: 'synced', message: '已自动同步', lastSyncAt: res.syncedAt });
    } catch {
      emitSyncStatus({
        state: 'error',
        message: '自动上传失败（可稍后手动同步）',
        lastSyncAt: latestCfg.lastSyncAt,
      });
    }
  }, 2500);
}

registerMutationHook(scheduleAutoPush);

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
    studyGoal,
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
    getSetting<StudyGoalConfig | undefined>('studyGoal', undefined),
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
      studyGoal,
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

function isNewerIso(a?: string, b?: string): boolean {
  if (!a) return false;
  if (!b) return true;
  return new Date(a).getTime() >= new Date(b).getTime();
}

export async function restoreBackupPayload(
  payload: BackupPayload,
  mode: 'replace' | 'merge' = 'replace'
): Promise<{ counts: Record<string, number>; exportedAt: string }> {
  const validated = validateBackupPayload(payload);
  const { data } = validated;

  isApplyingRemoteRestore = true;
  try {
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

          if (data.topicProgress?.length) await db.topicProgress.bulkPut(data.topicProgress);
          if (data.attempts?.length) {
            const sanitizedAttempts = data.attempts.map(({ id: _id, ...rest }) => rest);
            await db.attempts.bulkAdd(sanitizedAttempts);
          }
          if (data.mistakes?.length) await db.mistakes.bulkPut(data.mistakes);
          if (data.flashcards?.length) await db.flashcards.bulkPut(data.flashcards);
          if (data.customNotes?.length) await db.customNotes.bulkPut(data.customNotes);
          if (data.customQuestions?.length) await db.customQuestions.bulkPut(data.customQuestions);
          if (data.dailyActivity?.length) await db.dailyActivity.bulkPut(data.dailyActivity);
          if (data.videoProgress?.length) await db.videoProgress.bulkPut(data.videoProgress);
          if (data.customVideos?.length) await db.customVideos.bulkPut(data.customVideos);
          return;
        }

        // Smart conflict-free merge mode (never lets stale data overwrite newer progress!)
        if (data.topicProgress?.length) {
          const existing = new Map((await db.topicProgress.toArray()).map((r) => [r.topicId, r]));
          const toPut = data.topicProgress.filter((incoming) => {
            const cur = existing.get(incoming.topicId);
            return !cur || isNewerIso(incoming.updatedAt, cur.updatedAt);
          });
          if (toPut.length) await db.topicProgress.bulkPut(toPut);
        }

        if (data.attempts?.length) {
          const sanitizedAttempts = data.attempts.map(({ id: _id, ...rest }) => rest);
          const existing = await db.attempts.toArray();
          const sigs = new Set(existing.map((a) => `${a.questionId}|${a.attemptedAt}`));
          const fresh = sanitizedAttempts.filter((a) => !sigs.has(`${a.questionId}|${a.attemptedAt}`));
          if (fresh.length) await db.attempts.bulkAdd(fresh);
        }

        if (data.mistakes?.length) {
          const existing = new Map((await db.mistakes.toArray()).map((r) => [r.questionId, r]));
          const toPut = data.mistakes.map((incoming) => {
            const cur = existing.get(incoming.questionId);
            if (!cur) return incoming;
            const incomingTime = incoming.lastReviewedAt || incoming.createdAt;
            const curTime = cur.lastReviewedAt || cur.createdAt;
            const newer = isNewerIso(incomingTime, curTime) ? incoming : cur;
            return {
              ...newer,
              tags: Array.from(new Set([...cur.tags, ...incoming.tags])),
              wrongCount: Math.max(cur.wrongCount, incoming.wrongCount),
              userNote: newer.userNote || cur.userNote || incoming.userNote,
            };
          });
          if (toPut.length) await db.mistakes.bulkPut(toPut);
        }

        if (data.flashcards?.length) {
          const existing = new Map((await db.flashcards.toArray()).map((r) => [r.formulaId, r]));
          const toPut = data.flashcards.filter((incoming) => {
            const cur = existing.get(incoming.formulaId);
            if (!cur) return true;
            return (
              incoming.reviewCount >= cur.reviewCount ||
              isNewerIso(incoming.lastReviewedAt || incoming.addedAt, cur.lastReviewedAt || cur.addedAt)
            );
          });
          if (toPut.length) await db.flashcards.bulkPut(toPut);
        }

        if (data.customNotes?.length) {
          const existing = new Map((await db.customNotes.toArray()).map((r) => [r.id, r]));
          const toPut = data.customNotes.filter((incoming) => {
            const cur = existing.get(incoming.id);
            return !cur || isNewerIso(incoming.updatedAt, cur.updatedAt);
          });
          if (toPut.length) await db.customNotes.bulkPut(toPut);
        }

        if (data.customQuestions?.length) {
          await db.customQuestions.bulkPut(data.customQuestions);
        }

        if (data.dailyActivity?.length) {
          const existing = new Map((await db.dailyActivity.toArray()).map((r) => [r.date, r]));
          const toPut = data.dailyActivity.map((incoming) => {
            const cur = existing.get(incoming.date);
            if (!cur) return incoming;
            return {
              date: incoming.date,
              questionsAnswered: Math.max(cur.questionsAnswered, incoming.questionsAnswered),
              correctCount: Math.max(cur.correctCount, incoming.correctCount),
              mistakesReviewed: Math.max(cur.mistakesReviewed, incoming.mistakesReviewed),
              flashcardsReviewed: Math.max(cur.flashcardsReviewed, incoming.flashcardsReviewed),
              pomodorosCompleted: Math.max(cur.pomodorosCompleted ?? 0, incoming.pomodorosCompleted ?? 0),
            };
          });
          if (toPut.length) await db.dailyActivity.bulkPut(toPut);
        }

        if (data.videoProgress?.length) {
          const existing = new Map((await db.videoProgress.toArray()).map((r) => [r.videoId, r]));
          const toPut = data.videoProgress.filter((incoming) => {
            const cur = existing.get(incoming.videoId);
            return !cur || isNewerIso(incoming.updatedAt, cur.updatedAt);
          });
          if (toPut.length) await db.videoProgress.bulkPut(toPut);
        }

        if (data.customVideos?.length) {
          await db.customVideos.bulkPut(data.customVideos);
        }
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

    if (data.studyGoal) {
      if (mode === 'replace') {
        await setSetting<StudyGoalConfig>('studyGoal', data.studyGoal);
      } else {
        const localGoal = await getSetting<StudyGoalConfig | undefined>('studyGoal', undefined);
        const incomingTime = data.studyGoal.updatedAt || validated.exportedAt;
        if (!localGoal || !localGoal.updatedAt || isNewerIso(incomingTime, localGoal.updatedAt)) {
          await setSetting<StudyGoalConfig>('studyGoal', {
            ...data.studyGoal,
            updatedAt: incomingTime,
          });
        }
      }
    }
  } finally {
    isApplyingRemoteRestore = false;
  }

  return {
    exportedAt: validated.exportedAt,
    counts: {
      topicProgress: data.topicProgress?.length ?? 0,
      attempts: data.attempts?.length ?? 0,
      mistakes: data.mistakes?.length ?? 0,
      flashcards: data.flashcards?.length ?? 0,
      customNotes: data.customNotes?.length ?? 0,
      customQuestions: data.customQuestions?.length ?? 0,
      dailyActivity: data.dailyActivity?.length ?? 0,
      videoProgress: data.videoProgress?.filter((v) => v.watched).length ?? 0,
      customVideos: data.customVideos?.length ?? 0,
      warmupSolvedIds: data.warmupSolvedIds?.length ?? 0,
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

  const autoSync = config.autoSync !== false;
  setSettingSync<GistConfig>('gistConfig', {
    ...config,
    token,
    gistId: config.gistId.trim(),
    autoSync,
  });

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
      cache: 'no-store',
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
      cache: 'no-store',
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
    autoSync,
    lastSyncAt: syncedAt,
    lastSyncDirection: 'push',
  });
  emitSyncStatus({ state: 'synced', message: '已推送到云端', lastSyncAt: syncedAt });

  return { gistId, syncedAt, created };
}

export async function pullFromGitHubGist(
  config: GistConfig,
  mode: 'replace' | 'merge' = 'merge'
): Promise<{ syncedAt: string; cloudExportedAt: string; counts: Record<string, number> }> {
  const token = config.token.trim();
  const gistId = config.gistId.trim();
  if (!token) throw new Error('请先填写 GitHub Personal Access Token');
  if (!gistId) throw new Error('请先填写 Gist ID（或先在另一台设备上点击一次“推送到云端”自动生成）');

  const autoSync = config.autoSync !== false;
  setSettingSync<GistConfig>('gistConfig', { ...config, token, gistId, autoSync });

  // Cache-bust query + no-store bypasses Safari & GitHub 60s GET cache!
  const res = await fetch(
    `https://api.github.com/gists/${encodeURIComponent(gistId)}?t=${Date.now()}`,
    {
      cache: 'no-store',
      headers: {
        Authorization: `Bearer ${token}`,
        Accept: 'application/vnd.github+json',
      },
    }
  );

  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`拉取 Gist 失败（HTTP ${res.status}）：${errText.slice(0, 180)}`);
  }

  const json = (await res.json()) as {
    updated_at?: string;
    files?: Record<string, { content?: string; raw_url?: string; truncated?: boolean }>;
  };

  const fileObj = json.files?.[GIST_FILENAME] ?? Object.values(json.files ?? {})[0];
  if (!fileObj) {
    throw new Error(`Gist 中未找到同步文件 ${GIST_FILENAME}`);
  }

  let rawText = fileObj.content ?? '';
  if (fileObj.truncated && fileObj.raw_url) {
    const sep = fileObj.raw_url.includes('?') ? '&' : '?';
    const rawRes = await fetch(`${fileObj.raw_url}${sep}t=${Date.now()}`, { cache: 'no-store' });
    rawText = await rawRes.text();
  }

  const parsed = JSON.parse(rawText) as BackupPayload;
  const { counts, exportedAt } = await restoreBackupPayload(parsed, mode);

  const syncedAt = new Date().toISOString();
  await setSetting<GistConfig>('gistConfig', {
    token,
    gistId,
    autoSync,
    lastSyncAt: syncedAt,
    lastSyncDirection: 'pull',
  });
  emitSyncStatus({ state: 'synced', message: '已从云端拉取', lastSyncAt: syncedAt });

  return { syncedAt, cloudExportedAt: exportedAt || json.updated_at || syncedAt, counts };
}

/**
 * One-click smart bidirectional sync:
 * 1) Pull latest cloud snapshot (no-cache) and smart-merge with local
 * 2) Push merged result back so both devices hold the complete latest union!
 */
export async function smartBidirectionalSync(
  config?: GistConfig
): Promise<{ syncedAt: string; cloudExportedAt: string; counts: Record<string, number> }> {
  const cfg = config ?? (await getGistConfig());
  if (!cfg.token.trim()) throw new Error('请先在设置页填写 GitHub Personal Access Token');
  if (!cfg.gistId.trim()) {
    const pushed = await pushToGitHubGist(cfg);
    const payload = await buildBackupPayload();
    return {
      syncedAt: pushed.syncedAt,
      cloudExportedAt: pushed.syncedAt,
      counts: {
        topicProgress: payload.data.topicProgress.length,
        attempts: payload.data.attempts.length,
        mistakes: payload.data.mistakes.length,
        flashcards: payload.data.flashcards.length,
        customNotes: payload.data.customNotes.length,
        customQuestions: payload.data.customQuestions.length,
        videoProgress: payload.data.videoProgress?.filter((v) => v.watched).length ?? 0,
        warmupSolvedIds: payload.data.warmupSolvedIds?.length ?? 0,
      },
    };
  }

  emitSyncStatus({ state: 'syncing', message: '双向同步中...' });
  try {
    const pulled = await pullFromGitHubGist(cfg, 'merge');
    const pushed = await pushToGitHubGist({ ...cfg, autoSync: cfg.autoSync !== false });
    await setSetting<GistConfig>('gistConfig', {
      token: cfg.token.trim(),
      gistId: pushed.gistId,
      autoSync: cfg.autoSync !== false,
      lastSyncAt: pushed.syncedAt,
      lastSyncDirection: 'both',
    });
    emitSyncStatus({ state: 'synced', message: '双向同步完成', lastSyncAt: pushed.syncedAt });
    return {
      syncedAt: pushed.syncedAt,
      cloudExportedAt: pulled.cloudExportedAt,
      counts: pulled.counts,
    };
  } catch (err) {
    emitSyncStatus({
      state: 'error',
      message: err instanceof Error ? err.message : '同步失败',
      lastSyncAt: cfg.lastSyncAt,
    });
    throw err;
  }
}

export async function autoPullOnStartup(): Promise<void> {
  if (typeof navigator !== 'undefined' && !navigator.onLine) return;
  const cfg = await getGistConfig();
  if (!cfg.token.trim() || !cfg.gistId.trim() || cfg.autoSync === false) return;
  emitSyncStatus({ state: 'syncing', message: '正在同步云端进度...' });
  try {
    await pullFromGitHubGist(cfg, 'merge');
  } catch {
    emitSyncStatus({ state: 'idle', lastSyncAt: cfg.lastSyncAt });
  }
}

export function getGistConfigSync(): GistConfig {
  const cfg = getSettingSync<GistConfig>('gistConfig', DEFAULT_GIST_CONFIG);
  return { autoSync: true, ...cfg };
}

export async function getGistConfig(): Promise<GistConfig> {
  const cfg = await getSetting<GistConfig>('gistConfig', DEFAULT_GIST_CONFIG);
  return { autoSync: true, ...cfg };
}

// Custom Question Bank Schema Validation
const VALID_MODULES = new Set(['m0', 'm1', 'm2', 'm3', 'm4', 'm5', 'm6']);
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
      throw new Error(`第 ${idx + 1} 题 moduleId 无效（仅支持 m0 ~ m6 高数与线代章节，禁止非数二章节）`);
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
