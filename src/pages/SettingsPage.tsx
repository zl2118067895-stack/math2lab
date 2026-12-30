import React, { useEffect, useRef, useState } from 'react';
import { useCachedLiveQuery } from '../db/useCachedLiveQuery';
import {
  Bot,
  Check,
  CloudDownload,
  CloudUpload,
  Copy,
  Database,
  Download,
  Eye,
  EyeOff,
  Loader2,
  Monitor,
  Moon,
  RefreshCw,
  ShieldCheck,
  Smartphone,
  Sun,
  Upload,
} from 'lucide-react';
import {
  db,
  getSettingSync,
  getThemeSetting,
  saveThemeSetting,
  setSetting,
} from '../db/database';
import {
  buildBackupPayload,
  getGistConfig,
  getGistConfigSync,
  pullFromGitHubGist,
  pushToGitHubGist,
  restoreBackupPayload,
  smartBidirectionalSync,
  triggerJsonDownload,
  validateBackupPayload,
} from '../db/sync';
import { getAiConfig, getAiConfigSync, testAiConnection } from '../services/aiTutor';
import { getTodayDateKey } from '../utils/ebbinghaus';
import { MathText } from '../components/MathText';
import { IosSegmentedControl } from '../components/IosSegmentedControl';
import { showIosToast } from '../components/IosToast';
import { useUiMode } from '../contexts/UiModeContext';
import { applyThemeToDom, subscribeThemeChange } from '../utils/theme';
import type { AiConfig, GistConfig, ThemeMode } from '../types';

const AI_PRESETS = [
  { label: 'DeepSeek', baseUrl: 'https://api.deepseek.com/v1', model: 'deepseek-chat' },
  { label: 'OpenAI', baseUrl: 'https://api.openai.com/v1', model: 'gpt-4o-mini' },
  { label: 'SiliconFlow', baseUrl: 'https://api.siliconflow.cn/v1', model: 'Qwen/Qwen2.5-72B-Instruct' },
  { label: 'OpenRouter', baseUrl: 'https://openrouter.ai/api/v1', model: 'google/gemini-2.0-flash-001' },
];

