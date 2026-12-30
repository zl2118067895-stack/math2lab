import React, { useEffect, useMemo, useRef, useState, useTransition } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useCachedLiveQuery } from '../db/useCachedLiveQuery';
import {
  BookOpenCheck,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  HelpCircle,
  Lightbulb,
  PenLine,
  RotateCcw,
  Sparkles,
  Tag,
  XCircle,
} from 'lucide-react';
import {
  db,
  recordQuestionAttempt,
  reviewMistake,
  updateMistakeMeta,
} from '../db/database';
import { SEED_QUESTIONS } from '../data/seedQuestions';
import { MODULE_MAP, SYLLABUS_MODULES } from '../data/syllabus';
import { MathText } from '../components/MathText';
import { IosSegmentedControl } from '../components/IosSegmentedControl';
import { showIosToast, triggerHaptic } from '../components/IosToast';
import { useUiMode } from '../contexts/UiModeContext';
import { AiAskModal } from '../components/AiAskModal';
import { ScratchpadDrawer } from '../components/ScratchpadDrawer';
import { WarmupPracticePanel } from '../components/WarmupPracticePanel';
import {
  EBBINGHAUS_INTERVALS,
  formatRelativeDue,
  getStageLabel,
  isDueForReview,
} from '../utils/ebbinghaus';
import type { Difficulty, MistakeTag, ModuleId, Question } from '../types';

type PracticeTab = 'warmup' | 'practice' | 'review' | 'mistakes';

const DIFFICULTY_META: Record<Difficulty, { label: string; style: string }> = {
  foundation: {
    label: '基础急救',
    style: 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300',
  },
  standard: {
    label: '巩固提高',
    style: 'bg-blue-50 text-blue-700 dark:bg-blue-950/50 dark:text-blue-300',
  },
  exam: {
    label: '真题同源',
    style: 'bg-purple-50 text-purple-700 dark:bg-purple-950/50 dark:text-purple-300',
  },
};

const MISTAKE_TAGS: MistakeTag[] = ['公式记错', '计算粗心', '完全没思路'];

