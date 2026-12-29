import React, { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import {
  AlertTriangle,
  BookOpenCheck,
  CalendarClock,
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
  const [searchParams, setSearchParams] = useSearchParams();
  const initialTab = (searchParams.get('tab') as PracticeTab) || 'practice';
  const initialModule = (searchParams.get('module') as ModuleId | 'all') || 'all';

  const [tab, setTab] = useState<PracticeTab>(initialTab);
  const [moduleFilter, setModuleFilter] = useState<ModuleId | 'all'>(initialModule);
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

  useEffect(() => {
    const t = searchParams.get('tab') as PracticeTab | null;
    if (t && ['warmup', 'practice', 'review', 'mistakes'].includes(t)) setTab(t);
    const m = searchParams.get('module') as ModuleId | null;
    if (m && MODULE_MAP[m]) {
      if (m !== moduleFilter) {
        setModuleFilter(m);
        setCurrentIdx(0);
        resetQuestionUi();
      }
    } else if (!m && moduleFilter !== 'all') {
      setModuleFilter('all');
      setCurrentIdx(0);
      resetQuestionUi();
    }
  }, [searchParams]);

  const customQuestions = useLiveQuery(() => db.customQuestions.toArray(), [], []);
  const mistakes = useLiveQuery(() => db.mistakes.toArray(), [], []);
  const attempts = useLiveQuery(() => db.attempts.toArray(), [], []);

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

  const goQuestion = (idx: number) => {
    setCurrentIdx(idx);
    resetQuestionUi();
  };

  const handleSubmitChoice = async () => {
    if (!activeQuestion || !selectedOption) return;
    const isCorrect = selectedOption === activeQuestion.answer;
    setSubmittedResult(isCorrect ? 'correct' : 'wrong');
    if (!isCorrect) setSolutionOpen(true);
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
    await recordQuestionAttempt({
      questionId: activeQuestion.id,
      moduleId: activeQuestion.moduleId,
      topicId: activeQuestion.topicId,
      isCorrect,
    });
  };

  const handleToggleQuickWrongTag = async (tag: MistakeTag) => {
    if (!activeQuestion) return;
    const next = selectedWrongTags.includes(tag)
      ? selectedWrongTags.filter((t) => t !== tag)
      : [...selectedWrongTags, tag];
    setSelectedWrongTags(next);
    await updateMistakeMeta(activeQuestion.id, { tags: next });
  };

  const handleSelectModule = (next: ModuleId | 'all') => {
    setModuleFilter(next);
    goQuestion(0);
    setSearchParams((prev) => {
      const p = new URLSearchParams(prev);
      if (next === 'all') p.delete('module');
      else p.set('module', next);
      return p;
    });
  };

  const switchTab = (next: PracticeTab) => {
    setTab(next);
    setSearchParams((prev) => {
      const p = new URLSearchParams(prev);
      p.set('tab', next);
      return p;
    });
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
      {/* Header */}
      <section className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div className="space-y-2">
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-[#1f1f1d] dark:text-white">
            分步刷题与智能错题本
          </h1>
          <p className="text-sm text-[#787774] dark:text-[#9b9a97]">
            零基础友好型折叠提示（看考点 → 第一步变形 → 完整解析），覆盖小初高热身、高数与线代；错题自动按艾宾浩斯 1/2/4/7/15 天排期复习。
          </p>
        </div>
        <button
          type="button"
          onClick={() => setScratchpadOpen((v) => !v)}
          className={`inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl text-xs sm:text-sm font-medium border transition shrink-0 ${
            scratchpadOpen
              ? 'bg-blue-600 text-white border-blue-600 shadow-xs'
              : 'bg-white dark:bg-[#242422] text-[#1f1f1d] dark:text-white border-[#dcdbd5] dark:border-[#363633] hover:bg-[#f7f6f3] dark:hover:bg-[#2d2d2b]'
          }`}
        >
          <PenLine className="w-4 h-4" />
          {scratchpadOpen ? '收起草稿纸' : '打开草稿纸'}
        </button>
      </section>

      {/* Main Tabs */}
      <div className="flex flex-wrap gap-2 border-b border-[#ecebe7] dark:border-[#2e2e2c] pb-3">
        {[
          { id: 'warmup' as const, label: '基础热身（小/初/高）', icon: Sparkles, accent: true },
          { id: 'practice' as const, label: `数二分步刷题 (${allQuestions.length})`, icon: BookOpenCheck },
          { id: 'review' as const, label: `今日待复习 (${dueMistakes.length})`, icon: CalendarClock, highlight: dueMistakes.length > 0 },
          { id: 'mistakes' as const, label: `错题本 (${mistakes.filter((m) => !m.resolved).length})`, icon: AlertTriangle },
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
                  ? item.accent
                    ? 'bg-emerald-600 text-white'
                    : 'bg-[#1f1f1d] dark:bg-white text-white dark:text-[#191919]'
                  : item.highlight
                    ? 'bg-rose-50 dark:bg-rose-950/50 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-800/60'
                    : item.accent
                      ? 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border border-emerald-200/80 dark:border-emerald-800/50 hover:bg-emerald-100/70 dark:hover:bg-emerald-950/60'
                      : 'bg-[#f7f6f3] dark:bg-[#252523] text-[#5c5a54] dark:text-[#c7c6c1] hover:bg-[#efeee9] dark:hover:bg-[#2f2f2d]'
              }`}
            >
              <Icon className="w-4 h-4" />
              {item.label}
            </button>
          );
        })}
      </div>

      {/* ================= TAB 0: K-12 FOUNDATION WARMUP ================= */}
      {tab === 'warmup' && (
        <WarmupPracticePanel onOpenScratchpad={() => setScratchpadOpen((v) => !v)} />
      )}

      {/* ================= TAB 1: STEP-BY-STEP PRACTICE ================= */}
      {tab === 'practice' && (
        <div className="space-y-5">
          {/* Filters */}
          <div className="space-y-2.5">
            <div className="flex flex-wrap gap-1.5">
              <button
                type="button"
                onClick={() => handleSelectModule('all')}
                className={`px-2.5 py-1 rounded-md text-xs font-medium transition ${
                  moduleFilter === 'all'
                    ? 'bg-blue-600 text-white'
                    : 'bg-[#f1f0ec] dark:bg-[#282826] text-[#5c5a54] dark:text-[#b4b3ae]'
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
                      : 'bg-[#f1f0ec] dark:bg-[#282826] text-[#5c5a54] dark:text-[#b4b3ae]'
                  }`}
                >
                  {m.code} · {m.shortTitle}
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

              {/* Question Card */}
              <div className="rounded-2xl border border-[#eae9e5] dark:border-[#2e2e2c] bg-white dark:bg-[#202020] p-5 sm:p-6 space-y-5">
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
                  <div className="text-[15px] leading-relaxed text-[#2f2e2b] dark:text-[#ecece8] bg-[#fbfaf8] dark:bg-[#191919] rounded-xl border border-[#f0efe9] dark:border-[#2b2b29] p-4">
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
                            onClick={() => setSelectedOption(opt.label)}
                            className={`text-left px-4 py-3 rounded-xl border transition flex items-start gap-3 ${
                              isRightOpt
                                ? 'border-emerald-500 bg-emerald-50/80 dark:bg-emerald-950/40'
                                : isWrongSelected
                                  ? 'border-rose-500 bg-rose-50/80 dark:bg-rose-950/40'
                                  : isSelected
                                    ? 'border-blue-500 bg-blue-50/60 dark:bg-blue-950/35'
                                    : 'border-[#e6e5e0] dark:border-[#323230] hover:border-[#c8c7c0] dark:hover:border-[#474743] bg-white dark:bg-[#232321]'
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
                        className="px-5 py-2.5 rounded-xl text-sm font-medium bg-[#1f1f1d] dark:bg-white text-white dark:text-[#191919] disabled:opacity-40 hover:opacity-90 transition"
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
                      <div className="px-4 py-3 text-sm bg-white dark:bg-[#1e1e1c] flex flex-col sm:flex-row sm:items-start justify-between gap-2">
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
                      <div className="px-4 py-3 text-sm bg-white dark:bg-[#1e1e1c] flex flex-col sm:flex-row sm:items-start justify-between gap-2">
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
                      <div className="px-4 py-4 bg-white dark:bg-[#1e1e1c] space-y-3">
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
                  }}
                  className="py-2.5 px-4 rounded-xl text-sm font-medium bg-rose-50 text-rose-700 dark:bg-rose-950/50 dark:text-rose-300 border border-rose-200 dark:border-rose-800/60 hover:bg-rose-100 transition inline-flex items-center justify-center gap-1.5"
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
                  }}
                  className="py-2.5 px-4 rounded-xl text-sm font-medium bg-emerald-600 text-white hover:bg-emerald-700 transition inline-flex items-center justify-center gap-1.5"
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
          <div className="flex flex-wrap gap-1.5">
            <button
              type="button"
              onClick={() => setMistakeModuleFilter('all')}
              className={`px-2.5 py-1 rounded-md text-xs font-medium transition ${
                mistakeModuleFilter === 'all'
                  ? 'bg-blue-600 text-white'
                  : 'bg-[#f1f0ec] dark:bg-[#282826] text-[#5c5a54] dark:text-[#b4b3ae]'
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
                  className={`px-2.5 py-1 rounded-md text-xs font-medium transition ${
                    mistakeModuleFilter === m.id
                      ? 'bg-blue-600 text-white'
                      : 'bg-[#f1f0ec] dark:bg-[#282826] text-[#5c5a54] dark:text-[#b4b3ae]'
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
                    className="rounded-xl border border-[#eae9e5] dark:border-[#2e2e2c] bg-white dark:bg-[#202020] p-4 space-y-3"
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
                          onClick={() => updateMistakeMeta(m.questionId, { resolved: !m.resolved })}
                          className="text-xs px-2.5 py-1 rounded-lg border border-[#e5e4df] dark:border-[#343432] hover:bg-[#f7f6f3] dark:hover:bg-[#2a2a28]"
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
