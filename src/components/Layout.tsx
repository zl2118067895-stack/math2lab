import React, { useEffect, useState } from 'react';
import { NavLink, Outlet, useLocation } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import {
  Activity,
  BookOpen,
  Compass,
  FolderUp,
  Moon,
  Pause,
  PenTool,
  Play,
  PlayCircle,
  RefreshCw,
  RotateCcw,
  Settings,
  Sun,
  Timer,
  WifiOff,
} from 'lucide-react';
import { db, getThemeSetting, saveThemeSetting } from '../db/database';
import { formatTimerClock, useStudyTimer } from '../contexts/StudyTimerContext';
import {
  autoPullOnStartup,
  getGistConfigSync,
  smartBidirectionalSync,
  subscribeSyncStatus,
  type SyncStatusState,
} from '../db/sync';
import { isDueForReview } from '../utils/ebbinghaus';
import type { ThemeMode } from '../types';

function applyThemeToDom(mode: ThemeMode) {
  const isDark =
    mode === 'dark' ||
    (mode === 'system' && window.matchMedia('(prefers-color-scheme: dark)').matches);
  document.documentElement.classList.toggle('dark', isDark);
}

export const Layout: React.FC = () => {
  const location = useLocation();
  const {
    mode: timerMode,
    secondsLeft,
    running: timerRunning,
    isSessionActive: timerVisible,
    toggle: toggleTimer,
    reset: resetTimer,
  } = useStudyTimer();
  const [theme, setTheme] = useState<ThemeMode>('system');
  const [isOffline, setIsOffline] = useState(!navigator.onLine);
  const [syncStatus, setSyncStatus] = useState<SyncStatusState>({ state: 'idle' });
  const [hasGistCreds, setHasGistCreds] = useState(() => {
    const c = getGistConfigSync();
    return Boolean(c.token.trim() && c.gistId.trim());
  });

  const dueMistakesCount = useLiveQuery(async () => {
    const all = await db.mistakes.toArray();
    return all.filter((m) => !m.resolved && isDueForReview(m.nextReviewAt)).length;
  }, [], 0);

  const flashcardsCount = useLiveQuery(() => db.flashcards.count(), [], 0);

  useEffect(() => {
    getThemeSetting().then((saved) => {
      setTheme(saved);
      applyThemeToDom(saved);
    });

    const media = window.matchMedia('(prefers-color-scheme: dark)');
    const onMediaChange = () => {
      getThemeSetting().then((saved) => {
        if (saved === 'system') applyThemeToDom('system');
      });
    };
    media.addEventListener('change', onMediaChange);

    const onOnline = () => {
      setIsOffline(false);
      void autoPullOnStartup();
    };
    const onOffline = () => setIsOffline(true);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);

    const unsubSync = subscribeSyncStatus((st) => {
      setSyncStatus(st);
      const c = getGistConfigSync();
      setHasGistCreds(Boolean(c.token.trim() && c.gistId.trim()));
    });

    // Auto-pull latest cloud progress on launch & when returning to foreground on iPhone
    void autoPullOnStartup();
    let lastVisiblePull = Date.now();
    const onVisibility = () => {
      if (document.visibilityState === 'visible' && Date.now() - lastVisiblePull > 15000) {
        lastVisiblePull = Date.now();
        void autoPullOnStartup();
      }
    };
    document.addEventListener('visibilitychange', onVisibility);

    return () => {
      media.removeEventListener('change', onMediaChange);
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
      document.removeEventListener('visibilitychange', onVisibility);
      unsubSync();
    };
  }, []);

  const handleQuickSync = async () => {
    if (syncStatus.state === 'syncing') return;
    try {
      await smartBidirectionalSync();
    } catch {
      // Status already reflected via subscribeSyncStatus
    }
  };

  const toggleLightDark = async () => {
    const currentlyDark = document.documentElement.classList.contains('dark');
    const next: ThemeMode = currentlyDark ? 'light' : 'dark';
    setTheme(next);
    applyThemeToDom(next);
    await saveThemeSetting(next);
  };

  const navItems = [
    { to: '/', label: '知识图谱', shortLabel: '图谱', icon: Compass, badge: 0 },
    { to: '/videos', label: '视频小课', shortLabel: '视频', icon: PlayCircle, badge: 0 },
    { to: '/formulas', label: '公式实验室', shortLabel: '公式', icon: BookOpen, badge: flashcardsCount },
    { to: '/practice', label: '刷题与错题本', shortLabel: '刷题', icon: PenTool, badge: dueMistakesCount, badgeDanger: true },
    { to: '/visual-lab', label: '动态实验', shortLabel: '实验', icon: Activity, badge: 0 },
    { to: '/import', label: '导入与笔记', shortLabel: '导入', icon: FolderUp, badge: 0 },
    { to: '/settings', label: '同步与设置', shortLabel: '设置', icon: Settings, badge: 0 },
  ];

  const mobileTabs = navItems.slice(0, 5);
  const currentTitle =
    navItems.find((item) =>
      item.to === '/' ? location.pathname === '/' : location.pathname.startsWith(item.to)
    )?.label ?? 'Math2Lab';

  const isDarkNow =
    theme === 'dark' ||
    (theme === 'system' &&
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-color-scheme: dark)').matches);

  return (
    <div className="min-h-screen flex bg-white dark:bg-[#191919] text-[#37352f] dark:text-[#e6e6e4]">
      {/* Desktop Notion-style Sidebar */}
      <aside className="hidden lg:flex lg:flex-col lg:w-64 lg:fixed lg:inset-y-0 bg-[#f7f6f3] dark:bg-[#202020] border-r border-[#eae9e5] dark:border-[#2c2c2a] select-none">
        <div className="px-4 py-5 flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-lg bg-[#1e293b] dark:bg-blue-600 text-white flex items-center justify-center font-serif italic font-bold text-lg shadow-xs">
            ∫<span className="text-[10px] not-italic font-sans -mt-2.5 ml-0.5 text-blue-300 dark:text-blue-100">2</span>
          </div>
          <div className="min-w-0">
            <div className="text-sm font-bold tracking-tight text-[#1f1f1d] dark:text-white leading-tight">
              Math2Lab
            </div>
            <div className="text-[11px] text-[#787774] dark:text-[#9b9a97] truncate">
              考研数二 · 高数 + 线代
            </div>
          </div>
        </div>

        <nav className="flex-1 px-2.5 space-y-0.5 overflow-y-auto">
          <div className="px-2.5 pt-2 pb-1 text-[11px] font-medium uppercase tracking-wider text-[#9b9a97]">
            学习工作台
          </div>
          {navItems.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.to === '/'}
                className={({ isActive }) =>
                  `group flex items-center justify-between px-2.5 py-2 rounded-lg text-[13.5px] font-medium transition-colors ${
                    isActive
                      ? 'bg-[#e8e7e2] dark:bg-[#2e2e2c] text-[#1f1f1d] dark:text-white'
                      : 'text-[#5c5a54] dark:text-[#b4b3ae] hover:bg-[#efeee9] dark:hover:bg-[#282826]'
                  }`
                }
              >
                <span className="flex items-center gap-2.5">
                  <Icon className="w-4 h-4 shrink-0 opacity-80" />
                  <span>{item.label}</span>
                </span>
                {item.badge > 0 && (
                  <span
                    className={`text-[11px] px-1.5 py-0.5 rounded-full font-semibold ${
                      item.badgeDanger
                        ? 'bg-rose-100 text-rose-700 dark:bg-rose-950/70 dark:text-rose-300'
                        : 'bg-[#e5e4df] text-[#5c5a54] dark:bg-[#353532] dark:text-[#c7c6c1]'
                    }`}
                  >
                    {item.badge}
                  </span>
                )}
              </NavLink>
            );
          })}
        </nav>

        <div className="p-3 border-t border-[#eae9e5] dark:border-[#2c2c2a] space-y-2">
          {timerVisible && (
            <div
              className={`w-full flex items-center justify-between gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium border transition ${
                timerRunning
                  ? 'bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300 border-rose-200/80 dark:border-rose-800/60'
                  : 'bg-amber-50 dark:bg-amber-950/35 text-amber-800 dark:text-amber-300 border-amber-200/80 dark:border-amber-800/60'
              }`}
            >
              <button
                type="button"
                onClick={toggleTimer}
                className="flex-1 flex items-center gap-1.5 tabular-nums text-left hover:opacity-85 transition min-w-0"
                title={timerRunning ? '点击暂停番茄钟' : '点击继续番茄钟'}
              >
                <Timer className="w-3.5 h-3.5 shrink-0" />
                <span className="truncate">
                  {timerRunning
                    ? timerMode === 'focus'
                      ? '专注中'
                      : '休息中'
                    : '已暂停'}{' '}
                  {formatTimerClock(secondsLeft)}
                </span>
                {timerRunning ? (
                  <Pause className="w-3 h-3 shrink-0 ml-auto" />
                ) : (
                  <Play className="w-3 h-3 shrink-0 ml-auto" />
                )}
              </button>
              {!timerRunning && (
                <button
                  type="button"
                  onClick={resetTimer}
                  className="p-0.5 rounded hover:bg-amber-200/60 dark:hover:bg-amber-900/50 shrink-0"
                  title="重置并关闭番茄条"
                  aria-label="重置并关闭番茄条"
                >
                  <RotateCcw className="w-3 h-3" />
                </button>
              )}
            </div>
          )}
          {isOffline && (
            <div className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-300 text-xs">
              <WifiOff className="w-3.5 h-3.5 shrink-0" />
              <span>离线运行 · 内置题库可用</span>
            </div>
          )}
          {hasGistCreds && !isOffline && (
            <button
              type="button"
              onClick={handleQuickSync}
              disabled={syncStatus.state === 'syncing'}
              className="w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg text-xs bg-[#efeee9] dark:bg-[#2a2a28] hover:bg-[#e5e4df] dark:hover:bg-[#343432] text-[#4a4842] dark:text-[#d4d3ce] transition"
              title="点击立即双向云同步（自动拉取并推送）"
            >
              <span className="flex items-center gap-1.5 truncate">
                <RefreshCw
                  className={`w-3.5 h-3.5 shrink-0 text-blue-500 ${
                    syncStatus.state === 'syncing' ? 'animate-spin' : ''
                  }`}
                />
                <span className="truncate">
                  {syncStatus.state === 'syncing'
                    ? syncStatus.message || '云同步中...'
                    : syncStatus.state === 'error'
                      ? '云同步重试'
                      : '立即双向同步'}
                </span>
              </span>
              {syncStatus.lastSyncAt && syncStatus.state !== 'syncing' && (
                <span className="text-[10px] text-[#787774] shrink-0 ml-1">
                  {new Date(syncStatus.lastSyncAt).toLocaleTimeString([], {
                    hour: '2-digit',
                    minute: '2-digit',
                  })}
                </span>
              )}
            </button>
          )}
          <div className="flex items-center justify-between px-2 py-1">
            <span className="text-[11px] text-[#787774] dark:text-[#9b9a97]">
              纯静态 PWA · 零后端
            </span>
            <button
              type="button"
              onClick={toggleLightDark}
              className="p-1.5 rounded-lg text-[#5c5a54] dark:text-[#b4b3ae] hover:bg-[#e8e7e2] dark:hover:bg-[#2d2d2b] transition"
              title="切换浅色/深色模式"
              aria-label="切换浅色或深色模式"
            >
              {isDarkNow ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>
          </div>
        </div>
      </aside>

      {/* Main Content Shell */}
      <div className="flex-1 flex flex-col min-w-0 lg:pl-64">
        {/* Mobile Sticky Top Header */}
        <header className="lg:hidden sticky top-0 z-30 pt-safe bg-white/88 dark:bg-[#191919]/88 backdrop-blur-md border-b border-[#ecebe7] dark:border-[#2a2a28]">
          <div className="h-12 px-4 flex items-center justify-between">
            <div className="flex items-center gap-2 min-w-0">
              <div className="w-6 h-6 rounded-md bg-[#1e293b] dark:bg-blue-600 text-white flex items-center justify-center font-serif italic font-bold text-xs shrink-0">
                ∫2
              </div>
              <span className="text-sm font-semibold text-[#1f1f1d] dark:text-white truncate">
                {currentTitle}
              </span>
              {isOffline && (
                <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-amber-100 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300 text-[10px] font-medium shrink-0">
                  <WifiOff className="w-2.5 h-2.5" />
                  离线
                </span>
              )}
            </div>
            <div className="flex items-center gap-1">
              {timerVisible && (
                <button
                  type="button"
                  onClick={toggleTimer}
                  className={`inline-flex items-center gap-1 px-2 py-1 rounded-full text-[11px] font-semibold tabular-nums border mr-0.5 transition ${
                    timerRunning
                      ? 'bg-rose-50 dark:bg-rose-950/50 text-rose-700 dark:text-rose-300 border-rose-200/80 dark:border-rose-800/60'
                      : 'bg-amber-50 dark:bg-amber-950/50 text-amber-800 dark:text-amber-300 border-amber-200/80 dark:border-amber-800/60'
                  }`}
                  aria-label={timerRunning ? '暂停番茄钟' : '继续番茄钟'}
                  title={timerRunning ? '点击暂停番茄钟' : '点击继续番茄钟'}
                >
                  <Timer className="w-3 h-3" />
                  <span>{formatTimerClock(secondsLeft)}</span>
                  {timerRunning ? <Pause className="w-2.5 h-2.5" /> : <Play className="w-2.5 h-2.5" />}
                </button>
              )}
              {hasGistCreds && !isOffline && (
                <button
                  type="button"
                  onClick={handleQuickSync}
                  disabled={syncStatus.state === 'syncing'}
                  className="p-2 rounded-lg text-blue-600 dark:text-blue-400 hover:bg-[#f1f0ec] dark:hover:bg-[#2a2a28]"
                  aria-label="立即双向云同步"
                  title="立即双向云同步"
                >
                  <RefreshCw
                    className={`w-4 h-4 ${syncStatus.state === 'syncing' ? 'animate-spin' : ''}`}
                  />
                </button>
              )}
              <NavLink
                to="/import"
                className={({ isActive }) =>
                  `p-2 rounded-lg transition ${
                    isActive
                      ? 'bg-[#efeee9] dark:bg-[#2c2c2a] text-blue-600 dark:text-blue-400'
                      : 'text-[#5c5a54] dark:text-[#b4b3ae] hover:bg-[#f1f0ec] dark:hover:bg-[#2a2a28]'
                  }`
                }
                aria-label="导入与笔记"
              >
                <FolderUp className="w-4 h-4" />
              </NavLink>
              <button
                type="button"
                onClick={toggleLightDark}
                className="p-2 rounded-lg text-[#5c5a54] dark:text-[#b4b3ae] hover:bg-[#f1f0ec] dark:hover:bg-[#2a2a28]"
                aria-label="切换主题"
              >
                {isDarkNow ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
              </button>
              <NavLink
                to="/settings"
                className={({ isActive }) =>
                  `p-2 rounded-lg transition ${
                    isActive
                      ? 'bg-[#efeee9] dark:bg-[#2c2c2a] text-blue-600 dark:text-blue-400'
                      : 'text-[#5c5a54] dark:text-[#b4b3ae] hover:bg-[#f1f0ec] dark:hover:bg-[#2a2a28]'
                  }`
                }
                aria-label="同步与设置"
              >
                <Settings className="w-4 h-4" />
              </NavLink>
            </div>
          </div>
        </header>

        {/* Page Outlet */}
        <main className="flex-1 w-full max-w-5xl mx-auto px-4 sm:px-6 lg:px-10 py-5 sm:py-8 pb-24 lg:pb-12">
          <Outlet />
        </main>
      </div>

      {/* Mobile Native-like Bottom Tab Bar */}
      <nav
        aria-label="底部导航"
        className="lg:hidden fixed bottom-0 inset-x-0 z-30 bg-white/92 dark:bg-[#1e1e1e]/92 backdrop-blur-md border-t border-[#eae9e5] dark:border-[#2c2c2a] pb-safe"
      >
        <div className="grid grid-cols-5 h-14 max-w-lg mx-auto">
          {mobileTabs.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.to === '/'}
                className={({ isActive }) =>
                  `relative flex flex-col items-center justify-center gap-0.5 text-[11px] font-medium transition-colors ${
                    isActive
                      ? 'text-blue-600 dark:text-blue-400'
                      : 'text-[#787774] dark:text-[#9b9a97]'
                  }`
                }
              >
                <div className="relative">
                  <Icon className="w-5 h-5" />
                  {item.badge > 0 && item.badgeDanger && (
                    <span className="absolute -top-1 -right-2 min-w-[16px] h-4 px-1 rounded-full bg-rose-500 text-white text-[10px] font-bold flex items-center justify-center">
                      {item.badge > 99 ? '99+' : item.badge}
                    </span>
                  )}
                </div>
                <span>{item.shortLabel}</span>
              </NavLink>
            );
          })}
        </div>
      </nav>
    </div>
  );
};