export const SettingsPage: React.FC = () => {
  const { focusMode, toggleFocusMode } = useUiMode();
  const [theme, setTheme] = useState<ThemeMode>(() => getSettingSync<ThemeMode>('theme', 'system'));
  const [gist, setGist] = useState<GistConfig>(() => getGistConfigSync());
  const [ai, setAi] = useState<AiConfig>(() => getAiConfigSync());

  const updateGistField = (patch: Partial<GistConfig>) => {
    setGist((prev) => {
      const next = { ...prev, ...patch };
      void setSetting<GistConfig>('gistConfig', next);
      return next;
    });
  };

  const updateAiField = (patch: Partial<AiConfig>) => {
    setAi((prev) => {
      const next = { ...prev, ...patch };
      void setSetting<AiConfig>('aiConfig', next);
      return next;
    });
  };

  const [showGistToken, setShowGistToken] = useState(false);
  const [showAiKey, setShowAiKey] = useState(false);
  const [syncMode, setSyncMode] = useState<'merge' | 'replace'>('merge');
  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [toast, setToast] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [aiTestReply, setAiTestReply] = useState('');
  const [copiedId, setCopiedId] = useState(false);

  const backupInputRef = useRef<HTMLInputElement>(null);

  const dbStats = useCachedLiveQuery('settingsDbStats', async () => {
    const [topics, attempts, mistakes, flashcards, notes, customQs, videos, warmupRec] =
      await Promise.all([
        db.topicProgress.count(),
        db.attempts.count(),
        db.mistakes.count(),
        db.flashcards.count(),
        db.customNotes.count(),
        db.customQuestions.count(),
        db.videoProgress.filter((v) => v.watched).count(),
        db.settings.get('warmupSolvedIds'),
      ]);
    let warmup = 0;
    if (warmupRec?.value) {
      try {
        warmup = (JSON.parse(warmupRec.value) as string[]).length;
      } catch {
        warmup = 0;
      }
    } else {
      warmup = getSettingSync<string[]>('warmupSolvedIds', []).length;
    }
    return { topics, attempts, mistakes, flashcards, notes, customQs, videos, warmup };
  }, [], { topics: 0, attempts: 0, mistakes: 0, flashcards: 0, notes: 0, customQs: 0, videos: 0, warmup: 0 });

  useEffect(() => {
    getThemeSetting().then((saved) => {
      setTheme(saved);
      applyThemeToDom(saved);
    });
    const unsubTheme = subscribeThemeChange((mode) => {
      setTheme(mode);
    });
    getGistConfig().then((loaded) => {
      setGist((prev) => (prev.token || prev.gistId ? prev : loaded));
    });
    getAiConfig().then((loaded) => {
      setAi((prev) => (prev.apiKey ? prev : loaded));
    });
    return () => {
      unsubTheme();
    };
  }, []);

  const handleThemeChange = async (mode: ThemeMode) => {
    setTheme(mode);
    applyThemeToDom(mode);
    await saveThemeSetting(mode);
    const names: Record<ThemeMode, string> = { light: '浅色模式', dark: '深色模式', system: '跟随系统外观' };
    showIosToast(`已切换为${names[mode]}`, 'info');
  };

  const handleExportBackup = async () => {
    setBusyAction('export');
    setToast(null);
    try {
      const payload = await buildBackupPayload();
      triggerJsonDownload(`math2lab-backup-${getTodayDateKey()}.json`, payload);
      setToast({ type: 'ok', text: '已成功导出全量本地学习数据（不含任何敏感 Token/API Key）。' });
    } catch (err) {
      setToast({ type: 'err', text: err instanceof Error ? err.message : '导出失败' });
    } finally {
      setBusyAction(null);
    }
  };

  const handleImportBackup = async (file: File | null) => {
    if (!file) return;
    setBusyAction('import');
    setToast(null);
    try {
      const parsed = validateBackupPayload(JSON.parse(await file.text()));
      const { counts } = await restoreBackupPayload(parsed, syncMode);
      setToast({
        type: 'ok',
        text: `恢复成功（${syncMode === 'merge' ? '合并模式' : '覆盖模式'}）：错题 ${counts.mistakes}、刷题记录 ${counts.attempts}、记忆卡 ${counts.flashcards}、笔记 ${counts.customNotes}、自定义题 ${counts.customQuestions}。`,
      });
    } catch (err) {
      setToast({ type: 'err', text: err instanceof Error ? err.message : '备份导入失败' });
    } finally {
      setBusyAction(null);
    }
  };

  const handleSaveGistConfig = async () => {
    await setSetting<GistConfig>('gistConfig', gist);
    setToast({ type: 'ok', text: 'GitHub Gist 配置已保存到本地浏览器 IndexedDB。' });
  };

  const handleGistPush = async () => {
    setBusyAction('gist-push');
    setToast(null);
    try {
      const res = await pushToGitHubGist(gist);
      const updated: GistConfig = {
        ...gist,
        gistId: res.gistId,
        lastSyncAt: res.syncedAt,
        lastSyncDirection: 'push',
      };
      setGist(updated);
      setToast({
        type: 'ok',
        text: res.created
          ? `已自动创建私有 Gist 并推送成功！Gist ID：${res.gistId}（请复制到另一台设备）`
          : `已成功将本地进度推送到私有 Gist（${new Date(res.syncedAt).toLocaleTimeString()}）！`,
      });
    } catch (err) {
      setToast({ type: 'err', text: err instanceof Error ? err.message : '推送失败' });
    } finally {
      setBusyAction(null);
    }
  };

  const handleGistPull = async () => {
    setBusyAction('gist-pull');
    setToast(null);
    try {
      const res = await pullFromGitHubGist(gist, syncMode);
      setGist((prev) => ({ ...prev, lastSyncAt: res.syncedAt, lastSyncDirection: 'pull' }));
      const cloudTime = new Date(res.cloudExportedAt).toLocaleString();
      setToast({
        type: 'ok',
        text: `已从云端拉取并${syncMode === 'merge' ? '智能合并' : '完全覆盖'}（云端保存于 ${cloudTime}）：小初高热身 ${res.counts.warmupSolvedIds}、数二刷题 ${res.counts.attempts}、视频已看 ${res.counts.videoProgress}、考点 ${res.counts.topicProgress}、错题 ${res.counts.mistakes}、记忆卡 ${res.counts.flashcards}、笔记 ${res.counts.customNotes}。`,
      });
    } catch (err) {
      setToast({ type: 'err', text: err instanceof Error ? err.message : '拉取失败' });
    } finally {
      setBusyAction(null);
    }
  };

  const handleBidirectionalSync = async () => {
    setBusyAction('gist-both');
    setToast(null);
    try {
      const res = await smartBidirectionalSync(gist);
      const latest = await getGistConfig();
      setGist(latest);
      setToast({
        type: 'ok',
        text: `双向云同步完成（${new Date(res.syncedAt).toLocaleTimeString()}）：已将本机与云端全部进度合并并更新到私有 Gist！`,
      });
    } catch (err) {
      setToast({ type: 'err', text: err instanceof Error ? err.message : '双向同步失败' });
    } finally {
      setBusyAction(null);
    }
  };

  const handleSaveAiConfig = async () => {
    await setSetting<AiConfig>('aiConfig', ai);
    setToast({ type: 'ok', text: 'AI 分步答疑配置已保存到本地浏览器（仅存于本地 IndexedDB）。' });
  };

  const handleTestAi = async () => {
    setBusyAction('ai-test');
    setAiTestReply('');
    setToast(null);
    try {
      await setSetting<AiConfig>('aiConfig', ai);
      const msg = await testAiConnection(ai);
      setAiTestReply(msg);
      setToast({ type: 'ok', text: 'AI 接口连通性测试成功！' });
    } catch (err) {
      setToast({ type: 'err', text: err instanceof Error ? err.message : '连接测试失败' });
    } finally {
      setBusyAction(null);
    }
  };

  return (
    <div className="space-y-6 max-w-3xl">
      <section className="space-y-1 px-0.5">
        <h1 className="text-[28px] sm:text-[32px] font-bold tracking-tight text-[#1c1c1e] dark:text-white leading-tight">
          设置
        </h1>
        <p className="text-[13px] text-[#8e8e93]">
          外观偏好 · 本地备份 · GitHub Gist 云同步 · AI 助教
        </p>
      </section>

      {toast && (
        <div
          className={`ios-card px-4 py-3 text-xs sm:text-sm ${
            toast.type === 'ok'
              ? 'bg-[#34c759]/12 dark:bg-[#30d158]/15 text-[#1b7a32] dark:text-[#63e683]'
              : 'bg-[#ff3b30]/12 dark:bg-[#ff453a]/15 text-[#c92a22] dark:text-[#ff6961]'
          }`}
        >
          {toast.text}
        </div>
      )}

      {/* 0. Focus Learning Mode Switch */}
      <section className="space-y-2">
        <h2 className="text-[13px] font-semibold text-[#8e8e93] px-1">专注视图</h2>
        <button
          type="button"
          onClick={toggleFocusMode}
          role="switch"
          aria-checked={focusMode}
          className="ios-card ios-press w-full p-4 flex items-center justify-between gap-4 text-left"
        >
          <div className="min-w-0">
            <div className="text-[15px] font-semibold text-[#1c1c1e] dark:text-white">
              纯净学习模式
            </div>
            <div className="text-xs text-[#8e8e93] mt-0.5 leading-relaxed">
              隐藏倒计时、番茄钟、热力图、统计进度与非核心管理入口，只保留纯粹的数二学习内容；随时可通过顶栏或侧栏「更多」一键展开。
            </div>
          </div>
          <span
            className={`relative shrink-0 w-[51px] h-[31px] rounded-full transition-colors duration-200 ${
              focusMode ? 'bg-[#34c759]' : 'bg-black/[0.16] dark:bg-white/[0.22]'
            }`}
          >
            <span
              className={`absolute top-[2px] left-[2px] w-[27px] h-[27px] rounded-full bg-white shadow-sm transition-transform duration-200 ease-[cubic-bezier(0.28,1.2,0.36,1)] ${
                focusMode ? 'translate-x-[20px]' : 'translate-x-0'
              }`}
            />
          </span>
        </button>
      </section>

      {/* 1. Appearance (Sliding iOS Segmented Control) */}
      <section className="space-y-2">
        <h2 className="text-[13px] font-semibold text-[#8e8e93] px-1">外观</h2>
        <div className="ios-card p-3.5">
          <IosSegmentedControl
            className="w-full"
            value={theme}
            onChange={handleThemeChange}
            options={[
              { value: 'light', label: '浅色', icon: <Sun className="w-3.5 h-3.5 shrink-0" /> },
              { value: 'dark', label: '深色', icon: <Moon className="w-3.5 h-3.5 shrink-0" /> },
              { value: 'system', label: '跟随系统', icon: <Monitor className="w-3.5 h-3.5 shrink-0" /> },
            ]}
          />
        </div>
      </section>

      {/* 2. Local IndexedDB & Manual JSON Backup */}
      <section className="space-y-2">
        <h2 className="text-[13px] font-semibold text-[#8e8e93] px-1">本地存储与备份</h2>
        <div className="ios-card p-5 space-y-4">
          <div className="flex items-center gap-2">
            <Database className="w-4 h-4 text-[#007aff] dark:text-[#0a84ff]" />
            <span className="text-[15px] font-semibold text-[#1c1c1e] dark:text-white">
              本地学习数据概览
            </span>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-center">
            {[
              { label: '小初高热身', v: dbStats.warmup },
              { label: '数二刷题', v: dbStats.attempts },
              { label: '视频已看', v: dbStats.videos },
              { label: '考点进度', v: dbStats.topics },
              { label: '错题条目', v: dbStats.mistakes },
              { label: '记忆卡片', v: dbStats.flashcards },
              { label: '自建笔记', v: dbStats.notes },
              { label: '导入题目', v: dbStats.customQs },
            ].map((s) => (
              <div key={s.label} className="rounded-2xl bg-[#f2f2f7] dark:bg-[#2c2c2e] p-2.5">
                <div className="text-base font-bold tabular-nums text-[#1c1c1e] dark:text-white">{s.v}</div>
                <div className="text-[11px] text-[#8e8e93]">{s.label}</div>
              </div>
            ))}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
            <div className="flex items-center gap-2 text-xs text-[#8e8e93]">
              <span>拉取模式</span>
              <IosSegmentedControl
                size="sm"
                className="w-36"
                value={syncMode}
                onChange={(m) => {
                  setSyncMode(m);
                  showIosToast(m === 'merge' ? '已切至智能合并模式' : '已切至完全覆盖模式', 'info');
                }}
                options={[
                  { value: 'merge', label: '智能合并' },
                  { value: 'replace', label: '完全覆盖' },
                ]}
              />
            </div>

            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                disabled={busyAction !== null}
                onClick={handleExportBackup}
                className="ios-press inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-xs font-semibold bg-[#007aff] dark:bg-[#0a84ff] text-white"
              >
                <Download className="w-3.5 h-3.5" />
                导出 JSON
              </button>
              <button
                type="button"
                disabled={busyAction !== null}
                onClick={() => backupInputRef.current?.click()}
                className="ios-press inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-xs font-semibold bg-[#f2f2f7] dark:bg-[#2c2c2e] text-[#1c1c1e] dark:text-white"
              >
                <Upload className="w-3.5 h-3.5" />
                导入恢复
              </button>
              <input
                ref={backupInputRef}
                type="file"
                accept=".json,application/json"
                className="hidden"
                onChange={(e) => {
                  handleImportBackup(e.target.files?.[0] ?? null);
                  e.target.value = '';
                }}
              />
            </div>
          </div>
        </div>
      </section>

      {/* 3. GitHub Gist Zero-Cost Cloud Sync */}
      <section className="space-y-2">
        <h2 className="text-[13px] font-semibold text-[#8e8e93] px-1">Windows ↔ iPhone 云同步</h2>
        <div className="ios-card p-5 space-y-4">
        <div className="space-y-1">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-base font-semibold text-[#1f1f1d] dark:text-white flex items-center gap-2">
              <CloudUpload className="w-4 h-4 text-[#007aff] dark:text-[#0a84ff] shrink-0" />
              GitHub Gist 零成本云同步（Windows ↔ iPhone）
            </h2>
            {gist.lastSyncAt && (
              <span className="text-[11px] text-[#787774]">
                上次{gist.lastSyncDirection === 'push' ? '推送' : gist.lastSyncDirection === 'both' ? '双向同步' : '拉取'}：
                {new Date(gist.lastSyncAt).toLocaleString()}
              </span>
            )}
          </div>
          <p className="text-xs text-[#787774] dark:text-[#9b9a97]">
            仅需一个只勾选 <code className="px-1 rounded bg-[#f1f0ec] dark:bg-[#2c2c2a]">gist</code> 权限的 GitHub Personal Access Token。首次推送时留空 Gist ID，将自动创建私有 Gist。
          </p>
        </div>

        <div className="space-y-3">
          <div className="space-y-1">
            <label className="text-xs font-medium text-[#4a4842] dark:text-[#cfceca]">
              GitHub Personal Access Token（仅需 gist 权限）
            </label>
            <div className="relative">
              <input
                type={showGistToken ? 'text' : 'password'}
                value={gist.token}
                onChange={(e) => updateGistField({ token: e.target.value })}
                placeholder="ghp_xxxxxxxxxxxxxxxxxxxx"
                className="w-full pr-10 pl-3 py-2 text-sm rounded-lg border border-[#e5e4df] dark:border-[#343432] bg-[#fbfaf8] dark:bg-[#191919] font-mono"
              />
              <button
                type="button"
                onClick={() => setShowGistToken((v) => !v)}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#787774]"
                aria-label="显示或隐藏 Token"
              >
                {showGistToken ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>

          <div className="space-y-1">
            <label className="text-xs font-medium text-[#4a4842] dark:text-[#cfceca]">
              私有 Gist ID（首次推送可留空自动生成；在第二台设备填入此 ID）
            </label>
            <div className="flex gap-2">
              <input
                type="text"
                value={gist.gistId}
                onChange={(e) => updateGistField({ gistId: e.target.value })}
                placeholder="留空则首次推送时自动创建私有 Gist"
                className="flex-1 px-3 py-2 text-sm rounded-lg border border-[#e5e4df] dark:border-[#343432] bg-[#fbfaf8] dark:bg-[#191919] font-mono"
              />
              {gist.gistId && (
                <button
                  type="button"
                  onClick={() => {
                    navigator.clipboard.writeText(gist.gistId);
                    setCopiedId(true);
                    showIosToast('已复制 Gist ID', 'success');
                    setTimeout(() => setCopiedId(false), 1500);
                  }}
                  className="px-3 py-2 rounded-lg border border-[#e5e4df] dark:border-[#343432] text-xs inline-flex items-center gap-1"
                >
                  {copiedId ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5" />}
                  复制
                </button>
              )}
            </div>
          </div>

          <div className="flex items-center justify-between rounded-xl bg-[#fbfaf8] dark:bg-[#262624] border border-[#ecebe7] dark:border-[#323230] px-3.5 py-2.5">
            <div className="space-y-0.5 pr-3">
              <div className="text-xs font-semibold text-[#1f1f1d] dark:text-white">
                自动云同步（推荐开启）
              </div>
              <div className="text-[11px] text-[#787774] dark:text-[#9b9a97]">
                在电脑/手机刷题、看视频或记笔记 2.5 秒后自动推送到私有 Gist；打开另一台设备时自动拉取合并。
              </div>
            </div>
            <label className="relative inline-flex items-center cursor-pointer shrink-0">
              <input
                type="checkbox"
                checked={gist.autoSync !== false}
                onChange={(e) => {
                  const checked = e.target.checked;
                  updateGistField({ autoSync: checked });
                  showIosToast(checked ? '已开启自动云同步' : '已关闭自动云同步', 'info');
                }}
                className="sr-only peer"
              />
              <div className="w-10 h-5.5 bg-[#d1d1d6] dark:bg-[#3a3a3c] rounded-full peer peer-checked:bg-[#34c759] after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:shadow-sm after:rounded-full after:h-4.5 after:w-4.5 after:transition-all peer-checked:after:translate-x-4.5" />
            </label>
          </div>

          <div className="flex flex-wrap gap-2 pt-1">
            <button
              type="button"
              disabled={busyAction !== null}
              onClick={handleBidirectionalSync}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-medium bg-emerald-600 text-white hover:bg-emerald-700 disabled:opacity-50"
            >
              {busyAction === 'gist-both' ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <RefreshCw className="w-3.5 h-3.5" />
              )}
              一键双向同步（合并并上传）
            </button>
            <button
              type="button"
              disabled={busyAction !== null}
              onClick={handleGistPush}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-medium bg-blue-600 text-white hover:bg-blue-700 disabled:opacity-50"
            >
              {busyAction === 'gist-push' ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <CloudUpload className="w-3.5 h-3.5" />
              )}
              仅推送到私有 Gist
            </button>
            <button
              type="button"
              disabled={busyAction !== null}
              onClick={handleGistPull}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-medium bg-[#1f1f1d] dark:bg-white text-white dark:text-[#191919] disabled:opacity-50"
            >
              {busyAction === 'gist-pull' ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <CloudDownload className="w-3.5 h-3.5" />
              )}
              仅从云端拉取恢复
            </button>
            <button
              type="button"
              disabled={busyAction !== null}
              onClick={handleSaveGistConfig}
              className="px-3.5 py-2 rounded-lg text-xs font-medium border border-[#e5e4df] dark:border-[#343432] hover:bg-[#f7f6f3] dark:hover:bg-[#282826]"
            >
              保存凭据
            </button>
          </div>
          {(gist.token || gist.gistId) && (
            <div className="text-[11px] text-emerald-700 dark:text-emerald-400">
              ✓ 输入内容已实时双写保存到本机（localStorage + IndexedDB），切后台或重启 App 不会丢失。
            </div>
          )}
          <div className="text-[11px] text-[#8e8e93] leading-relaxed">
            iPhone 注意：请勿在 Safari「无痕浏览」模式下填写，且 Safari 浏览器与「主屏幕桌面图标」的本地数据彼此独立——请固定从桌面图标进入填写一次即可长期保留。
          </div>
        </div>
        </div>
      </section>

      {/* 4. AI Step Tutor Config */}
      <section id="ai" className="space-y-2">
        <h2 className="text-[13px] font-semibold text-[#8e8e93] px-1">AI 分步答疑（可选）</h2>
        <div className="ios-card p-5 space-y-4">
        <div className="flex items-start justify-between gap-3">
          <div className="space-y-1">
            <h2 className="text-base font-semibold text-[#1f1f1d] dark:text-white flex items-center gap-2">
              <Bot className="w-4 h-4 text-[#007aff] dark:text-[#0a84ff] shrink-0" />
              AI 分步答疑接口（纯前端直连 · 默认关闭）
            </h2>
            <p className="text-xs text-[#787774] dark:text-[#9b9a97]">
              启用后可在题目解析中点击「AI 追问这一步」。兼容所有 OpenAI 格式接口，密钥仅保存于当前浏览器。
            </p>
          </div>
          <label className="relative inline-flex items-center cursor-pointer shrink-0">
            <input
              type="checkbox"
              checked={ai.enabled}
              onChange={(e) => updateAiField({ enabled: e.target.checked })}
              className="sr-only peer"
            />
            <div className="w-10 h-5.5 bg-[#d1d1d6] dark:bg-[#3a3a3c] rounded-full peer peer-checked:bg-[#34c759] after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:shadow-sm after:rounded-full after:h-4.5 after:w-4.5 after:transition-all peer-checked:after:translate-x-4.5" />
          </label>
        </div>

        <div className="flex flex-wrap gap-1.5">
          <span className="text-xs text-[#787774] self-center mr-1">快捷填充：</span>
          {AI_PRESETS.map((p) => (
            <button
              key={p.label}
              type="button"
              onClick={() => updateAiField({ enabled: true, baseUrl: p.baseUrl, model: p.model })}
              className="text-xs px-2.5 py-1 rounded-md bg-[#f7f6f3] dark:bg-[#282826] border border-[#e5e4df] dark:border-[#343432] hover:border-blue-400"
            >
              {p.label}
            </button>
          ))}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="space-y-1 sm:col-span-2">
            <label className="text-xs font-medium text-[#4a4842] dark:text-[#cfceca]">
              Base URL（不含 /chat/completions）
            </label>
            <input
              type="text"
              value={ai.baseUrl}
              onChange={(e) => updateAiField({ baseUrl: e.target.value })}
              placeholder="https://api.openai.com/v1"
              className="w-full px-3 py-2 text-sm rounded-lg border border-[#e5e4df] dark:border-[#343432] bg-[#fbfaf8] dark:bg-[#191919] font-mono"
            />
          </div>

          <div className="space-y-1">
            <label className="text-xs font-medium text-[#4a4842] dark:text-[#cfceca]">
              API Key（仅存本地）
            </label>
            <div className="relative">
              <input
                type={showAiKey ? 'text' : 'password'}
                value={ai.apiKey}
                onChange={(e) => updateAiField({ apiKey: e.target.value })}
                placeholder="sk-..."
                className="w-full pr-10 pl-3 py-2 text-sm rounded-lg border border-[#e5e4df] dark:border-[#343432] bg-[#fbfaf8] dark:bg-[#191919] font-mono"
              />
              <button
                type="button"
                onClick={() => setShowAiKey((v) => !v)}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#787774]"
              >
                {showAiKey ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>

          <div className="space-y-1">
            <label className="text-xs font-medium text-[#4a4842] dark:text-[#cfceca]">
              Model Name
            </label>
            <input
              type="text"
              value={ai.model}
              onChange={(e) => updateAiField({ model: e.target.value })}
              placeholder="gpt-4o-mini / deepseek-chat"
              className="w-full px-3 py-2 text-sm rounded-lg border border-[#e5e4df] dark:border-[#343432] bg-[#fbfaf8] dark:bg-[#191919] font-mono"
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleSaveAiConfig}
            className="px-4 py-2 rounded-lg text-xs font-medium bg-[#1f1f1d] dark:bg-white text-white dark:text-[#191919]"
          >
            保存 AI 配置
          </button>
          <button
            type="button"
            disabled={busyAction !== null}
            onClick={handleTestAi}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-medium border border-[#e5e4df] dark:border-[#343432] hover:bg-[#f7f6f3] dark:hover:bg-[#282826]"
          >
            {busyAction === 'ai-test' && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
            测试接口连通性
          </button>
        </div>

        {aiTestReply && (
          <div className="rounded-lg bg-emerald-50/70 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800/50 p-3 text-xs text-emerald-900 dark:text-emerald-200">
            <strong>接口返回：</strong>
            <MathText text={aiTestReply} />
          </div>
        )}

        <div className="flex items-start gap-2 text-[11px] text-[#787774] dark:text-[#9b9a97] pt-1">
          <ShieldCheck className="w-4 h-4 shrink-0 text-emerald-500 mt-0.5" />
          <span>
            隐私承诺：GitHub Token 与 AI API Key 均不会包含在 JSON 导出或 Gist 同步内容中，仅存于你当前设备的浏览器本地。
          </span>
        </div>
        </div>
      </section>

      {/* 5. iPhone PWA Install Tip */}
      <section className="ios-card p-5 flex items-start gap-3">
        <Smartphone className="w-5 h-5 text-blue-500 shrink-0 mt-0.5" />
        <div className="space-y-1 text-xs text-[#5c5a54] dark:text-[#b8b7b2] leading-relaxed">
          <div className="text-sm font-semibold text-[#1f1f1d] dark:text-white">
            iPhone / iPad 全屏类原生 App 安装指南
          </div>
          <p>
            使用 iPhone Safari 打开本站网址 → 点击底部中间的「分享」图标 → 选择「添加到主屏幕」。
            之后即可全屏无地址栏启动，且 Service Worker 已离线缓存全部内置公式、题库与 KaTeX 字体，地铁/自习室断网也能流畅刷题！
          </p>
        </div>
      </section>
    </div>
  );
};