export const PracticePage: React.FC = () => {
  const { focusMode } = useUiMode();
  const [searchParams, setSearchParams] = useSearchParams();
  const initialTab = (searchParams.get('tab') as PracticeTab) || 'practice';
  const initialModule = (searchParams.get('module') as ModuleId | 'all') || 'all';

  const [tab, setTab] = useState<PracticeTab>(initialTab);
  const [moduleFilter, setModuleFilter] = useState<ModuleId | 'all'>(initialModule);
  const [visualModule, setVisualModule] = useState<ModuleId | 'all'>(initialModule);
  const [, startTransition] = useTransition();
  const [mistakeModuleFilter, setMistakeModuleFilter] = useState<ModuleId | 'all'>('all');
  const [diffFilter, setDiffFilter] = useState<Difficulty | 'all'>('all');
  const [tagFilter, setTagFilter] = useState<MistakeTag | 'all'>('all');
  const [showResolved, setShowResolved] = useState(false);

  // Active Practice Question State
  const [currentIdx, setCurrentIdx] = useState(0);
  const [selectedOption, setSelectedOption] = useState<string | null>(null);
  const [submittedResult, setSubmittedResult] = useState<'correct' | 'wrong' | null>(null);
  const [hint1Open, setHint1Open] = useState(false);
  const [hint2Open, setHint2Open] = useState(false);
  const [solutionOpen, setSolutionOpen] = useState(false);
  const [selectedWrongTags, setSelectedWrongTags] = useState<MistakeTag[]>([]);

  // Active Review Queue State
  const [reviewIdx, setReviewIdx] = useState(0);
  const [reviewShowHints, setReviewShowHints] = useState(false);
  const [reviewShowSol, setReviewShowSol] = useState(false);

  // AI Ask Modal State
  const [aiModal, setAiModal] = useState<{
    open: boolean;
    question: Question | null;
    stepLabel: string;
    stepContent: string;
  }>({ open: false, question: null, stepLabel: '', stepContent: '' });

  // Mistake note editing map
  const [noteDrafts, setNoteDrafts] = useState<Record<string, string>>({});
  const [scratchpadOpen, setScratchpadOpen] = useState(false);
  const questionCardRef = useRef<HTMLDivElement | null>(null);
  const swipeStartRef = useRef<{ x: number; y: number; ignored: boolean } | null>(null);

  useEffect(() => {
    const t = searchParams.get('tab') as PracticeTab | null;
    if (t && ['warmup', 'practice', 'review', 'mistakes'].includes(t)) setTab(t);
    const m = searchParams.get('module') as ModuleId | null;
    if (m && MODULE_MAP[m]) {
      setVisualModule(m);
      if (m !== moduleFilter) {
        setModuleFilter(m);
        setCurrentIdx(0);
        resetQuestionUi();
      }
    } else if (!m) {
      setVisualModule('all');
      if (moduleFilter !== 'all') {
        setModuleFilter('all');
        setCurrentIdx(0);
        resetQuestionUi();
      }
    }
  }, [searchParams]);

  const customQuestions = useCachedLiveQuery('customQuestions', () => db.customQuestions.toArray(), [], []);
  const mistakes = useCachedLiveQuery('mistakes', () => db.mistakes.toArray(), [], []);
  const attempts = useCachedLiveQuery('attempts', () => db.attempts.toArray(), [], []);

  const allQuestions = useMemo<Question[]>(
    () => [...SEED_QUESTIONS, ...customQuestions],
    [customQuestions]
  );

  const questionById = useMemo(() => {
    const map = new Map<string, Question>();
    for (const q of allQuestions) map.set(q.id, q);
    return map;
  }, [allQuestions]);

  const solvedIdSet = useMemo(() => {
    const s = new Set<string>();
    for (const a of attempts) {
      if (a.isCorrect) s.add(a.questionId);
    }
    return s;
  }, [attempts]);

  const filteredQuestions = useMemo(() => {
    return allQuestions.filter((q) => {
      if (moduleFilter !== 'all' && q.moduleId !== moduleFilter) return false;
      if (diffFilter !== 'all' && q.difficulty !== diffFilter) return false;
      return true;
    });
  }, [allQuestions, moduleFilter, diffFilter]);

  const activeQuestion =
    filteredQuestions.length > 0
      ? filteredQuestions[currentIdx % filteredQuestions.length]
      : null;

  const initialQuestionIdRef = useRef<string | null>(activeQuestion?.id ?? null);
  const hasSwitchedQuestionRef = useRef(false);
  if (activeQuestion && initialQuestionIdRef.current && activeQuestion.id !== initialQuestionIdRef.current) {
    hasSwitchedQuestionRef.current = true;
  }

  const dueMistakes = useMemo(() => {
    return mistakes
      .filter((m) => !m.resolved && isDueForReview(m.nextReviewAt) && questionById.has(m.questionId))
      .sort((a, b) => new Date(a.nextReviewAt).getTime() - new Date(b.nextReviewAt).getTime());
  }, [mistakes, questionById]);

  const filteredMistakes = useMemo(() => {
    return mistakes
      .filter((m) => {
        if (!questionById.has(m.questionId)) return false;
        if (!showResolved && m.resolved) return false;
        if (mistakeModuleFilter !== 'all' && m.moduleId !== mistakeModuleFilter) return false;
        if (tagFilter !== 'all' && !m.tags.includes(tagFilter)) return false;
        return true;
      })
      .sort((a, b) => new Date(a.nextReviewAt).getTime() - new Date(b.nextReviewAt).getTime());
  }, [mistakes, questionById, showResolved, mistakeModuleFilter, tagFilter]);

  const resetQuestionUi = () => {
    setSelectedOption(null);
    setSubmittedResult(null);
    setHint1Open(false);
    setHint2Open(false);
    setSolutionOpen(false);
    setSelectedWrongTags([]);
  };

  const goQuestion = (idx: number, smoothScroll = false) => {
    setCurrentIdx(idx);
    resetQuestionUi();
    if (smoothScroll && questionCardRef.current) {
      questionCardRef.current.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  // PC keyboard shortcuts (Left/Right switch question, Enter submit)
  useEffect(() => {
    if (tab !== 'practice' || !activeQuestion || aiModal.open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if (e.key === 'ArrowRight' && filteredQuestions.length > 1) {
        triggerHaptic(6);
        goQuestion((currentIdx + 1) % filteredQuestions.length);
      } else if (e.key === 'ArrowLeft' && filteredQuestions.length > 1) {
        triggerHaptic(6);
        goQuestion((currentIdx - 1 + filteredQuestions.length) % filteredQuestions.length);
      } else if (e.key === 'Enter' && selectedOption && submittedResult === null && activeQuestion.type === 'choice') {
        void handleSubmitChoice();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [tab, activeQuestion, filteredQuestions.length, currentIdx, selectedOption, submittedResult, aiModal.open]);

  const handleCardTouchStart = (e: React.TouchEvent<HTMLDivElement>) => {
    const t = e.touches[0];
    const target = e.target as HTMLElement | null;
    const inScrollableMath = Boolean(target?.closest('.katex-display, input, textarea'));
    swipeStartRef.current = { x: t.clientX, y: t.clientY, ignored: inScrollableMath };
  };

  const handleCardTouchEnd = (e: React.TouchEvent<HTMLDivElement>) => {
    const start = swipeStartRef.current;
    swipeStartRef.current = null;
    if (!start || start.ignored || filteredQuestions.length <= 1) return;
    const t = e.changedTouches[0];
    const dx = t.clientX - start.x;
    const dy = t.clientY - start.y;
    if (Math.abs(dx) > 68 && Math.abs(dx) > Math.abs(dy) * 1.5) {
      triggerHaptic(8);
      if (dx < 0) goQuestion((currentIdx + 1) % filteredQuestions.length, true);
      else goQuestion((currentIdx - 1 + filteredQuestions.length) % filteredQuestions.length, true);
    }
  };

  const handleSubmitChoice = async () => {
    if (!activeQuestion || !selectedOption) return;
    const isCorrect = selectedOption === activeQuestion.answer;
    setSubmittedResult(isCorrect ? 'correct' : 'wrong');
    if (!isCorrect) setSolutionOpen(true);
    showIosToast(
      isCorrect ? '回答正确！已计入今日进度' : '已加入错题本，1 天后提醒复习',
      isCorrect ? 'success' : 'error'
    );
    await recordQuestionAttempt({
      questionId: activeQuestion.id,
      moduleId: activeQuestion.moduleId,
      topicId: activeQuestion.topicId,
      isCorrect,
    });
  };

  const handleSelfEvalSolve = async (isCorrect: boolean) => {
    if (!activeQuestion) return;
    setSubmittedResult(isCorrect ? 'correct' : 'wrong');
    setSolutionOpen(true);
    showIosToast(
      isCorrect ? '太棒了！已记录掌握本题' : '已收入错题本，1 天后复习',
      isCorrect ? 'success' : 'error'
    );
    await recordQuestionAttempt({
      questionId: activeQuestion.id,
      moduleId: activeQuestion.moduleId,
      topicId: activeQuestion.topicId,
      isCorrect,
    });
  };

  const handleToggleQuickWrongTag = async (tag: MistakeTag) => {
    if (!activeQuestion) return;
    const adding = !selectedWrongTags.includes(tag);
    const next = adding
      ? [...selectedWrongTags, tag]
      : selectedWrongTags.filter((t) => t !== tag);
    setSelectedWrongTags(next);
    await updateMistakeMeta(activeQuestion.id, { tags: next });
    showIosToast(adding ? `已标记错因：${tag}` : `已取消标签：${tag}`, 'info');
  };

  const handleSelectModule = (next: ModuleId | 'all') => {
    setVisualModule(next);
    startTransition(() => {
      setModuleFilter(next);
      goQuestion(0);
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

  const switchTab = (next: PracticeTab) => {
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

  const openAiStep = (q: Question, stepLabel: string, stepContent: string) => {
    setAiModal({ open: true, question: q, stepLabel, stepContent });
  };

  const activeReviewMistake =
    dueMistakes.length > 0 ? dueMistakes[reviewIdx % dueMistakes.length] : null;
  const activeReviewQuestion = activeReviewMistake
    ? questionById.get(activeReviewMistake.questionId) ?? null
    : null;

  return (
    <div className="space-y-6">
      {/* iOS Large Title Header */}
      <section className="flex items-end justify-between gap-3 px-0.5">
        <div className="space-y-1">
          <h1 className="text-[28px] sm:text-[32px] font-bold tracking-tight text-[#1c1c1e] dark:text-white leading-tight">
            刷题
          </h1>
          {!focusMode && (
            <p className="text-[13px] text-[#8e8e93]">
              分步提示 · 错题艾宾浩斯自动排期
            </p>
          )}
        </div>
        <button
          type="button"
          onClick={() => setScratchpadOpen((v) => !v)}
          className={`ios-press inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-full text-xs sm:text-[13px] font-semibold transition shrink-0 ${
            scratchpadOpen
              ? 'bg-[#007aff] dark:bg-[#0a84ff] text-white'
              : 'bg-white dark:bg-[#1c1c1e] text-[#007aff] dark:text-[#0a84ff] shadow-xs'
          }`}
        >
          <PenLine className="w-3.5 h-3.5" />
          {scratchpadOpen ? '收起草稿' : '草稿纸'}
        </button>
      </section>

      {/* Native Sliding iOS Segmented Control */}
      <IosSegmentedControl
        className="w-full"
        value={tab}
        onChange={switchTab}
        options={[
          { value: 'warmup', label: '基础热身' },
          { value: 'practice', label: '刷题' },
          { value: 'review', label: '待复习', badge: dueMistakes.length, badgeDanger: true },
          { value: 'mistakes', label: '错题本', badge: mistakes.filter((m) => !m.resolved).length },
        ]}
      />

      {/* ================= TAB 0: K-12 FOUNDATION WARMUP ================= */}
      {tab === 'warmup' && (
        <WarmupPracticePanel onOpenScratchpad={() => setScratchpadOpen((v) => !v)} />
      )}

      {/* ================= TAB 1: STEP-BY-STEP PRACTICE ================= */}
      {tab === 'practice' && (
        <div className="space-y-5">
          {/* Filters */}
          <div className="space-y-2.5">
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

            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap gap-1.5">
                {(['all', 'foundation', 'standard', 'exam'] as const).map((d) => (
                  <button
                    key={d}
                    type="button"
                    onClick={() => {
                      setDiffFilter(d);
                      goQuestion(0);
                    }}
                    className={`px-2.5 py-1 rounded-md text-[11px] font-medium border transition ${
                      diffFilter === d
                        ? 'border-[#1f1f1d] dark:border-white bg-[#1f1f1d] dark:bg-white text-white dark:text-[#191919]'
                        : 'border-[#e5e4df] dark:border-[#343432] text-[#787774] dark:text-[#9b9a97]'
                    }`}
                  >
                    {d === 'all' ? '全部难度' : DIFFICULTY_META[d].label}
                  </button>
                ))}
              </div>
              <span className="text-xs text-[#787774] dark:text-[#9b9a97]">
                当前筛选 {filteredQuestions.length} 题
              </span>
            </div>
          </div>

          {!activeQuestion ? (
            <div className="py-12 text-center text-sm text-[#787774]">
              当前筛选条件下暂无题目，请切换章节或难度。
            </div>
          ) : (
            <div className="space-y-4">
              {/* Question Navigator Strip */}
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 overflow-x-auto py-0.5 max-w-full">
                  {filteredQuestions.map((q, idx) => {
                    const isCur = idx === currentIdx % filteredQuestions.length;
                    const solved = solvedIdSet.has(q.id);
                    return (
                      <button
                        key={q.id}
                        type="button"
                        onClick={() => goQuestion(idx)}
                        className={`w-7 h-7 rounded-lg text-xs font-medium shrink-0 transition border ${
                          isCur
                            ? 'bg-blue-600 text-white border-blue-600'
                            : solved
                              ? 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-800/60'
                              : 'bg-white dark:bg-[#202020] text-[#5c5a54] dark:text-[#b4b3ae] border-[#e5e4df] dark:border-[#323230]'
                        }`}
                      >
                        {idx + 1}
                      </button>
                    );
                  })}
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    onClick={() =>
                      goQuestion((currentIdx - 1 + filteredQuestions.length) % filteredQuestions.length)
                    }
                    className="p-1.5 rounded-lg border border-[#e5e4df] dark:border-[#323230] hover:bg-[#f7f6f3] dark:hover:bg-[#282826]"
                    aria-label="上一题"
                  >
                    <ChevronLeft className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => goQuestion((currentIdx + 1) % filteredQuestions.length)}
                    className="p-1.5 rounded-lg border border-[#e5e4df] dark:border-[#323230] hover:bg-[#f7f6f3] dark:hover:bg-[#282826]"
                    aria-label="下一题"
                  >
                    <ChevronRight className="w-4 h-4" />
                  </button>
                </div>
              </div>

              {/* Question Card (supports horizontal swipe on touch devices) */}
              <div
                ref={questionCardRef}
                key={activeQuestion.id}
                onTouchStart={handleCardTouchStart}
                onTouchEnd={handleCardTouchEnd}
                className={`ios-card ${hasSwitchedQuestionRef.current ? 'ios-panel-in ' : ''}p-5 sm:p-6 space-y-5 scroll-mt-16`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="text-xs font-mono px-2 py-0.5 rounded bg-[#f1f0ec] dark:bg-[#2c2c2a] text-[#4a4842] dark:text-[#d4d3ce]">
                      {MODULE_MAP[activeQuestion.moduleId].code}
                    </span>
                    <span className={`text-[11px] font-medium px-2 py-0.5 rounded ${DIFFICULTY_META[activeQuestion.difficulty].style}`}>
                      {DIFFICULTY_META[activeQuestion.difficulty].label}
                    </span>
                    <span className="text-[11px] px-2 py-0.5 rounded bg-[#f7f6f3] dark:bg-[#2a2a28] text-[#787774] dark:text-[#9b9a97]">
                      {activeQuestion.type === 'choice' ? '选择题' : '计算 / 解答自测'}
                    </span>
                    {activeQuestion.isCustom && (
                      <span className="text-[11px] px-2 py-0.5 rounded bg-indigo-50 text-indigo-700 dark:bg-indigo-950/50 dark:text-indigo-300">
                        用户导入
                      </span>
                    )}
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="text-xs text-[#9b9a97]">{activeQuestion.source}</span>
                    <button
                      type="button"
                      onClick={() => setScratchpadOpen((v) => !v)}
                      className={`inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-medium border transition ${
                        scratchpadOpen
                          ? 'bg-blue-600 text-white border-blue-600'
                          : 'bg-[#f7f6f3] dark:bg-[#2a2a28] text-[#4a4842] dark:text-[#d4d3ce] border-[#e5e4df] dark:border-[#343432] hover:border-blue-400'
                      }`}
                    >
                      <PenLine className="w-3 h-3" />
                      {scratchpadOpen ? '收起草稿' : '草稿纸'}
                    </button>
                  </div>
                </div>

                <div className="space-y-3">
                  <h2 className="text-base sm:text-lg font-bold text-[#1f1f1d] dark:text-white">
                    {activeQuestion.title}
                  </h2>
                  <div className="text-[15px] leading-relaxed text-[#1c1c1e] dark:text-[#f5f5f7] bg-[#f7f7fa] dark:bg-[#2c2c2e]/70 rounded-2xl p-4">
                    <MathText text={activeQuestion.stem} />
                  </div>
                </div>

                {/* Choice Options OR Solve Self-Check */}
                {activeQuestion.type === 'choice' && activeQuestion.options ? (
                  <div className="space-y-2.5">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      {activeQuestion.options.map((opt) => {
                        const isSelected = selectedOption === opt.label;
                        const isRightOpt = submittedResult && opt.label === activeQuestion.answer;
                        const isWrongSelected =
                          submittedResult === 'wrong' && isSelected && opt.label !== activeQuestion.answer;

                        return (
                          <button
                            key={opt.label}
                            type="button"
                            disabled={submittedResult !== null}
                            onClick={() => {
                              triggerHaptic(6);
                              setSelectedOption(opt.label);
                            }}
                            className={`ios-btn text-left px-4 py-3.5 rounded-2xl border transition flex items-start gap-3 ${
                              isRightOpt
                                ? 'ios-pop border-[#34c759] bg-[#34c759]/10'
                                : isWrongSelected
                                  ? 'ios-shake border-[#ff3b30] bg-[#ff3b30]/10'
                                  : isSelected
                                    ? 'border-[#007aff] dark:border-[#0a84ff] bg-[#007aff]/[0.08]'
                                    : 'border-black/[0.06] dark:border-white/[0.09] bg-[#f9f9fb] dark:bg-[#2c2c2e]/60 hover:bg-black/[0.03] dark:hover:bg-white/[0.08]'
                            }`}
                          >
                            <span
                              className={`w-6 h-6 rounded-md text-xs font-bold flex items-center justify-center shrink-0 mt-0.5 ${
                                isRightOpt
                                  ? 'bg-emerald-600 text-white'
                                  : isWrongSelected
                                    ? 'bg-rose-600 text-white'
                                    : isSelected
                                      ? 'bg-blue-600 text-white'
                                      : 'bg-[#f1f0ec] dark:bg-[#30302e] text-[#5c5a54] dark:text-[#c7c6c1]'
                              }`}
                            >
                              {opt.label}
                            </span>
                            <span className="text-sm leading-relaxed">
                              <MathText text={opt.text} />
                            </span>
                          </button>
                        );
                      })}
                    </div>

                    {submittedResult === null && (
                      <button
                        type="button"
                        disabled={!selectedOption}
                        onClick={handleSubmitChoice}
                        className="ios-press px-6 py-2.5 rounded-full text-sm font-semibold bg-[#007aff] dark:bg-[#0a84ff] text-white disabled:opacity-35 transition"
                      >
                        提交答案
                      </button>
                    )}
                  </div>
                ) : (
                  <div className="space-y-3">
                    <div className="text-xs text-[#787774] dark:text-[#9b9a97]">
                      建议先在草稿纸上独立演草；卡壳时可依次点击下方的折叠提示，完成后对照解析自评：
                    </div>
                    {submittedResult === null && (
                      <div className="flex flex-wrap gap-2.5">
                        <button
                          type="button"
                          onClick={() => handleSelfEvalSolve(true)}
                          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs sm:text-sm font-medium bg-emerald-600 text-white hover:bg-emerald-700 transition"
                        >
                          <CheckCircle2 className="w-4 h-4" />
                          我做对了（记录掌握）
                        </button>
                        <button
                          type="button"
                          onClick={() => handleSelfEvalSolve(false)}
                          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs sm:text-sm font-medium bg-rose-50 text-rose-700 dark:bg-rose-950/50 dark:text-rose-300 border border-rose-200 dark:border-rose-800/60 hover:bg-rose-100 dark:hover:bg-rose-950 transition"
                        >
                          <XCircle className="w-4 h-4" />
                          做错了 / 没思路（收入错题本）
                        </button>
                      </div>
                    )}
                  </div>
                )}

                {/* Result Banner + Wrong Mistake Tag Picker */}
                {submittedResult && (
                  <div
                    className={`rounded-xl p-4 space-y-3 border ${
                      submittedResult === 'correct'
                        ? 'bg-emerald-50/70 dark:bg-emerald-950/25 border-emerald-200 dark:border-emerald-800/60'
                        : 'bg-rose-50/70 dark:bg-rose-950/25 border-rose-200 dark:border-rose-800/60'
                    }`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2 text-sm font-semibold">
                        {submittedResult === 'correct' ? (
                          <>
                            <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                            <span className="text-emerald-800 dark:text-emerald-300">
                              太棒了！本题答对，已计入今日学习进度。
                            </span>
                          </>
                        ) : (
                          <>
                            <XCircle className="w-4 h-4 text-rose-600 dark:text-rose-400" />
                            <span className="text-rose-800 dark:text-rose-300">
                              已自动加入错题本，并按艾宾浩斯曲线排入 1 天后复习！
                            </span>
                          </>
                        )}
                      </div>
                      <button
                        type="button"
                        onClick={() => goQuestion((currentIdx + 1) % filteredQuestions.length)}
                        className="text-xs font-medium px-3 py-1.5 rounded-lg bg-[#1f1f1d] dark:bg-white text-white dark:text-[#191919]"
                      >
                        下一题 →
                      </button>
                    </div>

                    {submittedResult === 'wrong' && (
                      <div className="flex flex-wrap items-center gap-2 pt-1">
                        <span className="text-xs text-rose-700 dark:text-rose-300 flex items-center gap-1">
                          <Tag className="w-3.5 h-3.5" />
                          给错因打个标签：
                        </span>
                        {MISTAKE_TAGS.map((tg) => {
                          const active = selectedWrongTags.includes(tg);
                          return (
                            <button
                              key={tg}
                              type="button"
                              onClick={() => handleToggleQuickWrongTag(tg)}
                              className={`px-2.5 py-1 rounded-md text-xs font-medium border transition ${
                                active
                                  ? 'bg-rose-600 text-white border-rose-600'
                                  : 'bg-white dark:bg-[#232321] text-rose-700 dark:text-rose-300 border-rose-200 dark:border-rose-800'
                              }`}
                            >
                              {active ? '✓ ' : '+ '}
                              {tg}
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </div>
                )}

                {/* Progressive Collapsible Hints & Full Solution (Weak-foundation friendly!) */}
                <div className="space-y-2.5 pt-2 border-t border-[#f0efe9] dark:border-[#2c2c2a]">
                  {/* Hint 1 */}
                  <div className="rounded-xl border border-[#ecebe7] dark:border-[#30302e] overflow-hidden">
                    <button
                      type="button"
                      onClick={() => setHint1Open((v) => !v)}
                      className="w-full px-4 py-2.5 flex items-center justify-between text-xs sm:text-sm font-medium bg-[#fbfaf8] dark:bg-[#242422] hover:bg-[#f4f3ee] dark:hover:bg-[#2a2a28] transition"
                    >
                      <span className="flex items-center gap-2 text-amber-700 dark:text-amber-400">
                        <Lightbulb className="w-4 h-4" />
                        提示 1：看考点与突破口
                      </span>
                      <span className="text-xs text-[#9b9a97]">{hint1Open ? '收起' : '点击展开'}</span>
                    </button>
                    {hint1Open && (
                      <div className="ios-reveal px-4 py-3 text-sm bg-white dark:bg-[#1e1e1c] flex flex-col sm:flex-row sm:items-start justify-between gap-2">
                        <MathText text={activeQuestion.hints[0]} className="leading-relaxed" />
                        <button
                          type="button"
                          onClick={() =>
                            openAiStep(activeQuestion, '提示 1：看考点与突破口', activeQuestion.hints[0])
                          }
                          className="shrink-0 inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-medium text-blue-700 dark:text-blue-400 bg-blue-50 dark:bg-blue-950/40 hover:bg-blue-100 dark:hover:bg-blue-950/70 transition self-start"
                        >
                          <Sparkles className="w-3 h-3" />
                          AI 追问这一步
                        </button>
                      </div>
                    )}
                  </div>

                  {/* Hint 2 */}
                  <div className="rounded-xl border border-[#ecebe7] dark:border-[#30302e] overflow-hidden">
                    <button
                      type="button"
                      onClick={() => setHint2Open((v) => !v)}
                      className="w-full px-4 py-2.5 flex items-center justify-between text-xs sm:text-sm font-medium bg-[#fbfaf8] dark:bg-[#242422] hover:bg-[#f4f3ee] dark:hover:bg-[#2a2a28] transition"
                    >
                      <span className="flex items-center gap-2 text-blue-700 dark:text-blue-400">
                        <HelpCircle className="w-4 h-4" />
                        提示 2：第一步关键变形
                      </span>
                      <span className="text-xs text-[#9b9a97]">{hint2Open ? '收起' : '点击展开'}</span>
                    </button>
                    {hint2Open && (
                      <div className="ios-reveal px-4 py-3 text-sm bg-white dark:bg-[#1e1e1c] flex flex-col sm:flex-row sm:items-start justify-between gap-2">
                        <MathText text={activeQuestion.hints[1]} className="leading-relaxed" />
                        <button
                          type="button"
                          onClick={() =>
                            openAiStep(activeQuestion, '提示 2：第一步关键变形', activeQuestion.hints[1])
                          }
                          className="shrink-0 inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-medium text-blue-700 dark:text-blue-400 bg-blue-50 dark:bg-blue-950/40 hover:bg-blue-100 dark:hover:bg-blue-950/70 transition self-start"
                        >
                          <Sparkles className="w-3 h-3" />
                          AI 追问这一步
                        </button>
                      </div>
                    )}
                  </div>

                  {/* Full Solution */}
                  <div className="rounded-xl border border-[#ecebe7] dark:border-[#30302e] overflow-hidden">
                    <button
                      type="button"
                      onClick={() => setSolutionOpen((v) => !v)}
                      className="w-full px-4 py-2.5 flex items-center justify-between text-xs sm:text-sm font-medium bg-[#fbfaf8] dark:bg-[#242422] hover:bg-[#f4f3ee] dark:hover:bg-[#2a2a28] transition"
                    >
                      <span className="flex items-center gap-2 text-emerald-700 dark:text-emerald-400">
                        <BookOpenCheck className="w-4 h-4" />
                        查看完整分步解析与答案
                      </span>
                      <span className="text-xs text-[#9b9a97]">{solutionOpen ? '收起' : '点击展开'}</span>
                    </button>
                    {solutionOpen && (
                      <div className="ios-reveal px-4 py-4 bg-white dark:bg-[#1e1e1c] space-y-3">
                        <div className="text-sm font-semibold px-3 py-2 rounded-lg bg-emerald-50/70 dark:bg-emerald-950/30 text-emerald-900 dark:text-emerald-200 border border-emerald-100 dark:border-emerald-900/50">
                          标准答案：<MathText text={activeQuestion.answer} />
                        </div>
                        <div className="space-y-2.5">
                          {activeQuestion.solutionSteps.map((step, i) => (
                            <div
                              key={i}
                              className="p-3 rounded-lg bg-[#fbfaf8] dark:bg-[#242422] border border-[#f0efe9] dark:border-[#30302e] space-y-2"
                            >
                              <div className="text-sm leading-relaxed">
                                <MathText text={step} />
                              </div>
                              <div className="flex justify-end">
                                <button
                                  type="button"
                                  onClick={() =>
                                    openAiStep(activeQuestion, `解析步骤 ${i + 1}`, step)
                                  }
                                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-[11px] font-medium text-blue-700 dark:text-blue-400 bg-blue-50/80 dark:bg-blue-950/40 hover:bg-blue-100 dark:hover:bg-blue-950/70 transition"
                                >
                                  <Sparkles className="w-3 h-3" />
                                  AI 追问这一步
                                </button>
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                </div>

                {/* Bottom Quick Navigation Bar (no scrolling back up after reading full solution!) */}
                <div className="pt-3 border-t border-black/[0.06] dark:border-white/[0.08] flex items-center justify-between gap-2">
                  <button
                    type="button"
                    disabled={filteredQuestions.length <= 1}
                    onClick={() => {
                      triggerHaptic(6);
                      goQuestion((currentIdx - 1 + filteredQuestions.length) % filteredQuestions.length, true);
                    }}
                    className="ios-btn inline-flex items-center gap-1 px-3.5 py-2 rounded-full text-xs font-medium bg-[#f2f2f7] dark:bg-[#2c2c2e] text-[#1c1c1e] dark:text-white disabled:opacity-35"
                  >
                    <ChevronLeft className="w-3.5 h-3.5" />
                    上一题
                  </button>

                  <button
                    type="button"
                    onClick={() => setScratchpadOpen((v) => !v)}
                    className="ios-btn inline-flex items-center gap-1 px-3 py-2 rounded-full text-xs font-medium bg-[#007aff]/10 dark:bg-[#0a84ff]/15 text-[#007aff] dark:text-[#0a84ff]"
                  >
                    <PenLine className="w-3.5 h-3.5" />
                    {scratchpadOpen ? '收起草稿' : '草稿纸'}
                  </button>

                  <button
                    type="button"
                    disabled={filteredQuestions.length <= 1}
                    onClick={() => {
                      triggerHaptic(6);
                      goQuestion((currentIdx + 1) % filteredQuestions.length, true);
                    }}
                    className="ios-btn inline-flex items-center gap-1 px-4 py-2 rounded-full text-xs font-semibold bg-[#007aff] dark:bg-[#0a84ff] text-white disabled:opacity-35"
                  >
                    下一题
                    <ChevronRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* ================= TAB 2: EBBINGHAUS REVIEW QUEUE ================= */}
      {tab === 'review' && (
        <div className="space-y-4">
          <div className="rounded-xl bg-[#f7f6f3] dark:bg-[#232321] border border-[#eae9e5] dark:border-[#2e2e2c] px-4 py-3 flex flex-wrap items-center justify-between gap-2 text-xs text-[#5c5a54] dark:text-[#b8b7b2]">
            <span>
              艾宾浩斯科学复习间隔：
              <strong className="text-[#1f1f1d] dark:text-white ml-1">
                {EBBINGHAUS_INTERVALS.join(' / ')} 天
              </strong>
              （连续 5 轮答对自动移出待复习队列）
            </span>
            <span>今日到期：{dueMistakes.length} 题</span>
          </div>

          {!activeReviewMistake || !activeReviewQuestion ? (
            <div className="rounded-2xl border border-dashed border-[#dcdbd4] dark:border-[#363633] p-10 text-center space-y-3">
              <CheckCircle2 className="w-10 h-10 text-emerald-500 mx-auto" />
              <h3 className="text-base font-semibold text-[#1f1f1d] dark:text-white">
                今日待复习错题已全部清零！
              </h3>
              <p className="text-xs sm:text-sm text-[#787774] dark:text-[#9b9a97]">
                继续去刷几道新题，或在「错题本」中提前复盘历史错题吧。
              </p>
              <button
                type="button"
                onClick={() => switchTab('practice')}
                className="px-4 py-2 rounded-lg text-sm font-medium bg-[#1f1f1d] dark:bg-white text-white dark:text-[#191919]"
              >
                回到刷题模式
              </button>
            </div>
          ) : (
            <div className="rounded-2xl border border-[#eae9e5] dark:border-[#2e2e2c] bg-white dark:bg-[#202020] p-5 sm:p-6 space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-xs font-mono px-2 py-0.5 rounded bg-[#f1f0ec] dark:bg-[#2c2c2a]">
                    {MODULE_MAP[activeReviewQuestion.moduleId].code}
                  </span>
                  <span className="text-xs font-medium text-rose-600 dark:text-rose-400">
                    {formatRelativeDue(activeReviewMistake.nextReviewAt)} · 累计错 {activeReviewMistake.wrongCount} 次
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-xs text-[#787774]">
                    {getStageLabel(activeReviewMistake.reviewStage)}
                  </span>
                  <button
                    type="button"
                    onClick={() => setScratchpadOpen((v) => !v)}
                    className={`inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-medium border transition ${
                      scratchpadOpen
                        ? 'bg-blue-600 text-white border-blue-600'
                        : 'bg-[#f7f6f3] dark:bg-[#2a2a28] text-[#4a4842] dark:text-[#d4d3ce] border-[#e5e4df] dark:border-[#343432] hover:border-blue-400'
                    }`}
                  >
                    <PenLine className="w-3 h-3" />
                    {scratchpadOpen ? '收起草稿' : '草稿纸'}
                  </button>
                </div>
              </div>

              <div className="space-y-2.5">
                <h2 className="text-base sm:text-lg font-bold text-[#1f1f1d] dark:text-white">
                  {activeReviewQuestion.title}
                </h2>
                <div className="p-4 rounded-xl bg-[#fbfaf8] dark:bg-[#191919] border border-[#f0efe9] dark:border-[#2b2b29] text-[15px]">
                  <MathText text={activeReviewQuestion.stem} />
                </div>
                {activeReviewQuestion.options && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-sm">
                    {activeReviewQuestion.options.map((o) => (
                      <div
                        key={o.label}
                        className="px-3 py-2 rounded-lg border border-[#ecebe7] dark:border-[#30302e]"
                      >
                        <strong className="mr-1.5">{o.label}.</strong>
                        <MathText text={o.text} />
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {activeReviewMistake.userNote && (
                <div className="text-xs px-3 py-2 rounded-lg bg-amber-50 dark:bg-amber-950/30 text-amber-900 dark:text-amber-200 border border-amber-200/70 dark:border-amber-800/50">
                  <strong>上次错题复盘笔记：</strong>
                  {activeReviewMistake.userNote}
                </div>
              )}

              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => setReviewShowHints((v) => !v)}
                  className="px-3 py-1.5 rounded-lg text-xs font-medium border border-[#e5e4df] dark:border-[#343432]"
                >
                  {reviewShowHints ? '隐藏提示' : '看思路提示'}
                </button>
                <button
                  type="button"
                  onClick={() => setReviewShowSol((v) => !v)}
                  className="px-3 py-1.5 rounded-lg text-xs font-medium border border-[#e5e4df] dark:border-[#343432]"
                >
                  {reviewShowSol ? '隐藏完整解析' : '核对答案与解析'}
                </button>
              </div>

              {reviewShowHints && (
                <div className="p-3.5 rounded-xl bg-[#fbfaf8] dark:bg-[#252523] space-y-1.5 text-sm">
                  <div>
                    <strong>提示 1：</strong>
                    <MathText text={activeReviewQuestion.hints[0]} />
                  </div>
                  <div>
                    <strong>提示 2：</strong>
                    <MathText text={activeReviewQuestion.hints[1]} />
                  </div>
                </div>
              )}

              {reviewShowSol && (
                <div className="p-4 rounded-xl bg-[#fbfaf8] dark:bg-[#252523] space-y-2.5 text-sm">
                  <div className="font-semibold text-emerald-700 dark:text-emerald-400">
                    答案：<MathText text={activeReviewQuestion.answer} />
                  </div>
                  {activeReviewQuestion.solutionSteps.map((st, idx) => (
                    <div key={idx} className="flex flex-col sm:flex-row sm:items-start justify-between gap-2 pt-1.5 border-t border-[#ecebe7] dark:border-[#323230]">
                      <MathText text={st} />
                      <button
                        type="button"
                        onClick={() => openAiStep(activeReviewQuestion, `复习解析步骤 ${idx + 1}`, st)}
                        className="shrink-0 inline-flex items-center gap-1 px-2 py-1 rounded text-[11px] text-blue-600 dark:text-blue-400 bg-blue-50 dark:bg-blue-950/40 self-start"
                      >
                        <Sparkles className="w-3 h-3" />
                        AI 追问
                      </button>
                    </div>
                  ))}
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
                <button
                  type="button"
                  onClick={async () => {
                    await reviewMistake(activeReviewMistake.questionId, false);
                    setReviewShowHints(false);
                    setReviewShowSol(false);
                    setReviewIdx(0);
                    showIosToast('已重置为 1 天后再次复习', 'timer');
                  }}
                  className="ios-btn py-2.5 px-4 rounded-2xl text-sm font-semibold bg-[#ff3b30]/10 text-[#ff3b30] dark:text-[#ff453a] transition inline-flex items-center justify-center gap-1.5"
                >
                  <RotateCcw className="w-4 h-4" />
                  还是没完全掌握（重置为 1 天后）
                </button>
                <button
                  type="button"
                  onClick={async () => {
                    await reviewMistake(activeReviewMistake.questionId, true);
                    setReviewShowHints(false);
                    setReviewShowSol(false);
                    setReviewIdx(0);
                    showIosToast('复习过关！已进入下一记忆间隔', 'success');
                  }}
                  className="ios-btn py-2.5 px-4 rounded-2xl text-sm font-semibold bg-[#34c759] text-white transition inline-flex items-center justify-center gap-1.5"
                >
                  <Check className="w-4 h-4" />
                  独立做出来了（进入下一复习间隔）
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* ================= TAB 3: FULL MISTAKE BOOK ================= */}
      {tab === 'mistakes' && (
        <div className="space-y-4">
          {/* Independent Module Filter for Mistake Book */}
          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
            <button
              type="button"
              onClick={() => setMistakeModuleFilter('all')}
              className={`ios-press shrink-0 px-3 py-1.5 rounded-full text-xs font-medium transition ${
                mistakeModuleFilter === 'all'
                  ? 'bg-[#007aff] dark:bg-[#0a84ff] text-white'
                  : 'bg-white dark:bg-[#1c1c1e] text-[#636366] dark:text-[#aeaeb2]'
              }`}
            >
              全部章节
            </button>
            {SYLLABUS_MODULES.map((m) => {
              const count = mistakes.filter(
                (item) => item.moduleId === m.id && (showResolved || !item.resolved)
              ).length;
              return (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setMistakeModuleFilter(m.id)}
                  className={`ios-press shrink-0 px-3 py-1.5 rounded-full text-xs font-medium transition ${
                    mistakeModuleFilter === m.id
                      ? 'bg-[#007aff] dark:bg-[#0a84ff] text-white'
                      : 'bg-white dark:bg-[#1c1c1e] text-[#636366] dark:text-[#aeaeb2]'
                  }`}
                >
                  {m.shortTitle}
                  {count > 0 ? ` (${count})` : ''}
                </button>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap gap-1.5">
              <button
                type="button"
                onClick={() => setTagFilter('all')}
                className={`px-2.5 py-1 rounded-md text-xs font-medium ${
                  tagFilter === 'all'
                    ? 'bg-[#1f1f1d] dark:bg-white text-white dark:text-[#191919]'
                    : 'bg-[#f1f0ec] dark:bg-[#282826] text-[#5c5a54] dark:text-[#b4b3ae]'
                }`}
              >
                全部错因
              </button>
              {MISTAKE_TAGS.map((tg) => (
                <button
                  key={tg}
                  type="button"
                  onClick={() => setTagFilter(tg)}
                  className={`px-2.5 py-1 rounded-md text-xs font-medium ${
                    tagFilter === tg
                      ? 'bg-rose-600 text-white'
                      : 'bg-[#f1f0ec] dark:bg-[#282826] text-[#5c5a54] dark:text-[#b4b3ae]'
                  }`}
                >
                  {tg}
                </button>
              ))}
            </div>
            <label className="inline-flex items-center gap-1.5 text-xs text-[#787774] cursor-pointer">
              <input
                type="checkbox"
                checked={showResolved}
                onChange={(e) => setShowResolved(e.target.checked)}
                className="rounded"
              />
              显示已消灭错题
            </label>
          </div>

          {filteredMistakes.length === 0 ? (
            <div className="rounded-xl border border-dashed border-[#dcdbd4] dark:border-[#363633] p-10 text-center text-sm text-[#787774]">
              当前没有符合条件的错题记录。刷题时答错或标记“没思路”的题目会自动收录于此。
            </div>
          ) : (
            <div className="space-y-3.5">
              {filteredMistakes.map((m) => {
                const q = questionById.get(m.questionId)!;
                const draft = noteDrafts[m.questionId] ?? m.userNote;
                const due = !m.resolved && isDueForReview(m.nextReviewAt);

                return (
                  <div
                    key={m.questionId}
                    className="ios-card p-4 space-y-3"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="text-[11px] font-mono px-1.5 py-0.5 rounded bg-[#f1f0ec] dark:bg-[#2c2c2a]">
                            {MODULE_MAP[q.moduleId].code}
                          </span>
                          <span
                            className={`text-[11px] font-medium px-2 py-0.5 rounded ${
                              m.resolved
                                ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300'
                                : due
                                  ? 'bg-rose-100 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300'
                                  : 'bg-blue-50 text-blue-700 dark:bg-blue-950/50 dark:text-blue-300'
                            }`}
                          >
                            {m.resolved ? '已消灭' : formatRelativeDue(m.nextReviewAt)}
                          </span>
                          <span className="text-[11px] text-[#787774]">
                            {getStageLabel(m.reviewStage)} · 错 {m.wrongCount} 次
                          </span>
                        </div>
                        <h3 className="text-sm font-semibold text-[#1f1f1d] dark:text-white">
                          {q.title}
                        </h3>
                      </div>

                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={async () => {
                            await updateMistakeMeta(m.questionId, { resolved: !m.resolved });
                            showIosToast(m.resolved ? '已重新加入复习队列' : '太棒了！已消灭这道错题', m.resolved ? 'info' : 'success');
                          }}
                          className="ios-btn text-xs px-3 py-1.5 rounded-full bg-[#f2f2f7] dark:bg-[#2c2c2e] font-medium"
                        >
                          {m.resolved ? '重新加入复习' : '标记已掌握'}
                        </button>
                      </div>
                    </div>

                    <div className="text-sm bg-[#fbfaf8] dark:bg-[#191919] rounded-lg p-3 border border-[#f0efe9] dark:border-[#2a2a28]">
                      <MathText text={q.stem} />
                    </div>

                    {/* Editable Tags */}
                    <div className="flex flex-wrap items-center gap-1.5">
                      {MISTAKE_TAGS.map((tg) => {
                        const has = m.tags.includes(tg);
                        return (
                          <button
                            key={tg}
                            type="button"
                            onClick={() => {
                              const nextTags = has
                                ? m.tags.filter((x) => x !== tg)
                                : [...m.tags, tg];
                              updateMistakeMeta(m.questionId, { tags: nextTags });
                            }}
                            className={`px-2 py-0.5 rounded text-[11px] font-medium border transition ${
                              has
                                ? 'bg-rose-600 text-white border-rose-600'
                                : 'bg-white dark:bg-[#252523] text-[#787774] border-[#e5e4df] dark:border-[#343432]'
                            }`}
                          >
                            {has ? '✓ ' : '+ '}
                            {tg}
                          </button>
                        );
                      })}
                    </div>

                    {/* Personal Reflection Note */}
                    <div className="flex gap-2">
                      <input
                        type="text"
                        value={draft}
                        onChange={(e) =>
                          setNoteDrafts((prev) => ({ ...prev, [m.questionId]: e.target.value }))
                        }
                        onBlur={() => updateMistakeMeta(m.questionId, { userNote: draft })}
                        placeholder="写一句自己的错因反思，下次复习时高亮提醒..."
                        className="flex-1 text-xs px-3 py-1.5 rounded-lg border border-[#e5e4df] dark:border-[#343432] bg-[#fbfaf8] dark:bg-[#1a1a18] focus:outline-none focus:ring-1 focus:ring-blue-500"
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* Collapsible Touch/Mouse Scratchpad Canvas */}
      <ScratchpadDrawer
        open={scratchpadOpen}
        onClose={() => setScratchpadOpen(false)}
      />

      {/* AI Step Tutor Modal */}
      <AiAskModal
        open={aiModal.open}
        onClose={() => setAiModal((prev) => ({ ...prev, open: false }))}
        question={aiModal.question}
        stepLabel={aiModal.stepLabel}
        stepContent={aiModal.stepContent}
      />
    </div>
  );
};
