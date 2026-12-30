import React, { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useIosNavigate } from '../utils/iosTransition';
import { useCachedLiveQuery } from '../db/useCachedLiveQuery';
import {
  BookOpen,
  CheckCircle2,
  ChevronRight,
  Circle,
  ExternalLink,
  Film,
  PenTool,
  Play,
  Plus,
  Trash2,
  WifiOff,
  X,
} from 'lucide-react';
import { db, notifyLocalChange, saveVideoNote, toggleVideoWatched } from '../db/database';
import { CURATED_VIDEOS, parseVideoInput } from '../data/videos';
import { MODULE_MAP, SYLLABUS_MODULES } from '../data/syllabus';
import { MathText } from '../components/MathText';
import { showIosToast } from '../components/IosToast';
import { useUiMode } from '../contexts/UiModeContext';
import type { CustomVideoRecord, ModuleId, VideoLesson } from '../types';

export const VideosPage: React.FC = () => {
  const navigate = useIosNavigate();
  const { focusMode } = useUiMode();
  const [searchParams, setSearchParams] = useSearchParams();
  const initialModule = (searchParams.get('module') as ModuleId | 'all') || 'm0';

  const [moduleFilter, setModuleFilter] = useState<ModuleId | 'all'>(
    initialModule === 'all' || MODULE_MAP[initialModule] ? initialModule : 'm0'
  );
  const [selectedVideoId, setSelectedVideoId] = useState<string | null>(null);
  const [noteDraft, setNoteDraft] = useState('');
  const [noteSavedHint, setNoteSavedHint] = useState(false);
  const [isOffline, setIsOffline] = useState(!navigator.onLine);
  const isMobileDevice =
    typeof navigator !== 'undefined' && /iPhone|iPad|iPod|Android|Mobile/i.test(navigator.userAgent);

  // Add custom video modal state
  const [addModalOpen, setAddModalOpen] = useState(false);
  const [customUrl, setCustomUrl] = useState('');
  const [customTitle, setCustomTitle] = useState('');
  const [customTeacher, setCustomTeacher] = useState('B站自选老师');
  const [customModule, setCustomModule] = useState<ModuleId>('m0');
  const [customTip, setCustomTip] = useState('');
  const [addError, setAddError] = useState('');

  useEffect(() => {
    const m = searchParams.get('module') as ModuleId | 'all' | null;
    if (m && (m === 'all' || MODULE_MAP[m])) {
      setModuleFilter(m);
    }
  }, [searchParams]);

  useEffect(() => {
    const onOnline = () => setIsOffline(false);
    const onOffline = () => setIsOffline(true);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, []);

  const customVideos = useCachedLiveQuery('customVideos', () => db.customVideos.toArray(), [], []);
  const videoProgressList = useCachedLiveQuery('videoProgress', () => db.videoProgress.toArray(), [], []);

  const progressMap = useMemo(() => {
    const m = new Map<string, { watched: boolean; note: string }>();
    for (const r of videoProgressList) {
      m.set(r.videoId, { watched: r.watched, note: r.note });
    }
    return m;
  }, [videoProgressList]);

  const allVideos = useMemo<VideoLesson[]>(() => {
    return [...CURATED_VIDEOS, ...customVideos];
  }, [customVideos]);

  const filteredVideos = useMemo(() => {
    if (moduleFilter === 'all') return allVideos;
    return allVideos.filter((v) => v.moduleId === moduleFilter);
  }, [allVideos, moduleFilter]);

  const activeVideo = useMemo(() => {
    if (filteredVideos.length === 0) return null;
    const found = filteredVideos.find((v) => v.id === selectedVideoId);
    if (found) return found;
    // Prefer first unwatched video in current chapter
    const firstUnwatched = filteredVideos.find((v) => !progressMap.get(v.id)?.watched);
    return firstUnwatched ?? filteredVideos[0];
  }, [filteredVideos, selectedVideoId, progressMap]);

  useEffect(() => {
    if (!activeVideo) {
      setNoteDraft('');
      return;
    }
    setNoteDraft(progressMap.get(activeVideo.id)?.note ?? '');
    setNoteSavedHint(false);
  }, [activeVideo?.id]);

  const stats = useMemo(() => {
    const total = allVideos.length;
    const watched = allVideos.filter((v) => progressMap.get(v.id)?.watched).length;
    const byModule: Record<ModuleId, { watched: number; total: number }> = {
      m0: { watched: 0, total: 0 },
      m1: { watched: 0, total: 0 },
      m2: { watched: 0, total: 0 },
      m3: { watched: 0, total: 0 },
      m4: { watched: 0, total: 0 },
      m5: { watched: 0, total: 0 },
      m6: { watched: 0, total: 0 },
    };
    for (const v of allVideos) {
      byModule[v.moduleId].total++;
      if (progressMap.get(v.id)?.watched) byModule[v.moduleId].watched++;
    }
    return {
      total,
      watched,
      percent: total > 0 ? Math.round((watched / total) * 100) : 0,
      byModule,
    };
  }, [allVideos, progressMap]);

  const handleSelectModule = (m: ModuleId | 'all') => {
    setModuleFilter(m);
    setSelectedVideoId(null);
    setSearchParams(
      (prev) => {
        const p = new URLSearchParams(prev);
        p.set('module', m);
        return p;
      },
      { replace: true }
    );
  };

  const handleSaveNote = async () => {
    if (!activeVideo) return;
    await saveVideoNote(activeVideo.id, activeVideo.moduleId, noteDraft);
    setNoteSavedHint(true);
    showIosToast('视频学习笔记已保存', 'success');
    setTimeout(() => setNoteSavedHint(false), 1800);
  };

  const handleGoNext = () => {
    if (!activeVideo || filteredVideos.length <= 1) return;
    const idx = filteredVideos.findIndex((v) => v.id === activeVideo.id);
    const next = filteredVideos[(idx + 1) % filteredVideos.length];
    setSelectedVideoId(next.id);
  };

  const parsedPreview = useMemo(() => {
    if (!customUrl.trim()) return null;
    return parseVideoInput(customUrl);
  }, [customUrl]);

  const handleAddCustomVideo = async (e: React.FormEvent) => {
    e.preventDefault();
    setAddError('');
    if (!customUrl.trim()) {
      setAddError('请粘贴 B站视频链接、BV 号或其他中文课程网址');
      return;
    }
    if (!customTitle.trim()) {
      setAddError('请填写这一小节的视频标题');
      return;
    }
    const parsed = parseVideoInput(customUrl);
    const rec: CustomVideoRecord = {
      id: `custom-video-${Date.now()}`,
      moduleId: customModule,
      title: customTitle.trim(),
      teacher: customTeacher.trim() || '自选老师',
      styleTag: '自选课程',
      bvid: parsed.bvid,
      page: parsed.page,
      youtubeId: parsed.youtubeId,
      externalUrl: parsed.externalUrl,
      focusTip: customTip.trim() || '这是你收藏的自选中文视频课，听完别忘了动手算 2 道对应章节题巩固！',
      isCustom: true,
      createdAt: new Date().toISOString(),
    };
    await db.customVideos.put(rec);
    notifyLocalChange();
    setAddModalOpen(false);
    setCustomUrl('');
    setCustomTitle('');
    setCustomTip('');
    setModuleFilter(customModule);
    setSelectedVideoId(rec.id);
  };

  const handleDeleteCustomVideo = async (id: string) => {
    await db.customVideos.delete(id);
    notifyLocalChange();
    if (selectedVideoId === id) setSelectedVideoId(null);
  };

  const isActiveWatched = activeVideo ? Boolean(progressMap.get(activeVideo.id)?.watched) : false;

  const embedSrc = useMemo(() => {
    if (activeVideo?.youtubeId) {
      return `https://www.youtube-nocookie.com/embed/${activeVideo.youtubeId}?playsinline=1&rel=0`;
    }
    if (!activeVideo?.bvid) return '';
    const p = activeVideo.page ?? 1;
    return `https://player.bilibili.com/player.html?isOutside=true&bvid=${activeVideo.bvid}&p=${p}&page=${p}&high_quality=1&danmaku=0&autoplay=0`;
  }, [activeVideo?.bvid, activeVideo?.page, activeVideo?.youtubeId]);

  const isDirectVideoFile = Boolean(
    activeVideo && !activeVideo.bvid && /\.(mp4|webm|ogg)(\?|$)/i.test(activeVideo.externalUrl)
  );

  return (
    <div className="space-y-5">
      {/* iOS Large Title Header */}
      <section className="flex items-end justify-between gap-3 px-0.5">
        <div className="space-y-1">
          <h1 className="text-[28px] sm:text-[32px] font-bold tracking-tight text-[#1c1c1e] dark:text-white leading-tight">
            视频课
          </h1>
          {!focusMode && (
            <p className="text-[13px] text-[#8e8e93]">
              宋浩精讲 + 3Blue1Brown 动画 · 已看 {stats.watched}/{stats.total} 节（{stats.percent}%）
            </p>
          )}
        </div>

        {!focusMode && (
          <button
            type="button"
            onClick={() => {
              setCustomModule(moduleFilter === 'all' ? 'm0' : moduleFilter);
              setAddError('');
              setAddModalOpen(true);
            }}
            className="ios-press inline-flex items-center justify-center gap-1 px-3.5 py-2 rounded-full text-xs sm:text-[13px] font-semibold bg-[#007aff] dark:bg-[#0a84ff] text-white shrink-0"
          >
            <Plus className="w-4 h-4" />
            添加视频
          </button>
        )}
      </section>

      {/* Clean Progress Bar inside subtle iOS pill (hidden in Focus Mode) */}
      {!focusMode && (
        <div className="ios-card px-4 py-3 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-xs font-medium text-[#3a3a3c] dark:text-[#d1d1d6] shrink-0">
            <Film className="w-4 h-4 text-[#007aff] dark:text-[#0a84ff]" />
            <span>总观看进度</span>
          </div>
          <div className="flex-1 max-w-xs h-2 rounded-full bg-black/[0.06] dark:bg-white/[0.1] overflow-hidden">
            <div
              className="h-full rounded-full bg-[#34c759] transition-all"
              style={{ width: `${stats.percent}%` }}
            />
          </div>
          <span className="text-xs font-semibold tabular-nums text-[#8e8e93] shrink-0">
            {stats.percent}%
          </span>
        </div>
      )}

      {/* Horizontal Scrollable iOS Module Pills */}
      <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
        <button
          type="button"
          onClick={(e) => {
            e.currentTarget.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' });
            handleSelectModule('all');
          }}
          className={`ios-btn shrink-0 px-3 py-1.5 rounded-full text-xs font-medium transition ${
            moduleFilter === 'all'
              ? 'bg-[#007aff] dark:bg-[#0a84ff] text-white'
              : 'bg-white dark:bg-[#1c1c1e] text-[#636366] dark:text-[#aeaeb2]'
          }`}
        >
          全部 ({stats.watched}/{stats.total})
        </button>
        {SYLLABUS_MODULES.map((m) => {
          const st = stats.byModule[m.id];
          const active = moduleFilter === m.id;
          return (
            <button
              key={m.id}
              type="button"
              onClick={(e) => {
                e.currentTarget.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' });
                handleSelectModule(m.id);
              }}
              className={`ios-btn shrink-0 px-3 py-1.5 rounded-full text-xs font-medium transition ${
                active
                  ? 'bg-[#007aff] dark:bg-[#0a84ff] text-white'
                  : 'bg-white dark:bg-[#1c1c1e] text-[#636366] dark:text-[#aeaeb2]'
              }`}
            >
              {m.shortTitle} ({st.watched}/{st.total})
            </button>
          );
        })}
      </div>

      {/* Main Player + Playlist Split */}
      {activeVideo && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          {/* Left 8 cols: Player + Notes + Practice links */}
          <div className="lg:col-span-8 space-y-4">
            <div className="ios-card overflow-hidden">
              {/* Desktop 16:9 Embedded Player (Hidden for Bilibili on mobile where only app jump is kept) */}
              {!(isMobileDevice && activeVideo.bvid && !activeVideo.youtubeId) && (
                <div className="relative w-full aspect-video bg-[#111318]">
                  {isOffline ? (
                    <div className="absolute inset-0 flex flex-col items-center justify-center p-6 text-center text-white/85 space-y-2">
                      <WifiOff className="w-8 h-8 text-amber-400" />
                      <div className="text-sm font-semibold">当前处于离线模式，视频需联网播放</div>
                      <p className="text-xs text-white/65 max-w-sm">
                        断网期间你可以照常使用本站内置的公式遮挡卡片、题库和动态高数实验！
                      </p>
                    </div>
                  ) : addModalOpen ? (
                    <div className="absolute inset-0 flex flex-col items-center justify-center p-6 text-center text-white/60 text-xs">
                      正在打开添加课程弹窗…
                    </div>
                  ) : activeVideo.youtubeId ? (
                    <iframe
                      key={activeVideo.youtubeId}
                      src={embedSrc}
                      title={activeVideo.title}
                      className="absolute inset-0 w-full h-full border-0"
                      allowFullScreen
                      allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                    />
                  ) : activeVideo.bvid ? (
                    <iframe
                      key={`${activeVideo.bvid}-${activeVideo.page ?? 1}`}
                      src={embedSrc}
                      title={activeVideo.title}
                      className="absolute inset-0 w-full h-full border-0"
                      scrolling="no"
                      allowFullScreen
                      referrerPolicy="no-referrer"
                      allow="autoplay; fullscreen; picture-in-picture"
                    />
                  ) : isDirectVideoFile ? (
                    <video
                      key={activeVideo.externalUrl}
                      src={activeVideo.externalUrl}
                      controls
                      playsInline
                      className="absolute inset-0 w-full h-full bg-black"
                    />
                  ) : (
                    <div className="absolute inset-0 flex flex-col items-center justify-center p-6 text-center text-white space-y-3">
                      <Play className="w-10 h-10 text-blue-400" />
                      <div className="text-sm font-semibold">{activeVideo.title}</div>
                      <a
                        href={activeVideo.externalUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-medium bg-blue-600 text-white hover:bg-blue-700"
                      >
                        打开外部视频播放
                        <ExternalLink className="w-3.5 h-3.5" />
                      </a>
                    </div>
                  )}
                </div>
              )}

              {/* Player Info & Controls */}
              <div className="p-4 sm:p-5 space-y-4">
                <div className="space-y-1.5">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="text-[11px] font-mono px-2 py-0.5 rounded bg-[#f1f0ec] dark:bg-[#2c2c2a] text-[#4a4842] dark:text-[#d4d3ce]">
                      {MODULE_MAP[activeVideo.moduleId].code}
                    </span>
                    <span className="text-[11px] font-medium px-2 py-0.5 rounded bg-blue-50 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300">
                      {activeVideo.teacher}
                    </span>
                    <span
                      className={`text-[11px] font-medium px-2 py-0.5 rounded ${
                        activeVideo.styleTag === '动画直觉'
                          ? 'bg-purple-50 text-purple-700 dark:bg-purple-950/50 dark:text-purple-300'
                          : activeVideo.styleTag === '自选课程'
                            ? 'bg-indigo-50 text-indigo-700 dark:bg-indigo-950/50 dark:text-indigo-300'
                            : 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300'
                      }`}
                    >
                      {activeVideo.styleTag}
                    </span>
                    {activeVideo.bvid && (
                      <span className="text-[11px] font-mono text-[#787774] dark:text-[#9b9a97]">
                        B站 P{activeVideo.page ?? 1}
                      </span>
                    )}
                  </div>
                  <h2 className="text-base sm:text-lg font-bold text-[#1f1f1d] dark:text-white">
                    {activeVideo.title}
                  </h2>
                </div>

                {/* Mobile Clean Direct Jump Primary Button */}
                {isMobileDevice && activeVideo.bvid && !activeVideo.youtubeId && (
                  <a
                    href={activeVideo.externalUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="w-full py-3 px-4 rounded-xl text-sm font-semibold bg-[#fb7299] text-white hover:opacity-95 active:scale-[0.99] transition inline-flex items-center justify-center gap-2 shadow-xs"
                  >
                    <Play className="w-4 h-4 fill-current" />
                    跳转 B站观看本节（P{activeVideo.page ?? 1}）
                    <ExternalLink className="w-4 h-4" />
                  </a>
                )}

                {/* Action buttons */}
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={async () => {
                      const next = await toggleVideoWatched(activeVideo.id, activeVideo.moduleId);
                      showIosToast(next ? '已标记本节看完' : '已取消已看标记', next ? 'success' : 'info');
                    }}
                    className={`ios-btn inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-xs font-semibold transition ${
                      isActiveWatched
                        ? 'bg-[#34c759] text-white'
                        : 'bg-[#007aff] dark:bg-[#0a84ff] text-white'
                    }`}
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    {isActiveWatched ? '已看完本节（点击取消）' : '标记本节已看完'}
                  </button>

                  <button
                    type="button"
                    onClick={handleGoNext}
                    className="ios-btn inline-flex items-center gap-1 px-3.5 py-2 rounded-full text-xs font-medium bg-[#f2f2f7] dark:bg-[#2c2c2e] text-[#1c1c1e] dark:text-white"
                  >
                    下一小节
                    <ChevronRight className="w-3.5 h-3.5" />
                  </button>

                  {!(isMobileDevice && activeVideo.bvid && !activeVideo.youtubeId) && (
                    <a
                      href={activeVideo.externalUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 px-3 py-2 rounded-xl text-xs font-medium border border-pink-200 dark:border-pink-900/60 bg-pink-50/70 dark:bg-pink-950/30 text-pink-700 dark:text-pink-300 hover:bg-pink-100/70 dark:hover:bg-pink-950/50"
                    >
                      在 B站打开
                      <ExternalLink className="w-3.5 h-3.5" />
                    </a>
                  )}
                </div>

                {/* Zero-base Focus Tip */}
                <div className="rounded-xl bg-blue-50/60 dark:bg-blue-950/25 border border-blue-100 dark:border-blue-900/40 px-3.5 py-3 text-xs sm:text-sm text-blue-950 dark:text-blue-200 leading-relaxed">
                  <span className="font-semibold">零基础听课重点：</span>
                  <MathText text={activeVideo.focusTip} />
                </div>

                {/* Companion Shortcuts (hidden in Focus Mode) */}
                {!focusMode && (
                  <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-[#f0efe9] dark:border-[#2c2c2a]">
                    <span className="text-xs text-[#787774] dark:text-[#9b9a97]">
                      看完立刻动手巩固（听 1 节 + 算 2 题最高效）：
                    </span>
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() => navigate(`/practice?module=${activeVideo.moduleId}`)}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-medium bg-[#f7f6f3] dark:bg-[#282826] hover:bg-[#ecebe7] dark:hover:bg-[#343432]"
                      >
                        <PenTool className="w-3.5 h-3.5 text-blue-500" />
                        刷本章配套题
                      </button>
                      <button
                        type="button"
                        onClick={() => navigate(`/formulas?module=${activeVideo.moduleId}`)}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-medium bg-[#f7f6f3] dark:bg-[#282826] hover:bg-[#ecebe7] dark:hover:bg-[#343432]"
                      >
                        <BookOpen className="w-3.5 h-3.5 text-emerald-500" />
                        背本章公式卡
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* Per-lesson Quick Takeaway Note (hidden in Focus Mode) */}
            {!focusMode && (
              <div className="rounded-2xl border border-[#eae9e5] dark:border-[#2e2e2c] bg-white dark:bg-[#202020] p-4 sm:p-5 space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-[#1f1f1d] dark:text-white">
                    本节听课速记（随 Gist 自动同步到手机/电脑）
                  </span>
                  {noteSavedHint && (
                    <span className="text-[11px] text-emerald-600 dark:text-emerald-400">
                      ✓ 已保存到本机
                    </span>
                  )}
                </div>
                <textarea
                  rows={3}
                  value={noteDraft}
                  onChange={(e) => setNoteDraft(e.target.value)}
                  onBlur={handleSaveNote}
                  placeholder="记下这节课最让你恍然大悟的 1~2 句话、老师提醒的易错点或停顿时间戳..."
                  className="w-full p-3 text-xs sm:text-sm rounded-xl border border-[#e5e4df] dark:border-[#343432] bg-[#fbfaf8] dark:bg-[#191919] focus:outline-none focus:ring-2 focus:ring-blue-500/30"
                />
                <div className="flex justify-end">
                  <button
                    type="button"
                    onClick={handleSaveNote}
                    className="px-3 py-1.5 rounded-lg text-xs font-medium bg-[#f1f0ec] dark:bg-[#2c2c2a] hover:bg-[#e5e4df] dark:hover:bg-[#383835]"
                  >
                    保存本节速记
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Right 4 cols: Chapter Mini-Lesson Playlist */}
          <div className="lg:col-span-4 rounded-2xl border border-[#eae9e5] dark:border-[#2e2e2c] bg-white dark:bg-[#202020] overflow-hidden">
            <div className="px-4 py-3 border-b border-[#f0efe9] dark:border-[#2c2c2a] bg-[#fbfaf8] dark:bg-[#242422] flex items-center justify-between">
              <span className="text-xs font-semibold text-[#1f1f1d] dark:text-white">
                {moduleFilter === 'all'
                  ? `全套数二小课（${filteredVideos.length} 节）`
                  : `${MODULE_MAP[moduleFilter].code} ${MODULE_MAP[moduleFilter].shortTitle}（${filteredVideos.length} 节）`}
              </span>
              <span className="text-[11px] text-[#787774]">点选切换</span>
            </div>

            <div className="divide-y divide-[#f0efe9] dark:divide-[#2a2a28] max-h-[600px] overflow-y-auto">
              {filteredVideos.map((v) => {
                const isSelected = activeVideo.id === v.id;
                const watched = Boolean(progressMap.get(v.id)?.watched);
                return (
                  <div
                    key={v.id}
                    className={`flex items-start gap-2.5 p-3.5 transition ${
                      isSelected
                        ? 'bg-blue-50/70 dark:bg-blue-950/35'
                        : 'hover:bg-[#faf9f6] dark:hover:bg-[#262624]'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => toggleVideoWatched(v.id, v.moduleId)}
                      className="mt-0.5 shrink-0 text-[#9b9a97] hover:text-emerald-600 transition"
                      aria-label={watched ? '取消已看' : '标记已看'}
                    >
                      {watched ? (
                        <CheckCircle2 className="w-4 h-4 text-emerald-500" />
                      ) : (
                        <Circle className="w-4 h-4" />
                      )}
                    </button>

                    <button
                      type="button"
                      onClick={() => setSelectedVideoId(v.id)}
                      className="flex-1 text-left min-w-0 space-y-1"
                    >
                      <div
                        className={`text-xs sm:text-[13px] font-medium leading-snug ${
                          isSelected
                            ? 'text-blue-700 dark:text-blue-300 font-semibold'
                            : watched
                              ? 'text-[#787774] dark:text-[#9b9a97]'
                              : 'text-[#1f1f1d] dark:text-white'
                        }`}
                      >
                        {v.title}
                      </div>
                      <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-[#787774] dark:text-[#9b9a97]">
                        <span>{v.teacher}</span>
                        <span>·</span>
                        <span>{v.styleTag}</span>
                        {v.bvid && <span>· P{v.page ?? 1}</span>}
                      </div>
                    </button>

                    {v.isCustom && (
                      <button
                        type="button"
                        onClick={() => handleDeleteCustomVideo(v.id)}
                        className="p-1 rounded text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/40 shrink-0"
                        aria-label="删除自定义视频"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* Add Custom Chinese Video Modal */}
      {addModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/40 backdrop-blur-[2px] p-0 sm:p-4"
          onClick={() => setAddModalOpen(false)}
        >
          <div
            className="w-full sm:max-w-lg rounded-t-2xl sm:rounded-2xl bg-white dark:bg-[#202020] border border-[#e9e8e4] dark:border-[#323230] shadow-xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between px-5 py-3.5 border-b border-[#ecebe7] dark:border-[#2e2e2c]">
              <h3 className="text-sm font-semibold text-[#1f1f1d] dark:text-white">
                添加自定义中文视频小课（支持 B站自动嵌入）
              </h3>
              <button
                type="button"
                onClick={() => setAddModalOpen(false)}
                className="p-1 rounded-lg text-[#787774] hover:bg-[#f1f0ec] dark:hover:bg-[#2c2c2a]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleAddCustomVideo} className="p-5 space-y-3.5">
              {addError && (
                <div className="text-xs px-3 py-2 rounded-lg bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-800/50">
                  {addError}
                </div>
              )}

              <div className="space-y-1">
                <label className="text-xs font-medium text-[#4a4842] dark:text-[#cfceca]">
                  视频链接（支持 B站链接/BV号、YouTube 链接或 .mp4 直链）
                </label>
                <input
                  type="text"
                  value={customUrl}
                  onChange={(e) => setCustomUrl(e.target.value)}
                  placeholder="粘贴 B站、YouTube 或 .mp4 链接，自动识别并嵌入播放"
                  className="w-full px-3 py-2 text-sm rounded-lg border border-[#e5e4df] dark:border-[#343432] bg-[#fbfaf8] dark:bg-[#191919]"
                />
                {parsedPreview?.bvid && (
                  <div className="text-[11px] text-emerald-600 dark:text-emerald-400">
                    ✓ 已识别 B站视频：{parsedPreview.bvid}（第 {parsedPreview.page} 集）
                  </div>
                )}
                {parsedPreview?.youtubeId && (
                  <div className="text-[11px] text-emerald-600 dark:text-emerald-400">
                    ✓ 已识别 YouTube 视频（支持 iPhone 站内原生播放）：{parsedPreview.youtubeId}
                  </div>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="text-xs font-medium text-[#4a4842] dark:text-[#cfceca]">
                    归属章节
                  </label>
                  <select
                    value={customModule}
                    onChange={(e) => setCustomModule(e.target.value as ModuleId)}
                    className="w-full px-3 py-2 text-sm rounded-lg border border-[#e5e4df] dark:border-[#343432] bg-white dark:bg-[#191919]"
                  >
                    {SYLLABUS_MODULES.map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.code} · {m.shortTitle}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-medium text-[#4a4842] dark:text-[#cfceca]">
                    主讲老师 / UP主
                  </label>
                  <input
                    type="text"
                    value={customTeacher}
                    onChange={(e) => setCustomTeacher(e.target.value)}
                    placeholder="如：武忠祥 / 汤家凤 / 一数 / 宋浩"
                    className="w-full px-3 py-2 text-sm rounded-lg border border-[#e5e4df] dark:border-[#343432] bg-[#fbfaf8] dark:bg-[#191919]"
                  />
                </div>
              </div>

              <div className="space-y-1">
                <label className="text-xs font-medium text-[#4a4842] dark:text-[#cfceca]">
                  小节标题
                </label>
                <input
                  type="text"
                  value={customTitle}
                  onChange={(e) => setCustomTitle(e.target.value)}
                  placeholder="例如：反三角函数一个视频学懂 / 武忠祥每日一题-极限"
                  className="w-full px-3 py-2 text-sm rounded-lg border border-[#e5e4df] dark:border-[#343432] bg-[#fbfaf8] dark:bg-[#191919]"
                />
              </div>

              <div className="space-y-1">
                <label className="text-xs font-medium text-[#4a4842] dark:text-[#cfceca]">
                  听课重点备注（可选）
                </label>
                <input
                  type="text"
                  value={customTip}
                  onChange={(e) => setCustomTip(e.target.value)}
                  placeholder="例如：重点记 12:30 的三角换元步骤"
                  className="w-full px-3 py-2 text-sm rounded-lg border border-[#e5e4df] dark:border-[#343432] bg-[#fbfaf8] dark:bg-[#191919]"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setAddModalOpen(false)}
                  className="px-3.5 py-2 rounded-lg text-xs border border-[#e5e4df] dark:border-[#343432]"
                >
                  取消
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-lg text-xs font-medium bg-blue-600 text-white hover:bg-blue-700"
                >
                  保存到本章课程列表
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
