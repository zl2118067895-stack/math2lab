import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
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
  SlidersHorizontal,
  Sparkles,
  Sun,
  Timer,
  WifiOff,
  X,
} from 'lucide-react';
import { db, getSettingSync, getThemeSetting, saveThemeSetting } from '../db/database';
import { formatTimerClock, useStudyTimer } from '../contexts/StudyTimerContext';
import { useUiMode } from '../contexts/UiModeContext';
import { IosToastHost, showIosToast, triggerHaptic } from './IosToast';
import { preloadVisualLab } from '../App';
import {
  applyScrollInstant,
  consumeTargetScrollY,
  normalizeRoutePath,
  resetTabScroll,
  resolveIosNavDir,
  useIosNavigate,
  type IosNavDir,
} from '../utils/iosTransition';
import {
  autoPullOnStartup,
  getGistConfigSync,
  smartBidirectionalSync,
  subscribeSyncStatus,
  type SyncStatusState,
} from '../db/sync';
import { isDueForReview } from '../utils/ebbinghaus';
import { applyThemeToDom, resolveIsDark, subscribeThemeChange } from '../utils/theme';
import type { ThemeMode } from '../types';

export const Layout: React.FC = () => {
  const location = useLocation();
  const iosNavigate = useIosNavigate();
  const { focusMode, toggleFocusMode } = useUiMode();
  const [toolsOpen, setToolsOpen] = useState(false);
  const {
    mode: timerMode,
    secondsLeft,
    running: timerRunning,
    isSessionActive: timerVisible,
    toggle: toggleTimer,
    reset: resetTimer,
  } = useStudyTimer();
  const [theme, setTheme] = useState<ThemeMode>(() => getSettingSync<ThemeMode>('theme', 'system'));
  const [isOffline, setIsOffline] = useState(!navigator.onLine);
  const [showBackToTop, setShowBackToTop] = useState(false);
  const [syncStatus, setSyncStatus] = useState<SyncStatusState>({ state: 'idle' });
  const [hasGistCreds, setHasGistCreds] = useState(() => {
    const c = getGistConfigSync();
    return Boolean(c.token.trim() && c.gistId.trim());
  });

  // Compute directional transition synchronously on every route change (0-frame lag)
  const prevPathRef = useRef<string>(normalizeRoutePath(location.pathname));
  const lastDirRef = useRef<IosNavDir>('none');
  const currentNormPath = normalizeRoutePath(location.pathname);
  if (currentNormPath !== prevPathRef.current) {
    lastDirRef.current = resolveIosNavDir(prevPathRef.current, currentNormPath);
    prevPathRef.current = currentNormPath;
  }
  const routeAnimDir = lastDirRef.current;

  // Live desktop sidebar sliding pill geometry
  const sidebarItemRefs = useRef<(HTMLAnchorElement | null)[]>([]);
  const [sidebarPill, setSidebarPill] = useState<{ top: number; height: number; visible: boolean }>({
    top: 0,
    height: 40,
    visible: false,
  });

  // Interactive thumb-scrubbing state for the mobile liquid-glass bottom dock
  const dockTrackRef = useRef<HTMLDivElement | null>(null);
  const dockDragRef = useRef<{
    pointerId: number;
    startX: number;
    rect: DOMRect;
    active: boolean;
    lastIdx: number;
  } | null>(null);
  const suppressDockClickRef = useRef(false);
  const [dockScrub, setDockScrub] = useState<{ slotFloat: number; hoveredIdx: number } | null>(null);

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

    const unsubTheme = subscribeThemeChange((mode) => {
      setTheme(mode);
    });

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setToolsOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);

    return () => {
      media.removeEventListener('change', onMediaChange);
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('keydown', onKeyDown);
      if (scrollRaf) cancelAnimationFrame(scrollRaf);
      unsubSync();
      unsubTheme();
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
  const desktopNavItems = focusMode ? navItems.slice(0, 5) : navItems;
  const activeMobileIdx = mobileTabs.findIndex((item) =>
    item.to === '/' ? location.pathname === '/' : location.pathname.startsWith(item.to)
  );
  const activeDesktopIdx = desktopNavItems.findIndex((item) =>
    item.to === '/' ? location.pathname === '/' : location.pathname.startsWith(item.to)
  );

  // Restore per-tab scroll position synchronously before paint so transitions never jump
  useLayoutEffect(() => {
    const targetY = consumeTargetScrollY(location.pathname, location.search);
    applyScrollInstant(targetY);
    setShowBackToTop(targetY > 520);
    setToolsOpen(false);
  }, [location.pathname, location.search]);

  // Measure live desktop sidebar sliding pill position (including on viewport resize or mode switch)
  useLayoutEffect(() => {
    const measure = () => {
      const el = sidebarItemRefs.current[activeDesktopIdx];
      if (!el || el.offsetHeight === 0) {
        setSidebarPill((prev) => (prev.visible ? { ...prev, visible: false } : prev));
        return;
      }
      setSidebarPill({ top: el.offsetTop, height: el.offsetHeight, visible: true });
    };
    measure();
    window.addEventListener('resize', measure, { passive: true });
    return () => window.removeEventListener('resize', measure);
  }, [activeDesktopIdx, focusMode]);

  const navigateToRoute = (targetPath: string) => {
    const isCurrent =
      targetPath === '/' ? location.pathname === '/' : location.pathname.startsWith(targetPath);
    triggerHaptic(8);
    if (isCurrent) {
      resetTabScroll(targetPath);
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }
    iosNavigate(targetPath);
  };

  const handleLinkClick = (e: React.MouseEvent<HTMLAnchorElement>, targetPath: string) => {
    if (suppressDockClickRef.current) {
      e.preventDefault();
      return;
    }
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
    e.preventDefault();
    navigateToRoute(targetPath);
  };

  // Interactive Liquid-Glass thumb drag across the 5 bottom tabs
  const handleDockPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    const track = dockTrackRef.current;
    if (!track) return;
    dockDragRef.current = {
      pointerId: e.pointerId,
      startX: e.clientX,
      rect: track.getBoundingClientRect(),
      active: false,
      lastIdx: activeMobileIdx,
    };
  };

  const handleDockPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const drag = dockDragRef.current;
    if (!drag || drag.pointerId !== e.pointerId) return;
    const dx = Math.abs(e.clientX - drag.startX);
    if (!drag.active && dx < 10) return;

    if (!drag.active) {
      drag.active = true;
      try {
        e.currentTarget.setPointerCapture(e.pointerId);
      } catch {
        // Ignore capture failure on synthetic events
      }
    }

    const slotWidth = drag.rect.width / mobileTabs.length;
    if (slotWidth <= 0) return;
    const raw = (e.clientX - drag.rect.left) / slotWidth - 0.5;
    const slotFloat = Math.max(0, Math.min(mobileTabs.length - 1, raw));
    const hoveredIdx = Math.round(slotFloat);
    if (hoveredIdx !== drag.lastIdx) {
      drag.lastIdx = hoveredIdx;
      triggerHaptic(5);
      if (mobileTabs[hoveredIdx]?.to === '/visual-lab') {
        void preloadVisualLab();
      }
    }
    setDockScrub({ slotFloat, hoveredIdx });
  };

  const finishDockDrag = (e: React.PointerEvent<HTMLDivElement>, cancelled: boolean) => {
    const drag = dockDragRef.current;
    if (!drag || drag.pointerId !== e.pointerId) return;
    dockDragRef.current = null;
    if (drag.active) {
      suppressDockClickRef.current = true;
      window.setTimeout(() => {
        suppressDockClickRef.current = false;
      }, 90);
      const targetIdx = drag.lastIdx;
      setDockScrub(null);
      if (!cancelled && targetIdx >= 0 && targetIdx < mobileTabs.length) {
        navigateToRoute(mobileTabs[targetIdx].to);
      }
    }
  };

  const lastValidMobileIdxRef = useRef<number>(Math.max(0, activeMobileIdx));
  if (activeMobileIdx >= 0) {
    lastValidMobileIdxRef.current = activeMobileIdx;
  }

  const effectiveMobileIdx = dockScrub ? dockScrub.hoveredIdx : activeMobileIdx;
  const dockPillTranslatePct = dockScrub
    ? dockScrub.slotFloat * 100
    : (activeMobileIdx >= 0 ? activeMobileIdx : lastValidMobileIdxRef.current) * 100;

  const fallbackStageClass =
    routeAnimDir === 'tab-right'
      ? 'ios-route-right'
      : routeAnimDir === 'tab-left'
        ? 'ios-route-left'
        : routeAnimDir === 'push'
          ? 'ios-route-push'
          : routeAnimDir === 'pop'
            ? 'ios-route-pop'
            : '';

  const titleGlideClass =
    routeAnimDir === 'tab-right' || routeAnimDir === 'push'
      ? 'ios-title-right'
      : routeAnimDir === 'tab-left' || routeAnimDir === 'pop'
        ? 'ios-title-left'
        : '';

  const currentTitle =
    navItems.find((item) =>
      item.to === '/' ? location.pathname === '/' : location.pathname.startsWith(item.to)
    )?.label ?? 'Math2Lab';

  const isDarkNow = resolveIsDark(theme);

  return (
    <div className="min-h-screen flex bg-[#f2f2f7] dark:bg-black text-[#1c1c1e] dark:text-[#f5f5f7]">
      {/* Solid safe-area top cover for iOS standalone PWA (prevents white notch/overscroll strip in Dark Mode) */}
      <div
        aria-hidden="true"
        className="lg:hidden fixed top-0 inset-x-0 z-[35] pointer-events-none bg-[#f2f2f7]/92 dark:bg-[#141416]/94 backdrop-blur-md"
        style={{ height: 'env(safe-area-inset-top)' }}
      />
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

        <nav className="relative flex-1 px-3 space-y-0.5 overflow-y-auto">
          {/* Live spring-sliding active pill for desktop sidebar */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute left-3 right-3 top-0 rounded-[12px] bg-[#007aff]/12 dark:bg-[#0a84ff]/20 transition-[transform,height,opacity] duration-[320ms] ease-[cubic-bezier(0.28,1.16,0.36,1)] will-change-transform"
            style={{
              height: sidebarPill.height,
              transform: `translate3d(0, ${sidebarPill.top}px, 0)`,
              opacity: sidebarPill.visible ? 1 : 0,
            }}
          />
          {desktopNavItems.map((item, idx) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                ref={(el) => {
                  sidebarItemRefs.current[idx] = el;
                }}
                to={item.to}
                end={item.to === '/'}
                draggable={false}
                onDragStart={(e) => e.preventDefault()}
                onClick={(e) => handleLinkClick(e, item.to)}
                onPointerEnter={item.to === '/visual-lab' ? () => void preloadVisualLab() : undefined}
                className={({ isActive }) =>
                  `ios-press relative z-10 group flex items-center justify-between px-3 py-2.5 rounded-[12px] text-[14px] font-medium transition-colors duration-200 ${
                    isActive
                      ? 'text-[#007aff] dark:text-[#0a84ff]'
                      : 'text-[#3a3a3c] dark:text-[#aeaeb2] hover:bg-black/[0.04] dark:hover:bg-white/[0.06]'
                  }`
                }
              >
                <span className="flex items-center gap-2.5">
                  <Icon className="w-[18px] h-[18px] shrink-0" />
                  <span>{item.label}</span>
                </span>
                {item.badge > 0 && (!focusMode || item.badgeDanger) && (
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

          {!focusMode && hasGistCreds && !isOffline && (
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

          <div className="flex items-center justify-between gap-1.5">
            <button
              type="button"
              onClick={() => {
                triggerHaptic(8);
                setToolsOpen((v) => !v);
              }}
              aria-expanded={toolsOpen}
              className={`ios-press flex-1 flex items-center justify-center gap-1.5 px-3 py-2 rounded-[12px] text-xs font-medium transition ${
                toolsOpen || !focusMode
                  ? 'bg-[#007aff]/12 dark:bg-[#0a84ff]/20 text-[#007aff] dark:text-[#0a84ff]'
                  : 'bg-white/75 dark:bg-white/[0.08] text-[#3a3a3c] dark:text-[#d1d1d6] hover:bg-white dark:hover:bg-white/[0.12]'
              }`}
              title="打开工具箱或切换纯净/完整视图"
            >
              <SlidersHorizontal className="w-3.5 h-3.5 shrink-0" />
              <span>{focusMode ? '更多工具' : '完整视图'}</span>
            </button>
            {!focusMode && (
              <button
                type="button"
                onClick={toggleLightDark}
                className="ios-press p-2 rounded-[12px] bg-white/75 dark:bg-white/[0.08] text-[#636366] dark:text-[#aeaeb2] hover:bg-white dark:hover:bg-white/[0.12] transition shrink-0"
                title="切换浅色/深色模式"
                aria-label="切换浅色或深色模式"
              >
                {isDarkNow ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
              </button>
            )}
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
              <span
                key={currentTitle}
                className={`${titleGlideClass} inline-block text-[16px] font-semibold tracking-tight text-[#1c1c1e] dark:text-white truncate`}
              >
                {currentTitle}
              </span>
              {isOffline && (
                <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full bg-[#ff9500]/15 text-[#c76a00] dark:text-[#ff9f0a] text-[10px] font-semibold shrink-0">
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
                  className={`ios-press inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-semibold tabular-nums mr-0.5 transition ${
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
              {!focusMode && hasGistCreds && !isOffline && (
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
              {!focusMode && (
                <>
                  <NavLink
                    to="/import"
                    onClick={(e) => handleLinkClick(e, '/import')}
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
                    onClick={(e) => handleLinkClick(e, '/settings')}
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
                </>
              )}
              <button
                type="button"
                onClick={() => {
                  triggerHaptic(8);
                  setToolsOpen((v) => !v);
                }}
                aria-expanded={toolsOpen}
                aria-label="打开工具与视图设置"
                className={`ios-press inline-flex items-center gap-1 px-2.5 py-1.5 rounded-full text-[12px] font-medium transition ${
                  toolsOpen || !focusMode
                    ? 'bg-[#007aff]/12 dark:bg-[#0a84ff]/20 text-[#007aff] dark:text-[#0a84ff]'
                    : 'bg-black/[0.05] dark:bg-white/[0.1] text-[#3a3a3c] dark:text-[#e5e5ea]'
                }`}
              >
                <SlidersHorizontal className="w-3.5 h-3.5" />
                <span>{focusMode ? '更多' : '完整'}</span>
              </button>
            </div>
          </div>
        </header>

        {/* Page Outlet with GPU directional iPhone motion & overflow-x-clip to prevent scrollbar flashes */}
        <main className="flex-1 w-full max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-5 sm:py-7 pb-28 lg:pb-12 overflow-x-clip">
          <div
            key={currentNormPath}
            className={fallbackStageClass}
          >
            <Outlet />
          </div>
        </main>
      </div>

      {/* Native iOS Frosted Quick Toolbox Popover (opens hidden tools & toggles Focus Mode) */}
      {toolsOpen && (
        <div
          className="fixed inset-0 z-50"
          role="dialog"
          aria-modal="true"
          aria-label="学习工具箱"
        >
          <div
            className="absolute inset-0 bg-black/20 dark:bg-black/45"
            onClick={() => setToolsOpen(false)}
          />
          <div className="ios-reveal fixed top-14 right-3 lg:top-auto lg:right-auto lg:bottom-16 lg:left-3 w-[calc(100vw-24px)] max-w-[300px] rounded-[24px] ios-sheet-glass border border-black/[0.08] dark:border-white/[0.14] shadow-[0_18px_48px_rgba(0,0,0,0.2)] dark:shadow-[0_22px_56px_rgba(0,0,0,0.72)] p-3.5 space-y-3">
            <div className="flex items-center justify-between px-1">
              <span className="text-[13px] font-semibold text-[#1c1c1e] dark:text-white flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5 text-[#007aff] dark:text-[#0a84ff]" />
                工具与显示设置
              </span>
              <button
                type="button"
                onClick={() => setToolsOpen(false)}
                aria-label="关闭工具箱"
                className="ios-btn w-6 h-6 rounded-full bg-black/[0.06] dark:bg-white/[0.12] flex items-center justify-center text-[#636366] dark:text-[#aeaeb2]"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>

            {/* Master iOS Switch: Pure Focus Learning Mode */}
            <button
              type="button"
              onClick={() => {
                triggerHaptic(10);
                toggleFocusMode();
              }}
              role="switch"
              aria-checked={focusMode}
              className="ios-press w-full flex items-center justify-between gap-3 px-3.5 py-3 rounded-[16px] bg-black/[0.04] dark:bg-white/[0.07] text-left"
            >
              <div className="min-w-0">
                <div className="text-[13px] font-semibold text-[#1c1c1e] dark:text-white">
                  纯净学习模式
                </div>
                <div className="text-[11px] text-[#8e8e93] mt-0.5 leading-snug">
                  {focusMode
                    ? '已隐藏倒计时、热力图与管理项'
                    : '当前已展开全部统计与辅助工具'}
                </div>
              </div>
              <span
                className={`relative shrink-0 w-[46px] h-[28px] rounded-full transition-colors duration-200 ${
                  focusMode ? 'bg-[#34c759]' : 'bg-black/[0.16] dark:bg-white/[0.22]'
                }`}
              >
                <span
                  className={`absolute top-[2px] left-[2px] w-[24px] h-[24px] rounded-full bg-white shadow-sm transition-transform duration-200 ease-[cubic-bezier(0.28,1.2,0.36,1)] ${
                    focusMode ? 'translate-x-[18px]' : 'translate-x-0'
                  }`}
                />
              </span>
            </button>

            {/* Quick access to secondary utilities without cluttering the study workspace */}
            <div className="divide-y divide-black/[0.06] dark:divide-white/[0.08] rounded-[16px] bg-white/80 dark:bg-white/[0.05] border border-black/[0.04] dark:border-white/[0.07] overflow-hidden">
              <button
                type="button"
                onClick={() => {
                  void toggleLightDark();
                }}
                className="w-full flex items-center justify-between px-3.5 py-2.5 text-[13px] font-medium text-[#1c1c1e] dark:text-white hover:bg-black/[0.03] dark:hover:bg-white/[0.05] transition"
              >
                <span className="flex items-center gap-2.5">
                  {isDarkNow ? (
                    <Sun className="w-4 h-4 text-[#ff9f0a]" />
                  ) : (
                    <Moon className="w-4 h-4 text-[#5856d6]" />
                  )}
                  <span>外观模式</span>
                </span>
                <span className="text-[12px] text-[#8e8e93]">
                  {isDarkNow ? '深色' : '浅色'}
                </span>
              </button>

              {hasGistCreds && !isOffline && (
                <button
                  type="button"
                  onClick={() => {
                    setToolsOpen(false);
                    void handleQuickSync();
                  }}
                  disabled={syncStatus.state === 'syncing'}
                  className="w-full flex items-center justify-between px-3.5 py-2.5 text-[13px] font-medium text-[#1c1c1e] dark:text-white hover:bg-black/[0.03] dark:hover:bg-white/[0.05] transition"
                >
                  <span className="flex items-center gap-2.5">
                    <RefreshCw
                      className={`w-4 h-4 text-[#007aff] dark:text-[#0a84ff] ${
                        syncStatus.state === 'syncing' ? 'animate-spin' : ''
                      }`}
                    />
                    <span>双向云同步</span>
                  </span>
                  <span className="text-[11px] text-[#8e8e93]">
                    {syncStatus.state === 'syncing' ? '同步中…' : '立即同步'}
                  </span>
                </button>
              )}

              <button
                type="button"
                onClick={() => {
                  setToolsOpen(false);
                  navigateToRoute('/import');
                }}
                className="w-full flex items-center justify-between px-3.5 py-2.5 text-[13px] font-medium text-[#1c1c1e] dark:text-white hover:bg-black/[0.03] dark:hover:bg-white/[0.05] transition"
              >
                <span className="flex items-center gap-2.5">
                  <FolderUp className="w-4 h-4 text-[#34c759] dark:text-[#30d158]" />
                  <span>笔记与题库导入</span>
                </span>
                <span className="text-[11px] text-[#8e8e93]">MD / JSON</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setToolsOpen(false);
                  navigateToRoute('/settings');
                }}
                className="w-full flex items-center justify-between px-3.5 py-2.5 text-[13px] font-medium text-[#1c1c1e] dark:text-white hover:bg-black/[0.03] dark:hover:bg-white/[0.05] transition"
              >
                <span className="flex items-center gap-2.5">
                  <Settings className="w-4 h-4 text-[#8e8e93]" />
                  <span>同步、备份与 AI 设置</span>
                </span>
                <span className="text-[11px] text-[#8e8e93]">进入</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Subtle iOS Back-to-Top Floating Pill on Long Pages */}
      {showBackToTop && (
        <button
          type="button"
          onClick={() => {
            triggerHaptic(6);
            resetTabScroll(location.pathname);
            window.scrollTo({ top: 0, behavior: 'smooth' });
          }}
          aria-label="回到顶部"
          title="回到顶部"
          className="ios-btn ios-reveal fixed right-4 bottom-[92px] lg:bottom-6 z-25 w-10 h-10 rounded-full ios-glass border border-black/[0.08] dark:border-white/[0.14] shadow-md flex items-center justify-center text-[#007aff] dark:text-[#0a84ff]"
        >
          <ArrowUp className="w-4 h-4" strokeWidth={2.4} />
        </button>
      )}

      {/* Mobile Native iOS Liquid-Glass Floating Dock with Live Sliding Capsule & Thumb Scrubbing */}
      <nav
        aria-label="底部导航"
        className="lg:hidden fixed bottom-0 inset-x-0 z-30 pb-safe px-3 pt-1 pointer-events-none select-none [-webkit-touch-callout:none]"
      >
        <div
          className="ios-dock-shell pointer-events-auto max-w-md mx-auto mb-1.5 rounded-[30px] p-1.5 touch-none"
          onPointerDown={handleDockPointerDown}
          onPointerMove={handleDockPointerMove}
          onPointerUp={(e) => finishDockDrag(e, false)}
          onPointerCancel={(e) => finishDockDrag(e, true)}
          onDragStart={(e) => e.preventDefault()}
        >
          <div ref={dockTrackRef} className="relative h-[54px]">
            {/* Live Elevated Liquid-Glass Sliding Active Capsule */}
            <div
              aria-hidden="true"
              className={`ios-dock-pill-surface pointer-events-none absolute top-0 bottom-0 left-0 rounded-[24px] will-change-transform ${
                dockScrub
                  ? 'transition-none'
                  : 'transition-[transform,opacity] duration-[340ms] ease-[cubic-bezier(0.28,1.2,0.36,1)]'
              }`}
              style={{
                width: '20%',
                opacity: effectiveMobileIdx >= 0 ? 1 : 0,
                transform: `translate3d(${dockPillTranslatePct}%, 0, 0)${
                  dockScrub ? ' scale(1.045)' : effectiveMobileIdx >= 0 ? ' scale(1)' : ' scale(0.88)'
                }`,
              }}
            />

            <div className="relative z-10 grid grid-cols-5 h-full">
              {mobileTabs.map((item, idx) => {
                const Icon = item.icon;
                const isSelected = effectiveMobileIdx === idx;
                return (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    end={item.to === '/'}
                    draggable={false}
                    onDragStart={(e) => e.preventDefault()}
                    onClick={(e) => handleLinkClick(e, item.to)}
                    onPointerEnter={item.to === '/visual-lab' ? () => void preloadVisualLab() : undefined}
                    onTouchStart={item.to === '/visual-lab' ? () => void preloadVisualLab() : undefined}
                    className={`ios-btn relative flex flex-col items-center justify-center gap-0.5 rounded-[24px] text-[10px] font-semibold transition-colors duration-200 ${
                      isSelected
                        ? 'text-[#007aff] dark:text-[#0a84ff]'
                        : 'text-[#6e6e73] dark:text-[#98989d]'
                    }`}
                  >
                    <div
                      className={`relative ${isSelected && !dockScrub ? 'ios-tab-pop' : ''}`}
                    >
                      <Icon className="w-[21px] h-[21px]" strokeWidth={isSelected ? 2.35 : 1.85} />
                      {item.badge > 0 && item.badgeDanger && (
                        <span className="absolute -top-1 -right-2.5 min-w-[16px] h-4 px-1 rounded-full bg-[#ff3b30] text-white text-[10px] font-bold flex items-center justify-center shadow-xs">
                          {item.badge > 99 ? '99+' : item.badge}
                        </span>
                      )}
                    </div>
                    <span>{item.shortLabel}</span>
                  </NavLink>
                );
              })}
            </div>
          </div>
        </div>
      </nav>
    </div>
  );
};
