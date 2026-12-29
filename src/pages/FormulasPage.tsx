import React, { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import {
  AlertCircle,
  Bookmark,
  BookmarkCheck,
  Eye,
  EyeOff,
  GitCompareArrows,
  Layers,
  RotateCcw,
  Search,
  Sparkles,
} from 'lucide-react';
import { db, notifyLocalChange, rateFlashcard, toggleFlashcard } from '../db/database';
import { COMPARISON_CARDS, FORMULAS } from '../data/formulas';
import { MODULE_MAP, SYLLABUS_MODULES } from '../data/syllabus';
import { FormulaBlock, MathText } from '../components/MathText';
import { formatRelativeDue, isDueForReview } from '../utils/ebbinghaus';
import type { ModuleId } from '../types';

type FormulaTab = 'all' | 'compare' | 'flashcards';

export const FormulasPage: React.FC = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const initialTab = (searchParams.get('tab') as FormulaTab) || 'all';
  const initialModule = (searchParams.get('module') as ModuleId | 'all') || 'all';

  const [tab, setTab] = useState<FormulaTab>(initialTab);
  const [moduleFilter, setModuleFilter] = useState<ModuleId | 'all'>(initialModule);
  const [search, setSearch] = useState('');
  const [onlyHighFreq, setOnlyHighFreq] = useState(false);

  // Occlusion Flashcard state
  const [cardIndex, setCardIndex] = useState(0);
  const [revealed, setRevealed] = useState(false);

  useEffect(() => {
    const t = searchParams.get('tab') as FormulaTab | null;
    if (t && ['all', 'compare', 'flashcards'].includes(t)) setTab(t);
    const m = searchParams.get('module') as ModuleId | null;
    if (m && MODULE_MAP[m]) {
      setModuleFilter(m);
    } else if (!m) {
      setModuleFilter('all');
    }
  }, [searchParams]);

  const flashcards = useLiveQuery(() => db.flashcards.toArray(), [], []);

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
  };

  const handleRateCard = async (rating: 'again' | 'fuzzy' | 'easy') => {
    if (!activeCard) return;
    const wasDue = activeCard.due;
    await rateFlashcard(activeCard.formula.id, rating);
    setRevealed(false);
    // Due cards move to the end after rating, so the next due card shifts into the same slot
    if (!wasDue) {
      setCardIndex((prev) => (prev + 1) % Math.max(1, orderedFlashcards.length));
    }
  };

  const handleSelectModule = (next: ModuleId | 'all') => {
    setModuleFilter(next);
    setSearchParams((prev) => {
      const p = new URLSearchParams(prev);
      if (next === 'all') p.delete('module');
      else p.set('module', next);
      return p;
    });
  };

  const switchTab = (next: FormulaTab) => {
    setTab(next);
    setSearchParams((prev) => {
      const p = new URLSearchParams(prev);
      p.set('tab', next);
      return p;
    });
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <section className="space-y-2">
        <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-[#1f1f1d] dark:text-white">
          公式定理速查与易混对比
        </h1>
        <p className="text-sm text-[#787774] dark:text-[#9b9a97]">
          纯本地 KaTeX 极速渲染，支持按章筛选、易混公式并排对比，以及点击遮挡右半边的自测卡片。
        </p>
      </section>

      {/* Main Tabs */}
      <div className="flex flex-wrap gap-2 border-b border-[#ecebe7] dark:border-[#2e2e2c] pb-3">
        {[
          { id: 'all' as const, label: `公式速查 (${FORMULAS.length})`, icon: Search },
          { id: 'compare' as const, label: `易混对比卡片 (${COMPARISON_CARDS.length})`, icon: GitCompareArrows },
          { id: 'flashcards' as const, label: `遮挡记忆卡片 (${flashcards.length})`, icon: Layers },
        ].map((item) => {
          const Icon = item.icon;
          const active = tab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => switchTab(item.id)}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs sm:text-sm font-medium transition ${
                active
                  ? 'bg-[#1f1f1d] dark:bg-white text-white dark:text-[#191919]'
                  : 'bg-[#f7f6f3] dark:bg-[#252523] text-[#5c5a54] dark:text-[#c7c6c1] hover:bg-[#efeee9] dark:hover:bg-[#2f2f2d]'
              }`}
            >
              <Icon className="w-4 h-4" />
              {item.label}
            </button>
          );
        })}
      </div>

      {/* Module Filter Bar (for all & compare tabs) */}
      {tab !== 'flashcards' && (
        <div className="space-y-3">
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => handleSelectModule('all')}
              className={`px-2.5 py-1 rounded-md text-xs font-medium transition ${
                moduleFilter === 'all'
                  ? 'bg-blue-600 text-white'
                  : 'bg-[#f1f0ec] dark:bg-[#282826] text-[#5c5a54] dark:text-[#b4b3ae] hover:bg-[#e7e6e0] dark:hover:bg-[#323230]'
              }`}
            >
              全部章节
            </button>
            {SYLLABUS_MODULES.map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={() => handleSelectModule(m.id)}
                className={`px-2.5 py-1 rounded-md text-xs font-medium transition ${
                  moduleFilter === m.id
                    ? 'bg-blue-600 text-white'
                    : 'bg-[#f1f0ec] dark:bg-[#282826] text-[#5c5a54] dark:text-[#b4b3ae] hover:bg-[#e7e6e0] dark:hover:bg-[#323230]'
                }`}
              >
                {m.code} · {m.shortTitle}
              </button>
            ))}
          </div>

          {tab === 'all' && (
            <div className="flex flex-col sm:flex-row gap-2.5">
              <div className="relative flex-1">
                <Search className="w-4 h-4 text-[#9b9a97] absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="搜索公式名、关键词或 LaTeX，如：泰勒、arctan、分部积分、变限..."
                  className="w-full pl-9 pr-3 py-2 text-sm rounded-lg border border-[#e5e4df] dark:border-[#343432] bg-white dark:bg-[#202020] focus:outline-none focus:ring-2 focus:ring-blue-500/30"
                />
              </div>
              <button
                type="button"
                onClick={() => setOnlyHighFreq((v) => !v)}
                className={`px-3.5 py-2 rounded-lg text-xs font-medium border transition shrink-0 ${
                  onlyHighFreq
                    ? 'border-blue-500 bg-blue-50 text-blue-700 dark:bg-blue-950/50 dark:text-blue-300'
                    : 'border-[#e5e4df] dark:border-[#343432] bg-white dark:bg-[#202020] text-[#5c5a54] dark:text-[#b4b3ae]'
                }`}
              >
                仅看数二高频必背
              </button>
            </div>
          )}
        </div>
      )}

      {/* TAB 1: Formula List */}
      {tab === 'all' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {filteredFormulas.map((f) => {
            const saved = flashcardIdSet.has(f.id);
            const op = f.operator ?? '=';
            return (
              <div
                key={f.id}
                className="rounded-xl border border-[#eae9e5] dark:border-[#2e2e2c] bg-white dark:bg-[#202020] p-4 flex flex-col justify-between gap-3 hover:border-[#d5d4ce] dark:hover:border-[#42423e] transition"
              >
                <div className="space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="text-[11px] font-mono px-1.5 py-0.5 rounded bg-[#f1f0ec] dark:bg-[#2c2c2a] text-[#5c5a54] dark:text-[#c7c6c1]">
                          {MODULE_MAP[f.moduleId].code}
                        </span>
                        <span className="text-[11px] text-[#787774] dark:text-[#9b9a97]">
                          {f.category}
                        </span>
                        {f.highFreq && (
                          <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-blue-50 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300">
                            必背
                          </span>
                        )}
                      </div>
                      <h3 className="text-sm font-semibold text-[#1f1f1d] dark:text-white">
                        {f.title}
                      </h3>
                    </div>

                    <button
                      type="button"
                      onClick={() => toggleFlashcard(f.id, f.moduleId)}
                      className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-medium shrink-0 transition ${
                        saved
                          ? 'bg-blue-50 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300'
                          : 'bg-[#f7f6f3] dark:bg-[#2a2a28] text-[#5c5a54] dark:text-[#b4b3ae] hover:bg-[#ecebe7] dark:hover:bg-[#353532]'
                      }`}
                    >
                      {saved ? (
                        <>
                          <BookmarkCheck className="w-3.5 h-3.5" />
                          已在卡片
                        </>
                      ) : (
                        <>
                          <Bookmark className="w-3.5 h-3.5" />
                          加入记忆卡
                        </>
                      )}
                    </button>
                  </div>

                  {/* Formula display box */}
                  <div className="rounded-lg bg-[#fbfaf8] dark:bg-[#191919] border border-[#f0efe9] dark:border-[#2a2a28] px-3 py-3 overflow-x-auto text-center">
                    <FormulaBlock latex={`${f.lhs} ${op} ${f.rhs}`} displayMode />
                    {f.condition && (
                      <div className="text-[11px] text-[#787774] dark:text-[#9b9a97] mt-1">
                        条件：<FormulaBlock latex={f.condition} />
                      </div>
                    )}
                  </div>
                </div>

                <div className="text-xs leading-relaxed text-[#5c5a54] dark:text-[#b8b7b2] bg-[#f7f6f3]/80 dark:bg-[#262624] rounded-lg px-3 py-2">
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
        <div className="space-y-5">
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
              className="rounded-xl border border-[#eae9e5] dark:border-[#2e2e2c] bg-white dark:bg-[#202020] overflow-hidden"
            >
              <div className="px-4 sm:px-5 py-4 border-b border-[#f0efe9] dark:border-[#2c2c2a] flex flex-wrap items-start justify-between gap-2 bg-[#fbfaf8] dark:bg-[#232321]">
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
                      className="rounded-xl border border-[#ecebe7] dark:border-[#30302e] bg-[#fdfcfa] dark:bg-[#1a1a18] p-3.5 space-y-2.5"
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
        <div className="space-y-5">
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

                {/* Occlusion Card */}
                <div className="rounded-2xl border border-[#e6e5e0] dark:border-[#323230] bg-white dark:bg-[#202020] p-6 sm:p-8 shadow-xs space-y-6">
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

                  {/* Interactive LHS = [Hidden RHS] */}
                  <div className="rounded-xl bg-[#fbfaf8] dark:bg-[#191919] border border-[#ecebe7] dark:border-[#2e2e2c] p-5 sm:p-7 flex flex-col sm:flex-row items-center justify-center gap-4 min-h-[132px]">
                    <div className="text-lg overflow-x-auto max-w-full">
                      <FormulaBlock
                        latex={`${activeCard.formula.lhs} ${activeCard.formula.operator ?? '='}`}
                      />
                    </div>

                    {revealed ? (
                      <button
                        type="button"
                        onClick={() => setRevealed(false)}
                        className="group relative px-4 py-2.5 rounded-xl bg-emerald-50/70 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800/60 overflow-x-auto max-w-full text-left transition"
                        title="点击再次遮挡"
                      >
                        <FormulaBlock latex={activeCard.formula.rhs} />
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setRevealed(true)}
                        className="px-5 py-3.5 rounded-xl border-2 border-dashed border-blue-300 dark:border-blue-700/70 bg-blue-50/50 dark:bg-blue-950/25 hover:bg-blue-50 dark:hover:bg-blue-950/40 text-blue-700 dark:text-blue-300 text-xs sm:text-sm font-medium inline-flex items-center gap-2 transition cursor-pointer"
                      >
                        <Eye className="w-4 h-4" />
                        点击显示公式右半边
                      </button>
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
                          className="py-2.5 rounded-xl text-xs sm:text-sm font-medium bg-rose-50 text-rose-700 dark:bg-rose-950/50 dark:text-rose-300 border border-rose-200 dark:border-rose-800/60 hover:bg-rose-100 dark:hover:bg-rose-950 transition"
                        >
                          忘了（重背）
                        </button>
                        <button
                          type="button"
                          onClick={() => handleRateCard('fuzzy')}
                          className="py-2.5 rounded-xl text-xs sm:text-sm font-medium bg-amber-50 text-amber-800 dark:bg-amber-950/50 dark:text-amber-300 border border-amber-200 dark:border-amber-800/60 hover:bg-amber-100 dark:hover:bg-amber-950 transition"
                        >
                          模糊（明天再测）
                        </button>
                        <button
                          type="button"
                          onClick={() => handleRateCard('easy')}
                          className="py-2.5 rounded-xl text-xs sm:text-sm font-medium bg-emerald-600 text-white hover:bg-emerald-700 transition"
                        >
                          记住了（延长间隔）
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="flex items-center justify-between text-xs text-[#787774]">
                      <span>先在脑中或草稿纸上默写右半边，再点击核对</span>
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
                    onClick={() => toggleFlashcard(activeCard.formula.id, activeCard.formula.moduleId)}
                    className="text-xs text-rose-600 dark:text-rose-400 hover:underline"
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
