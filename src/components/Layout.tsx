import React, { useEffect, useState } from 'react';
import { NavLink, Outlet, useLocation } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import {
  Activity,
  ArrowUp,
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
import { IosToastHost, showIosToast, triggerHaptic } from './IosToast';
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
  const [showBackToTop, setShowBackToTop] = useState(false);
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

    void autoPullOnStartup();
    let lastVisiblePull = Date.now();
    const onVisibility = () => {
      if (document.visibilityState === 'visible' && Date.now() - lastVisiblePull > 15000) {
        lastVisiblePull = Date.now();
        void autoPullOnStartup();
      }
    };
    document.addEventListener('visibilitychange', onVisibility);

    let scrollRaf = 0;
    const onScroll = () => {
      if (scrollRaf) return;
      scrollRaf = requestAnimationFrame(() => {
        scrollRaf = 0;
        setShowBackToTop(window.scrollY > 520);
      });
    };
    window.addEventListener('scroll', onScroll, { passive: true });

    return () => {
      media.removeEventListener('change', onMediaChange);
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('scroll', onScroll);
      if (scrollRaf) cancelAnimationFrame(scrollRaf);
      unsubSync();
    };
  }, []);

  const handleQuickSync = async () => {
    if (syncStatus.state === 'syncing') return;
    showIosToast('正在双向同步云端进度…', 'info');
    try {
      await smartBidirectionalSync();
      showIosToast('云端双向同步完成', 'success');
    } catch {
      showIosToast('云同步失败，请稍后重试', 'error');
    }
  };

  const toggleLightDark = async () => {
    const currentlyDark = document.documentElement.classList.contains('dark');
    const next: ThemeMode = currentlyDark ? 'light' : 'dark';
    setTheme(next);
    applyThemeToDom(next);
    await saveThemeSetting(next);
    showIosToast(next === 'dark' ? '已切换为深色模式' : '已切换为浅色模式', 'info');
  };

  const navItems = [
    { to: '/', label: '学习台', shortLabel: '学习台', icon: Compass, badge: 0 },
    { to: '/videos', label: '视频课', shortLabel: '视频', icon: PlayCircle, badge: 0 },
    { to: '/formulas', label: '公式', shortLabel: '公式', icon: BookOpen, badge: flashcardsCount },
    { to: '/practice', label: '刷题', shortLabel: '刷题', icon: PenTool, badge: dueMistakesCount, badgeDanger: true },
    { to: '/visual-lab', label: '实验', shortLabel: '实验', icon: Activity, badge: 0 },
    { to: '/import', label: '笔记与导入', shortLabel: '笔记', icon: FolderUp, badge: 0 },
    { to: '/settings', label: '设置', shortLabel: '设置', icon: Settings, badge: 0 },
  ];

  const mobileTabs = navItems.slice(0, 5);
  const activeMobileIdx = mobileTabs.findIndex((item) =>
    item.to === '/' ? location.pathname === '/' : location.pathname.startsWith(item.to)
  );
  const [optimisticTabIdx, setOptimisticTabIdx] = useState<number>(activeMobileIdx);

  useEffect(() => {
    setOptimisticTabIdx(activeMobileIdx);
  }, [activeMobileIdx]);

  const handleNavClick = (targetPath: string, tabIdx?: number) => {
    const isCurrent =
      targetPath === '/' ? location.pathname === '/' : location.pathname.startsWith(targetPath);
    if (typeof tabIdx === 'number') setOptimisticTabIdx(tabIdx);
    triggerHaptic(8);
    if (isCurrent) {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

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
    <div className="min-h-screen flex bg-[#f2f2f7] dark:bg-black text-[#1c1c1e] dark:text-[#f5f5f7]">
      {/* Global iPhone Dynamic-Island-style Feedback Pill */}
      <IosToastHost />
      {/* Desktop Apple / iPadOS Frosted Sidebar */}
      <aside className="hidden lg:flex lg:flex-col lg:w-60 lg:fixed lg:inset-y-0 bg-[#ebebef]/85 dark:bg-[#141416] border-r border-black/[0.06] dark:border-white/[0.08] select-none">
        <div className="px-5 pt-6 pb-4 flex items-center gap-3">
          <div className="w-9 h-9 rounded-[11px] bg-gradient-to-b from-[#0a84ff] to-[#0062cc] text-white flex items-center justify-center font-serif italic font-bold text-lg shadow-sm">
            ∫<span className="text-[10px] not-italic font-sans -mt-2.5 ml-0.5 text-white/85">2</span>
          </div>
          <div className="min-w-0">
            <div className="text-[15px] font-semibold tracking-tight text-[#1c1c1e] dark:text-white leading-tight">
              Math2Lab
            </div>
            <div className="text-[11px] text-[#8e8e93] truncate">
              考研数二 · 高数 + 线代
            </div>
          </div>
        </div>

        <nav className="flex-1 px-3 space-y-0.5 overflow-y-auto">
          {navItems.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.to === '/'}
                onClick={() => handleNavClick(item.to)}
                className={({ isActive }) =>
                  `ios-press group flex items-center justify-between px-3 py-2.5 rounded-[12px] text-[14px] font-medium transition-colors ${
                    isActive
                      ? 'bg-[#007aff]/12 dark:bg-[#0a84ff]/20 text-[#007aff] dark:text-[#0a84ff]'
                      : 'text-[#3a3a3c] dark:text-[#aeaeb2] hover:bg-black/[0.04] dark:hover:bg-white/[0.06]'
                  }`
                }
              >
                <span className="flex items-center gap-2.5">
                  <Icon className="w-[18px] h-[18px] shrink-0" />
                  <span>{item.label}</span>
                </span>
                {item.badge > 0 && (
                  <span
                    className={`text-[11px] min-w-[20px] text-center px-1.5 py-0.5 rounded-full font-semibold ${
                      item.badgeDanger
                        ? 'bg-[#ff3b30] text-white'
                        : 'bg-black/[0.07] dark:bg-white/[0.12] text-[#636366] dark:text-[#d1d1d6]'
                    }`}
                  >
                    {item.badge}
                  </span>
                )}
              </NavLink>
            );
          })}
        </nav>

        <div className="p-3 border-t border-black/[0.06] dark:border-white/[0.08] space-y-2">
          {timerVisible && (
            <div
              className={`w-full flex items-center justify-between gap-1 px-3 py-2 rounded-[12px] text-xs font-medium transition ${
                timerRunning
                  ? 'bg-[#ff3b30]/10 dark:bg-[#ff453a]/15 text-[#ff3b30] dark:text-[#ff453a]'
                  : 'bg-[#ff9500]/12 dark:bg-[#ff9f0a]/15 text-[#c76a00] dark:text-[#ff9f0a]'
              }`}
            >
              <button
                type="button"
                onClick={toggleTimer}
                className="ios-press flex-1 flex items-center gap-1.5 tabular-nums text-left min-w-0"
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
                  className="ios-press p-1 rounded-full hover:bg-black/[0.08] dark:hover:bg-white/[0.1] shrink-0"
                  title="重置并关闭番茄条"
                  aria-label="重置并关闭番茄条"
                >
                  <RotateCcw className="w-3 h-3" />
                </button>
              )}
            </div>
          )}

          {isOffline && (
            <div className="flex items-center gap-1.5 px-3 py-2 rounded-[12px] bg-[#ff9500]/12 text-[#c76a00] dark:text-[#ff9f0a] text-xs font-medium">
              <WifiOff className="w-3.5 h-3.5 shrink-0" />
              <span>离线模式可用</span>
            </div>
          )}

          {hasGistCreds && !isOffline && (
            <button
              type="button"
              onClick={handleQuickSync}
              disabled={syncStatus.state === 'syncing'}
              className="ios-press w-full flex items-center justify-between px-3 py-2 rounded-[12px] text-xs font-medium bg-white/80 dark:bg-white/[0.08] hover:bg-white dark:hover:bg-white/[0.12] text-[#3a3a3c] dark:text-[#e5e5ea] transition"
              title="立即双向云同步"
            >
              <span className="flex items-center gap-1.5 truncate">
                <RefreshCw
                  className={`w-3.5 h-3.5 shrink-0 text-[#007aff] dark:text-[#0a84ff] ${
                    syncStatus.state === 'syncing' ? 'animate-spin' : ''
                  }`}
                />
                <span className="truncate">
                  {syncStatus.state === 'syncing'
                    ? '云同步中…'
                    : syncStatus.state === 'error'
                      ? '重试云同步'
                      : '云同步'}
                </span>
              </span>
              {syncStatus.lastSyncAt && syncStatus.state !== 'syncing' && (
                <span className="text-[10px] text-[#8e8e93] shrink-0 ml-1 tabular-nums">
                  {new Date(syncStatus.lastSyncAt).toLocaleTimeString([], {
                    hour: '2-digit',
                    minute: '2-digit',
                  })}
                </span>
              )}
            </button>
          )}

          <div className="flex items-center justify-between px-2 pt-0.5">
            <span className="text-[11px] text-[#8e8e93]">离线 PWA</span>
            <button
              type="button"
              onClick={toggleLightDark}
              className="ios-press p-2 rounded-full text-[#636366] dark:text-[#aeaeb2] hover:bg-black/[0.06] dark:hover:bg-white/[0.1] transition"
              title="切换浅色/深色模式"
              aria-label="切换浅色或深色模式"
            >
              {isDarkNow ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>
          </div>
        </div>
      </aside>

      {/* Main Content Shell */}
      <div className="flex-1 flex flex-col min-w-0 lg:pl-60">
        {/* Mobile Native iOS Frosted Navigation Bar */}
        <header className="lg:hidden sticky top-0 z-30 pt-safe ios-glass border-b border-black/[0.06] dark:border-white/[0.08]">
          <div className="h-12 px-4 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <div className="w-6 h-6 rounded-[7px] bg-gradient-to-b from-[#0a84ff] to-[#0062cc] text-white flex items-center justify-center font-serif italic font-bold text-[11px] shrink-0 shadow-2xs">
                ∫2
              </div>
              <span className="text-[16px] font-semibold tracking-tight text-[#1c1c1e] dark:text-white truncate">
                {currentTitle}
              </span>
              {isOffline && (
                <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full bg-[#ff9500]/15 text-[#c76a00] dark:text-[#ff9f0a] text-[10px] font-semibold shrink-0">
                  <WifiOff className="w-2.5 h-2.5" />
                  离线
                </span>
              )}
            </div>

            <div className="flex items-center gap-0.5">
              {timerVisible && (
                <button
                  type="button"
                  onClick={toggleTimer}
                  className={`ios-press inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-semibold tabular-nums mr-1 transition ${
                    timerRunning
                      ? 'bg-[#ff3b30]/12 dark:bg-[#ff453a]/20 text-[#ff3b30] dark:text-[#ff453a]'
                      : 'bg-[#ff9500]/15 dark:bg-[#ff9f0a]/20 text-[#c76a00] dark:text-[#ff9f0a]'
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
                  className="ios-press p-2 rounded-full text-[#007aff] dark:text-[#0a84ff]"
                  aria-label="立即双向云同步"
                  title="立即双向云同步"
                >
                  <RefreshCw
                    className={`w-[18px] h-[18px] ${syncStatus.state === 'syncing' ? 'animate-spin' : ''}`}
                  />
                </button>
              )}
              <NavLink
                to="/import"
                className={({ isActive }) =>
                  `ios-press p-2 rounded-full transition ${
                    isActive
                      ? 'text-[#007aff] dark:text-[#0a84ff] bg-[#007aff]/10'
                      : 'text-[#636366] dark:text-[#aeaeb2]'
                  }`
                }
                aria-label="笔记与导入"
              >
                <FolderUp className="w-[18px] h-[18px]" />
              </NavLink>
              <button
                type="button"
                onClick={toggleLightDark}
                className="ios-press p-2 rounded-full text-[#636366] dark:text-[#aeaeb2]"
                aria-label="切换主题"
              >
                {isDarkNow ? <Sun className="w-[18px] h-[18px]" /> : <Moon className="w-[18px] h-[18px]" />}
              </button>
              <NavLink
                to="/settings"
                className={({ isActive }) =>
                  `ios-press p-2 rounded-full transition ${
                    isActive
                      ? 'text-[#007aff] dark:text-[#0a84ff] bg-[#007aff]/10'
                      : 'text-[#636366] dark:text-[#aeaeb2]'
                  }`
                }
                aria-label="设置"
              >
                <Settings className="w-[18px] h-[18px]" />
              </NavLink>
            </div>
          </div>
        </header>

        {/* Page Outlet with generous clearance for floating bottom dock */}
        <main className="flex-1 w-full max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-5 sm:py-7 pb-28 lg:pb-12">
          <Outlet />
        </main>
      </div>

      {/* Subtle iOS Back-to-Top Floating Pill on Long Pages */}
      {showBackToTop && (
        <button
          type="button"
          onClick={() => {
            triggerHaptic(6);
            window.scrollTo({ top: 0, behavior: 'smooth' });
          }}
          aria-label="回到顶部"
          title="回到顶部"
          className="ios-btn ios-reveal fixed right-4 bottom-[86px] lg:bottom-6 z-25 w-10 h-10 rounded-full ios-glass border border-black/[0.08] dark:border-white/[0.14] shadow-md flex items-center justify-center text-[#007aff] dark:text-[#0a84ff]"
        >
          <ArrowUp className="w-4 h-4" strokeWidth={2.4} />
        </button>
      )}

      {/* Mobile Native iOS Floating Frosted Dock with Sliding Active Capsule */}
      <nav
        aria-label="底部导航"
        className="lg:hidden fixed bottom-0 inset-x-0 z-30 pb-safe px-3 pt-1 pointer-events-none"
      >
        <div className="pointer-events-auto max-w-md mx-auto mb-1.5 rounded-[28px] ios-glass border border-black/[0.08] dark:border-white/[0.14] shadow-[0_8px_28px_rgba(0,0,0,0.12)] dark:shadow-[0_10px_34px_rgba(0,0,0,0.65)] p-1.5">
          <div className="relative grid grid-cols-5 h-[52px]">
            {/* Sliding Translucent Active Pill */}
            <div
              aria-hidden="true"
              className={`pointer-events-none absolute top-0 bottom-0 left-0 rounded-[22px] bg-[#007aff]/12 dark:bg-[#0a84ff]/22 transition-all duration-300 ease-[cubic-bezier(0.32,1.18,0.42,1)] will-change-transform ${
                optimisticTabIdx >= 0 ? 'opacity-100 scale-100' : 'opacity-0 scale-90'
              }`}
              style={{
                width: '20%',
                transform: `translate3d(${Math.max(0, optimisticTabIdx) * 100}%, 0, 0)`,
              }}
            />

            {mobileTabs.map((item, idx) => {
              const Icon = item.icon;
              return (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end={item.to === '/'}
                  onClick={() => handleNavClick(item.to, idx)}
                  className={({ isActive }) =>
                    `ios-btn relative z-10 flex flex-col items-center justify-center gap-0.5 rounded-[22px] text-[10px] font-semibold transition-colors ${
                      isActive || optimisticTabIdx === idx
                        ? 'text-[#007aff] dark:text-[#0a84ff]'
                        : 'text-[#8e8e93]'
                    }`
                  }
                >
                  {({ isActive }) => (
                    <>
                      <div
                        className={`relative transition-transform duration-200 ${
                          isActive ? 'ios-pop scale-105' : ''
                        }`}
                      >
                        <Icon className="w-[21px] h-[21px]" strokeWidth={isActive ? 2.3 : 1.85} />
                        {item.badge > 0 && item.badgeDanger && (
                          <span className="absolute -top-1 -right-2.5 min-w-[16px] h-4 px-1 rounded-full bg-[#ff3b30] text-white text-[10px] font-bold flex items-center justify-center shadow-xs">
                            {item.badge > 99 ? '99+' : item.badge}
                          </span>
                        )}
                      </div>
                      <span>{item.shortLabel}</span>
                    </>
                  )}
                </NavLink>
              );
            })}
          </div>
        </div>
      </nav>
    </div>
  );
};
