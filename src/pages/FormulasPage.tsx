import React, { useEffect, useMemo, useRef, useState, useTransition } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useCachedLiveQuery } from '../db/useCachedLiveQuery';
import {
  AlertCircle,
  Bookmark,
  BookmarkCheck,
  Eye,
  EyeOff,
  RotateCcw,
  Search,
  Sparkles,
} from 'lucide-react';
import { db, notifyLocalChange, rateFlashcard, toggleFlashcard } from '../db/database';
import { COMPARISON_CARDS, FORMULAS } from '../data/formulas';
import { MODULE_MAP, SYLLABUS_MODULES } from '../data/syllabus';
import { FormulaBlock, MathText } from '../components/MathText';
import { IosSegmentedControl } from '../components/IosSegmentedControl';
import { showIosToast, triggerHaptic } from '../components/IosToast';
import { useUiMode } from '../contexts/UiModeContext';
import { formatRelativeDue, isDueForReview } from '../utils/ebbinghaus';
import type { ModuleId } from '../types';

type FormulaTab = 'all' | 'compare' | 'flashcards';

export const FormulasPage: React.FC = () => {
  const { focusMode } = useUiMode();
  const [searchParams, setSearchParams] = useSearchParams();
  const initialTab = (searchParams.get('tab') as FormulaTab) || 'all';
  const initialModule = (searchParams.get('module') as ModuleId | 'all') || 'all';

  const [tab, setTab] = useState<FormulaTab>(initialTab);
  const [moduleFilter, setModuleFilter] = useState<ModuleId | 'all'>(initialModule);
  const [visualModule, setVisualModule] = useState<ModuleId | 'all'>(initialModule);
  const [, startTransition] = useTransition();
  const [search, setSearch] = useState('');
  const [onlyHighFreq, setOnlyHighFreq] = useState(false);

  // Occlusion Flashcard state
  const [cardIndex, setCardIndex] = useState(0);
  const [revealed, setRevealed] = useState(false);
  const [poppedFormulaId, setPoppedFormulaId] = useState<string | null>(null);
  const cardSwipeRef = useRef<{ x: number; y: number } | null>(null);

  useEffect(() => {
    const t = searchParams.get('tab') as FormulaTab | null;
    if (t && ['all', 'compare', 'flashcards'].includes(t)) setTab(t);
    const m = searchParams.get('module') as ModuleId | null;
    if (m && MODULE_MAP[m]) {
      setModuleFilter(m);
      setVisualModule(m);
    } else if (!m) {
      setModuleFilter('all');
      setVisualModule('all');
    }
  }, [searchParams]);

  const flashcards = useCachedLiveQuery('flashcards', () => db.flashcards.toArray(), [], []);

  const flashcardIdSet = useMemo(
    () => new Set(flashcards.map((f) => f.formulaId)),
    [flashcards]
  );

  const filteredFormulas = useMemo(() => {
    const q = search.trim().toLowerCase();
    return FORMULAS.filter((f) => {
      if (moduleFilter !== 'all' && f.moduleId !== moduleFilter) return false;
      if (onlyHighFreq && !f.highFreq) return false;
      if (!q) return true;
      return (
        f.title.toLowerCase().includes(q) ||
        f.category.toLowerCase().includes(q) ||
        f.tip.toLowerCase().includes(q) ||
        f.lhs.toLowerCase().includes(q) ||
        f.rhs.toLowerCase().includes(q) ||
        f.tags.some((t) => t.toLowerCase().includes(q))
      );
    });
  }, [moduleFilter, onlyHighFreq, search]);

  const filteredComparisons = useMemo(() => {
    if (moduleFilter === 'all') return COMPARISON_CARDS;
    return COMPARISON_CARDS.filter((c) => c.moduleId === moduleFilter);
  }, [moduleFilter]);

  const orderedFlashcards = useMemo(() => {
    const formulaById = new Map(FORMULAS.map((f) => [f.id, f]));
    return flashcards
      .map((rec) => ({
        record: rec,
        formula: formulaById.get(rec.formulaId),
        due: isDueForReview(rec.nextReviewAt),
      }))
      .filter((x): x is { record: typeof x.record; formula: NonNullable<typeof x.formula>; due: boolean } => Boolean(x.formula))
      .sort((a, b) => Number(b.due) - Number(a.due));
  }, [flashcards]);

  const activeCard = orderedFlashcards[cardIndex % Math.max(1, orderedFlashcards.length)];

  const handleSeedStarterCards = async () => {
    const starters = FORMULAS.filter((f) => f.highFreq).slice(0, 12);
    const now = new Date().toISOString();
    await db.flashcards.bulkPut(
      starters.map((f) => ({
        formulaId: f.id,
        moduleId: f.moduleId,
        reviewStage: 0,
        reviewCount: 0,
        nextReviewAt: now,
        addedAt: now,
      }))
    );
    notifyLocalChange();
    setCardIndex(0);
    setRevealed(false);
    showIosToast('已导入 12 条数二必背公式卡', 'sparkle');
  };

  const handleToggleCard = async (formulaId: string, moduleId: ModuleId) => {
    const added = await toggleFlashcard(formulaId, moduleId);
    setPoppedFormulaId(formulaId);
    setTimeout(() => setPoppedFormulaId((cur) => (cur === formulaId ? null : cur)), 380);
    showIosToast(added ? '已加入记忆卡' : '已移出记忆卡', added ? 'bookmark' : 'info');
  };

  const handleRateCard = async (rating: 'again' | 'fuzzy' | 'easy') => {
    if (!activeCard) return;
    const wasDue = activeCard.due;
    await rateFlashcard(activeCard.formula.id, rating);
    setRevealed(false);
    if (rating === 'easy') showIosToast('记住了，已延长复习间隔', 'success');
    else if (rating === 'fuzzy') showIosToast('已标记模糊，明天再测', 'timer');
    else showIosToast('已重置，稍后继续巩固', 'info');
    // Due cards move to the end after rating, so the next due card shifts into the same slot
    if (!wasDue) {
      setCardIndex((prev) => (prev + 1) % Math.max(1, orderedFlashcards.length));
    }
  };

  // PC keyboard shortcuts for Flashcards (Space reveal, 1/2/3 rate, Left/Right browse)
  useEffect(() => {
    if (tab !== 'flashcards' || !activeCard) return;
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA') return;
      if (e.code === 'Space') {
        e.preventDefault();
        triggerHaptic(8);
        setRevealed((v) => !v);
      } else if (e.key === 'ArrowRight' && orderedFlashcards.length > 1) {
        triggerHaptic(6);
        setRevealed(false);
        setCardIndex((prev) => (prev + 1) % orderedFlashcards.length);
      } else if (e.key === 'ArrowLeft' && orderedFlashcards.length > 1) {
        triggerHaptic(6);
        setRevealed(false);
        setCardIndex((prev) => (prev - 1 + orderedFlashcards.length) % orderedFlashcards.length);
      } else if (revealed && e.key === '1') {
        void handleRateCard('again');
      } else if (revealed && e.key === '2') {
        void handleRateCard('fuzzy');
      } else if (revealed && e.key === '3') {
        void handleRateCard('easy');
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [tab, activeCard, revealed, orderedFlashcards.length]);

  const handleSelectModule = (next: ModuleId | 'all') => {
    setVisualModule(next);
    startTransition(() => {
      setModuleFilter(next);
      setSearchParams(
        (prev) => {
          const p = new URLSearchParams(prev);
          if (next === 'all') p.delete('module');
          else p.set('module', next);
          return p;
        },
        { replace: true }
      );
    });
  };

  const [animateSubPanel, setAnimateSubPanel] = useState(false);

  const switchTab = (next: FormulaTab) => {
    setAnimateSubPanel(true);
    setTab(next);
    setSearchParams(
      (prev) => {
        const p = new URLSearchParams(prev);
        p.set('tab', next);
        return p;
      },
      { replace: true }
    );
  };

  return (
    <div className="space-y-5">
      {/* iOS Large Title */}
      <section className="space-y-1 px-0.5">
        <h1 className="text-[28px] sm:text-[32px] font-bold tracking-tight text-[#1c1c1e] dark:text-white leading-tight">
          公式
        </h1>
        {!focusMode && (
          <p className="text-[13px] text-[#8e8e93]">
            极速速查、易混对比与遮挡自测卡片
          </p>
        )}
      </section>

      {/* Native Sliding iOS Segmented Control */}
      <IosSegmentedControl
        className="w-full sm:max-w-md"
        value={tab}
        onChange={switchTab}
        options={[
          { value: 'all', label: `速查 (${FORMULAS.length})` },
          { value: 'compare', label: `易混对比 (${COMPARISON_CARDS.length})` },
          { value: 'flashcards', label: `记忆卡 (${flashcards.length})` },
        ]}
      />

      {/* Module Filter Rail (for all & compare tabs) */}
      {tab !== 'flashcards' && (
        <div className="space-y-3">
          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
            <button
              type="button"
              onClick={(e) => {
                e.currentTarget.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' });
                handleSelectModule('all');
              }}
              className={`ios-btn shrink-0 px-3 py-1.5 rounded-full text-xs font-medium transition ${
                visualModule === 'all'
                  ? 'bg-[#007aff] dark:bg-[#0a84ff] text-white'
                  : 'bg-white dark:bg-[#1c1c1e] text-[#636366] dark:text-[#aeaeb2]'
              }`}
            >
              全部章节
            </button>
            {SYLLABUS_MODULES.map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={(e) => {
                  e.currentTarget.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' });
                  handleSelectModule(m.id);
                }}
                className={`ios-btn shrink-0 px-3 py-1.5 rounded-full text-xs font-medium transition ${
                  visualModule === m.id
                    ? 'bg-[#007aff] dark:bg-[#0a84ff] text-white'
                    : 'bg-white dark:bg-[#1c1c1e] text-[#636366] dark:text-[#aeaeb2]'
                }`}
              >
                {m.shortTitle}
              </button>
            ))}
          </div>

          {tab === 'all' && (
            <div className="flex flex-col sm:flex-row gap-2.5">
              <div className="relative flex-1">
                <Search className="w-4 h-4 text-[#8e8e93] absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="搜索公式，如：泰勒、arctan、伴随矩阵…"
                  className="w-full pl-9 pr-3.5 py-2.5 text-[14px] rounded-xl bg-black/[0.06] dark:bg-white/[0.1] border-0 placeholder:text-[#8e8e93] focus:outline-none focus:ring-2 focus:ring-[#007aff]/35"
                />
              </div>
              <button
                type="button"
                onClick={() => {
                  const next = !onlyHighFreq;
                  setOnlyHighFreq(next);
                  showIosToast(next ? '已筛选数二必背公式' : '已显示全部公式', 'info');
                }}
                className={`ios-btn px-4 py-2 rounded-xl text-xs font-semibold transition shrink-0 ${
                  onlyHighFreq
                    ? 'bg-[#007aff]/14 text-[#007aff] dark:text-[#0a84ff]'
                    : 'bg-white dark:bg-[#1c1c1e] text-[#636366] dark:text-[#aeaeb2]'
                }`}
              >
                仅看必背
              </button>
            </div>
          )}
        </div>
      )}

      {/* TAB 1: Formula List */}
      {tab === 'all' && (
        <div className={`${animateSubPanel ? 'ios-panel-in ' : ''}grid grid-cols-1 md:grid-cols-2 gap-3.5`}>
          {filteredFormulas.map((f) => {
            const saved = flashcardIdSet.has(f.id);
            const op = f.operator ?? '=';
            return (
              <div
                key={f.id}
                className="ios-card p-4 flex flex-col justify-between gap-3"
              >
                <div className="space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="text-[11px] font-semibold text-[#8e8e93]">
                          {MODULE_MAP[f.moduleId].shortTitle} · {f.category}
                        </span>
                        {f.highFreq && (
                          <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded-full bg-[#007aff]/12 text-[#007aff] dark:text-[#0a84ff]">
                            必背
                          </span>
                        )}
                      </div>
                      <h3 className="text-[15px] font-semibold text-[#1c1c1e] dark:text-white">
                        {f.title}
                      </h3>
                    </div>

                    <button
                      type="button"
                      onClick={() => handleToggleCard(f.id, f.moduleId)}
                      className={`ios-btn inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-medium shrink-0 transition ${
                        poppedFormulaId === f.id ? 'ios-pop' : ''
                      } ${
                        saved
                          ? 'bg-[#007aff]/14 text-[#007aff] dark:text-[#0a84ff]'
                          : 'bg-[#f2f2f7] dark:bg-[#2c2c2e] text-[#636366] dark:text-[#aeaeb2]'
                      }`}
                    >
                      {saved ? (
                        <>
                          <BookmarkCheck className="w-3.5 h-3.5" />
                          已收藏
                        </>
                      ) : (
                        <>
                          <Bookmark className="w-3.5 h-3.5" />
                          记忆卡
                        </>
                      )}
                    </button>
                  </div>

                  {/* Formula display box */}
                  <div className="rounded-2xl bg-[#f7f7fa] dark:bg-[#2c2c2e]/70 px-3 py-3 overflow-x-auto text-center">
                    <FormulaBlock latex={`${f.lhs} ${op} ${f.rhs}`} displayMode />
                    {f.condition && (
                      <div className="text-[11px] text-[#8e8e93] mt-1">
                        条件：<FormulaBlock latex={f.condition} />
                      </div>
                    )}
                  </div>
                </div>

                <div className="text-xs leading-relaxed text-[#48484a] dark:text-[#c7c7cc]">
                  <MathText text={f.tip} />
                </div>
              </div>
            );
          })}
          {filteredFormulas.length === 0 && (
            <div className="col-span-full py-12 text-center text-sm text-[#787774]">
              没有找到匹配的公式，换个关键词或切换章节试试。
            </div>
          )}
        </div>
      )}

      {/* TAB 2: Confusable Comparison Cards */}
      {tab === 'compare' && (
        <div className={`${animateSubPanel ? 'ios-panel-in ' : ''}space-y-5`}>
          {filteredComparisons.length === 0 ? (
            <div className="rounded-xl border border-dashed border-[#d8d7d0] dark:border-[#3a3a37] py-10 px-4 text-center space-y-3">
              <div className="text-sm text-[#787774] dark:text-[#9b9a97]">
                当前章节暂无单独易混对比卡片，可查看全站 {COMPARISON_CARDS.length} 组高频易混对比。
              </div>
              <button
                type="button"
                onClick={() => handleSelectModule('all')}
                className="px-3.5 py-1.5 rounded-lg text-xs font-medium bg-[#1f1f1d] dark:bg-white text-white dark:text-[#191919] hover:opacity-90 transition"
              >
                查看全部 {COMPARISON_CARDS.length} 组易混对比
              </button>
            </div>
          ) : (
            filteredComparisons.map((card) => (
              <article
                key={card.id}
                className="ios-card overflow-hidden"
              >
                <div className="px-4 sm:px-5 py-4 border-b border-black/[0.06] dark:border-white/[0.08] flex flex-wrap items-start justify-between gap-2">
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <span className="text-[11px] font-mono px-1.5 py-0.5 rounded bg-[#ecebe7] dark:bg-[#323230] text-[#4a4842] dark:text-[#d4d3ce]">
                      {MODULE_MAP[card.moduleId].code}
                    </span>
                    <span
                      className={`text-[11px] font-semibold px-2 py-0.5 rounded ${
                        card.dangerLevel === 'high'
                          ? 'bg-rose-100 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300'
                          : 'bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300'
                      }`}
                    >
                      {card.dangerLevel === 'high' ? '极易混淆 · 高危陷阱' : '高频易混'}
                    </span>
                  </div>
                  <h2 className="text-base font-bold text-[#1f1f1d] dark:text-white">
                    {card.title}
                  </h2>
                  <p className="text-xs text-[#787774] dark:text-[#9b9a97]">
                    <MathText text={card.subtitle} />
                  </p>
                </div>
              </div>

              <div className="p-4 sm:p-5 space-y-4">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                  {card.items.map((item, i) => (
                    <div
                      key={i}
                      className="rounded-2xl bg-[#f7f7fa] dark:bg-[#2c2c2e]/70 p-3.5 space-y-2.5"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-semibold text-blue-700 dark:text-blue-400">
                          <MathText text={item.name} />
                        </span>
                        <span className="text-[11px] text-[#787774] dark:text-[#9b9a97]">
                          <MathText text={item.condition} />
                        </span>
                      </div>
                      <div className="py-1.5 overflow-x-auto">
                        <FormulaBlock latex={item.formula} displayMode />
                      </div>
                      <div className="text-xs text-[#4a4842] dark:text-[#cfceca] leading-relaxed">
                        <MathText text={item.memoryHook} />
                      </div>
                      {item.example && (
                        <div className="text-xs px-2.5 py-1.5 rounded bg-[#f3f2ee] dark:bg-[#262624] text-[#5c5a54] dark:text-[#c7c6c1]">
                          <MathText text={item.example} />
                        </div>
                      )}
                    </div>
                  ))}
                </div>

                <div className="rounded-lg bg-amber-50/80 dark:bg-amber-950/30 border border-amber-200/80 dark:border-amber-800/50 px-3.5 py-2.5 flex items-start gap-2 text-xs sm:text-sm text-amber-950 dark:text-amber-200">
                  <AlertCircle className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
                  <MathText text={card.pitfallSummary} />
                </div>
              </div>
            </article>
          ))
          )}
        </div>
      )}

      {/* TAB 3: Occlusion Flashcards */}
      {tab === 'flashcards' && (
        <div className={`${animateSubPanel ? 'ios-panel-in ' : ''}space-y-5`}>
          {orderedFlashcards.length === 0 ? (
            <div className="rounded-xl border border-dashed border-[#d8d7d0] dark:border-[#3a3a37] p-8 sm:p-12 text-center space-y-4">
              <div className="w-12 h-12 rounded-2xl bg-blue-50 dark:bg-blue-950/50 text-blue-600 dark:text-blue-400 flex items-center justify-center mx-auto">
                <Sparkles className="w-6 h-6" />
              </div>
              <div className="space-y-1">
                <h3 className="text-base font-semibold text-[#1f1f1d] dark:text-white">
                  记忆卡片库还是空的
                </h3>
                <p className="text-xs sm:text-sm text-[#787774] dark:text-[#9b9a97] max-w-md mx-auto">
                  在「公式速查」中点击任意公式的「加入记忆卡」，或者一键导入数二最高频的 12 条必背公式立刻开始遮挡自测！
                </p>
              </div>
              <div className="flex flex-wrap justify-center gap-2.5">
                <button
                  type="button"
                  onClick={handleSeedStarterCards}
                  className="px-4 py-2 rounded-lg text-sm font-medium bg-blue-600 text-white hover:bg-blue-700 transition"
                >
                  一键导入 12 条数二必背公式
                </button>
                <button
                  type="button"
                  onClick={() => switchTab('all')}
                  className="px-4 py-2 rounded-lg text-sm font-medium border border-[#e5e4df] dark:border-[#343432] hover:bg-[#f7f6f3] dark:hover:bg-[#262624] transition"
                >
                  去公式列表手动挑选
                </button>
              </div>
            </div>
          ) : (
            activeCard && (
              <div className="max-w-2xl mx-auto space-y-4">
                <div className="flex items-center justify-between text-xs text-[#787774] dark:text-[#9b9a97]">
                  <span>
                    卡片 {(cardIndex % orderedFlashcards.length) + 1} / {orderedFlashcards.length}
                  </span>
                  <span>
                    状态：{formatRelativeDue(activeCard.record.nextReviewAt)} · 已测 {activeCard.record.reviewCount} 次
                  </span>
                </div>

                {/* Occlusion Card (supports swipe left/right + tap entire formula box to reveal) */}
                <div
                  key={`${activeCard.formula.id}-${cardIndex}`}
                  onTouchStart={(e) => {
                    const t = e.touches[0];
                    cardSwipeRef.current = { x: t.clientX, y: t.clientY };
                  }}
                  onTouchEnd={(e) => {
                    const start = cardSwipeRef.current;
                    cardSwipeRef.current = null;
                    if (!start || orderedFlashcards.length <= 1) return;
                    const t = e.changedTouches[0];
                    const dx = t.clientX - start.x;
                    const dy = t.clientY - start.y;
                    if (Math.abs(dx) > 65 && Math.abs(dx) > Math.abs(dy) * 1.5) {
                      triggerHaptic(8);
                      setRevealed(false);
                      setCardIndex((prev) =>
                        dx < 0
                          ? (prev + 1) % orderedFlashcards.length
                          : (prev - 1 + orderedFlashcards.length) % orderedFlashcards.length
                      );
                    }
                  }}
                  className={`ios-card ${animateSubPanel ? 'ios-panel-in ' : ''}p-6 sm:p-8 space-y-6`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <span className="text-[11px] font-mono px-2 py-0.5 rounded bg-[#f1f0ec] dark:bg-[#2c2c2a] text-[#5c5a54] dark:text-[#c7c6c1]">
                        {MODULE_MAP[activeCard.formula.moduleId].code} · {activeCard.formula.category}
                      </span>
                      <h2 className="text-lg font-bold text-[#1f1f1d] dark:text-white mt-1.5">
                        {activeCard.formula.title}
                      </h2>
                    </div>
                    {activeCard.formula.condition && (
                      <div className="text-xs px-2.5 py-1 rounded-lg bg-[#f7f6f3] dark:bg-[#2a2a28] text-[#5c5a54] dark:text-[#c7c6c1]">
                        <FormulaBlock latex={activeCard.formula.condition} />
                      </div>
                    )}
                  </div>

                  {/* Interactive LHS = [Hidden RHS] — tap anywhere in card box to reveal/hide */}
                  <div
                    role="button"
                    tabIndex={0}
                    onClick={() => {
                      triggerHaptic(10);
                      setRevealed((v) => !v);
                    }}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        triggerHaptic(10);
                        setRevealed((v) => !v);
                      }
                    }}
                    className="ios-press cursor-pointer rounded-2xl bg-[#f7f7fa] dark:bg-[#2c2c2e]/70 p-5 sm:p-7 flex flex-col sm:flex-row items-center justify-center gap-4 min-h-[132px]"
                  >
                    <div className="text-lg overflow-x-auto max-w-full">
                      <FormulaBlock
                        latex={`${activeCard.formula.lhs} ${activeCard.formula.operator ?? '='}`}
                      />
                    </div>

                    {revealed ? (
                      <div
                        className="ios-reveal relative px-4 py-2.5 rounded-2xl bg-[#34c759]/12 border border-[#34c759]/30 overflow-x-auto max-w-full text-left"
                        title="点击再次遮挡"
                      >
                        <FormulaBlock latex={activeCard.formula.rhs} />
                      </div>
                    ) : (
                      <div className="px-5 py-3.5 rounded-2xl border-2 border-dashed border-[#007aff]/40 bg-[#007aff]/[0.08] text-[#007aff] dark:text-[#0a84ff] text-xs sm:text-sm font-semibold inline-flex items-center gap-2">
                        <Eye className="w-4 h-4" />
                        点击显示公式右半边
                      </div>
                    )}
                  </div>

                  {revealed ? (
                    <div className="space-y-4">
                      <div className="rounded-lg bg-[#f7f6f3] dark:bg-[#262624] px-3.5 py-2.5 text-xs sm:text-sm text-[#4a4842] dark:text-[#cfceca]">
                        <span className="font-semibold">记忆抓手：</span>
                        <MathText text={activeCard.formula.tip} />
                      </div>
                      <div className="grid grid-cols-3 gap-2.5">
                        <button
                          type="button"
                          onClick={() => handleRateCard('again')}
                          className="ios-press py-2.5 rounded-2xl text-xs sm:text-sm font-semibold bg-[#ff3b30]/12 text-[#ff3b30] dark:text-[#ff453a] transition"
                        >
                          忘了
                        </button>
                        <button
                          type="button"
                          onClick={() => handleRateCard('fuzzy')}
                          className="ios-press py-2.5 rounded-2xl text-xs sm:text-sm font-semibold bg-[#ff9500]/14 text-[#b25e00] dark:text-[#ff9f0a] transition"
                        >
                          模糊
                        </button>
                        <button
                          type="button"
                          onClick={() => handleRateCard('easy')}
                          className="ios-press py-2.5 rounded-2xl text-xs sm:text-sm font-semibold bg-[#34c759] text-white transition"
                        >
                          记住了
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="flex items-center justify-between text-xs text-[#8e8e93]">
                      <span>轻点卡片或按空格揭晓 · 手机支持左右滑动切卡</span>
                      <button
                        type="button"
                        onClick={() => {
                          setRevealed(false);
                          setCardIndex((prev) => (prev + 1) % orderedFlashcards.length);
                        }}
                        className="inline-flex items-center gap-1 hover:text-[#1f1f1d] dark:hover:text-white"
                      >
                        <RotateCcw className="w-3.5 h-3.5" />
                        换下一张
                      </button>
                    </div>
                  )}
                </div>

                {/* Quick toggle list of cards */}
                <div className="flex items-center justify-between pt-2">
                  <button
                    type="button"
                    onClick={() => setRevealed((v) => !v)}
                    className="inline-flex items-center gap-1.5 text-xs text-[#787774] hover:text-[#1f1f1d] dark:hover:text-white"
                  >
                    {revealed ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                    {revealed ? '重新遮挡' : '直接揭晓'}
                  </button>
                  <button
                    type="button"
                    onClick={() => handleToggleCard(activeCard.formula.id, activeCard.formula.moduleId)}
                    className="ios-btn text-xs text-[#ff3b30] dark:text-[#ff453a] hover:underline"
                  >
                    从卡片库移除本题
                  </button>
                </div>
              </div>
            )
          )}
        </div>
      )}
    </div>
  );
};
