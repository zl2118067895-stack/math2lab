import React, { useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Compass,
  Flame,
  Lightbulb,
  Shuffle,
  Sparkles,
  Trophy,
  XCircle,
} from 'lucide-react';
import {
  generateRandomWarmupQuestion,
  WARMUP_QUESTIONS,
  WARMUP_STAGE_META,
  type WarmupQuestion,
  type WarmupStage,
} from '../data/warmupQuestions';
import {
  getSetting,
  getSettingSync,
  recordDailyDelta,
  setSetting,
} from '../db/database';
import { MathText } from './MathText';

const STAGES: WarmupStage[] = ['elementary', 'middle', 'high'];

export const WarmupPracticePanel: React.FC = () => {
  const [stage, setStage] = useState<WarmupStage>('elementary');
  const [mode, setMode] = useState<'curated' | 'infinite'>('curated');
  const [solvedIds, setSolvedIds] = useState<string[]>(() =>
    getSettingSync<string[]>('warmupSolvedIds', [])
  );

  // Curated mode index
  const [curatedIdx, setCuratedIdx] = useState(0);
  // Infinite drill state
  const [randomQuestion, setRandomQuestion] = useState<WarmupQuestion>(() =>
    generateRandomWarmupQuestion('elementary')
  );
  const [streak, setStreak] = useState(0);
  const [infiniteDone, setInfiniteDone] = useState(0);

  // Active question UI state
  const [picked, setPicked] = useState<string | null>(null);
  const [showHint, setShowHint] = useState(false);

  useEffect(() => {
    getSetting<string[]>('warmupSolvedIds', []).then((loaded) => {
      if (loaded.length > 0) {
        setSolvedIds((prev) => Array.from(new Set([...prev, ...loaded])));
      }
    });
  }, []);

  const solvedSet = useMemo(() => new Set(solvedIds), [solvedIds]);

  const stageQuestions = useMemo(
    () => WARMUP_QUESTIONS.filter((q) => q.stage === stage),
    [stage]
  );

  const stageStats = useMemo(() => {
    const res: Record<WarmupStage, { done: number; total: number }> = {
      elementary: { done: 0, total: 0 },
      middle: { done: 0, total: 0 },
      high: { done: 0, total: 0 },
    };
    for (const q of WARMUP_QUESTIONS) {
      res[q.stage].total++;
      if (solvedSet.has(q.id)) res[q.stage].done++;
    }
    return res;
  }, [solvedSet]);

  const activeQuestion: WarmupQuestion =
    mode === 'curated'
      ? stageQuestions[curatedIdx % stageQuestions.length]
      : randomQuestion;

  const resetQuestionState = () => {
    setPicked(null);
    setShowHint(false);
  };

  const handleStageChange = (nextStage: WarmupStage) => {
    setStage(nextStage);
    setCuratedIdx(0);
    setRandomQuestion(generateRandomWarmupQuestion(nextStage));
    resetQuestionState();
  };

  const handleModeChange = (nextMode: 'curated' | 'infinite') => {
    setMode(nextMode);
    if (nextMode === 'infinite') {
      setRandomQuestion(generateRandomWarmupQuestion(stage));
    }
    resetQuestionState();
  };

  const handleSelectOption = async (label: string) => {
    if (picked !== null) return;
    setPicked(label);
    const isCorrect = label === activeQuestion.answer;

    await recordDailyDelta({
      questionsAnswered: 1,
      correctCount: isCorrect ? 1 : 0,
    });

    if (mode === 'curated') {
      if (isCorrect && !solvedSet.has(activeQuestion.id)) {
        const nextIds = [...solvedIds, activeQuestion.id];
        setSolvedIds(nextIds);
        await setSetting<string[]>('warmupSolvedIds', nextIds);
      }
    } else {
      setInfiniteDone((n) => n + 1);
      setStreak((s) => (isCorrect ? s + 1 : 0));
    }
  };

  const handleNext = () => {
    if (mode === 'curated') {
      setCuratedIdx((i) => (i + 1) % stageQuestions.length);
    } else {
      setRandomQuestion(generateRandomWarmupQuestion(stage));
    }
    resetQuestionState();
  };

  const handlePrev = () => {
    setCuratedIdx((i) => (i - 1 + stageQuestions.length) % stageQuestions.length);
    resetQuestionState();
  };

  const isCorrectPicked = picked !== null && picked === activeQuestion.answer;
  const totalSolved = solvedIds.filter((id) =>
    WARMUP_QUESTIONS.some((q) => q.id === id)
  ).length;

  return (
    <div className="space-y-5">
      {/* Intro Banner */}
      <div className="rounded-xl border border-emerald-200/80 dark:border-emerald-900/50 bg-emerald-50/50 dark:bg-emerald-950/20 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="space-y-1">
          <div className="flex items-center gap-1.5 text-sm font-semibold text-emerald-900 dark:text-emerald-200">
            <Sparkles className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
            <span>小学 → 初中 → 高中 最基础计算急救营</span>
          </div>
          <p className="text-xs text-emerald-800/85 dark:text-emerald-300/85 leading-relaxed">
            完全不丢人！考研高数算错 80% 栽在分数通分、负号括号、十字相乘、负指数和特殊角三角值。这里点一下即出结果，离线也能天天刷手感。
          </p>
        </div>
        <div className="shrink-0 text-left sm:text-right">
          <div className="text-xs text-emerald-800/80 dark:text-emerald-300/80">三阶闯关总进度</div>
          <div className="text-lg font-bold text-emerald-700 dark:text-emerald-300">
            {totalSolved} / {WARMUP_QUESTIONS.length} 题
          </div>
        </div>
      </div>

      {/* 3 Stage Selector Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
        {STAGES.map((st) => {
          const meta = WARMUP_STAGE_META[st];
          const stat = stageStats[st];
          const pct = Math.round((stat.done / Math.max(1, stat.total)) * 100);
          const active = stage === st;
          return (
            <button
              key={st}
              type="button"
              onClick={() => handleStageChange(st)}
              className={`text-left p-3.5 rounded-xl border transition space-y-2 ${
                active
                  ? 'border-emerald-500 bg-emerald-50/60 dark:bg-emerald-950/35'
                  : 'border-[#eae9e5] dark:border-[#2e2e2c] bg-white dark:bg-[#202020] hover:bg-[#faf9f6] dark:hover:bg-[#262624]'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-sm font-bold text-[#1f1f1d] dark:text-white">
                  {meta.label}
                </span>
                <span className="text-xs font-mono font-semibold text-emerald-600 dark:text-emerald-400">
                  {stat.done}/{stat.total}
                </span>
              </div>
              <div className="text-[11px] text-[#787774] dark:text-[#9b9a97]">
                {meta.badge}
              </div>
              <div className="h-1.5 rounded-full bg-[#ecebe7] dark:bg-[#323230] overflow-hidden">
                <div
                  className="h-full rounded-full bg-emerald-500 transition-all"
                  style={{ width: `${pct}%` }}
                />
              </div>
            </button>
          );
        })}
      </div>

      {/* Mode Switcher: Curated 40 vs Infinite Random Drill */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="inline-flex rounded-xl p-1 bg-[#f1f0ec] dark:bg-[#262624] border border-[#e6e5e0] dark:border-[#323230]">
          <button
            type="button"
            onClick={() => handleModeChange('curated')}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition ${
              mode === 'curated'
                ? 'bg-white dark:bg-[#191919] text-[#1f1f1d] dark:text-white shadow-xs'
                : 'text-[#5c5a54] dark:text-[#b4b3ae]'
            }`}
          >
            <Trophy className="w-3.5 h-3.5 text-amber-500" />
            精选闯关（本阶 {stageQuestions.length} 题）
          </button>
          <button
            type="button"
            onClick={() => handleModeChange('infinite')}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition ${
              mode === 'infinite'
                ? 'bg-white dark:bg-[#191919] text-[#1f1f1d] dark:text-white shadow-xs'
                : 'text-[#5c5a54] dark:text-[#b4b3ae]'
            }`}
          >
            <Shuffle className="w-3.5 h-3.5 text-blue-500" />
            无限随机热身（永不重样）
          </button>
        </div>

        {mode === 'infinite' ? (
          <div className="flex items-center gap-3 text-xs">
            <span className="inline-flex items-center gap-1 font-semibold text-orange-600 dark:text-orange-400">
              <Flame className="w-3.5 h-3.5" />
              连对 {streak} 题
            </span>
            <span className="text-[#787774]">本轮已练 {infiniteDone} 题</span>
          </div>
        ) : (
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={handlePrev}
              className="p-1.5 rounded-lg border border-[#e5e4df] dark:border-[#323230] hover:bg-[#f7f6f3] dark:hover:bg-[#282826]"
              aria-label="上一题"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <span className="text-xs font-mono px-2 text-[#787774]">
              {(curatedIdx % stageQuestions.length) + 1} / {stageQuestions.length}
            </span>
            <button
              type="button"
              onClick={handleNext}
              className="p-1.5 rounded-lg border border-[#e5e4df] dark:border-[#323230] hover:bg-[#f7f6f3] dark:hover:bg-[#282826]"
              aria-label="下一题"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        )}
      </div>

      {/* Curated Question Number Pills */}
      {mode === 'curated' && (
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
          {stageQuestions.map((q, idx) => {
            const isCur = idx === curatedIdx % stageQuestions.length;
            const done = solvedSet.has(q.id);
            return (
              <button
                key={q.id}
                type="button"
                onClick={() => {
                  setCuratedIdx(idx);
                  resetQuestionState();
                }}
                className={`w-7 h-7 rounded-lg text-xs font-medium shrink-0 border transition ${
                  isCur
                    ? 'bg-emerald-600 text-white border-emerald-600'
                    : done
                      ? 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-800/60'
                      : 'bg-white dark:bg-[#202020] text-[#5c5a54] dark:text-[#b4b3ae] border-[#e5e4df] dark:border-[#323230]'
                }`}
              >
                {idx + 1}
              </button>
            );
          })}
        </div>
      )}

      {/* Main Question Card */}
      <div className="rounded-2xl border border-[#eae9e5] dark:border-[#2e2e2c] bg-white dark:bg-[#202020] p-5 sm:p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-[11px] font-semibold px-2 py-0.5 rounded bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300">
              {WARMUP_STAGE_META[activeQuestion.stage].short}基础
            </span>
            <span className="text-[11px] px-2 py-0.5 rounded bg-[#f1f0ec] dark:bg-[#2c2c2a] text-[#5c5a54] dark:text-[#c7c6c1]">
              {activeQuestion.category}
            </span>
          </div>
          {mode === 'curated' && solvedSet.has(activeQuestion.id) && (
            <span className="inline-flex items-center gap-1 text-[11px] font-medium text-emerald-600 dark:text-emerald-400">
              <CheckCircle2 className="w-3.5 h-3.5" />
              已通关
            </span>
          )}
        </div>

        <div className="space-y-3">
          <h2 className="text-base sm:text-lg font-bold text-[#1f1f1d] dark:text-white">
            {activeQuestion.title}
          </h2>
          <div className="text-base sm:text-lg leading-relaxed text-[#1f1f1d] dark:text-[#f0f0ed] bg-[#fbfaf8] dark:bg-[#191919] rounded-xl border border-[#f0efe9] dark:border-[#2b2b29] p-4 sm:p-5">
            <MathText text={activeQuestion.stem} />
          </div>
        </div>

        {/* Instant-Check Options */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          {activeQuestion.options.map((opt) => {
            const isPicked = picked === opt.label;
            const isCorrectOpt = picked !== null && opt.label === activeQuestion.answer;
            const isWrongPicked = picked !== null && isPicked && opt.label !== activeQuestion.answer;

            return (
              <button
                key={opt.label}
                type="button"
                disabled={picked !== null}
                onClick={() => handleSelectOption(opt.label)}
                className={`text-left px-4 py-3.5 rounded-xl border transition flex items-center gap-3 ${
                  isCorrectOpt
                    ? 'border-emerald-500 bg-emerald-50/80 dark:bg-emerald-950/40'
                    : isWrongPicked
                      ? 'border-rose-500 bg-rose-50/80 dark:bg-rose-950/40'
                      : 'border-[#e6e5e0] dark:border-[#323230] hover:border-emerald-400 dark:hover:border-emerald-500 bg-white dark:bg-[#232321] cursor-pointer'
                }`}
              >
                <span
                  className={`w-7 h-7 rounded-lg text-xs font-bold flex items-center justify-center shrink-0 ${
                    isCorrectOpt
                      ? 'bg-emerald-600 text-white'
                      : isWrongPicked
                        ? 'bg-rose-600 text-white'
                        : 'bg-[#f1f0ec] dark:bg-[#30302e] text-[#5c5a54] dark:text-[#c7c6c1]'
                  }`}
                >
                  {opt.label}
                </span>
                <span className="text-sm sm:text-base">
                  <MathText text={opt.text} />
                </span>
              </button>
            );
          })}
        </div>

        {/* Pre-answer Gentle Hint Toggle */}
        {picked === null && (
          <div className="pt-1">
            <button
              type="button"
              onClick={() => setShowHint((v) => !v)}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-amber-700 dark:text-amber-400 hover:underline"
            >
              <Lightbulb className="w-3.5 h-3.5" />
              {showHint ? '收起保姆级提示' : '有点拿不准？先看一句保姆级提示'}
            </button>
            {showHint && (
              <div className="mt-2 rounded-xl bg-amber-50/70 dark:bg-amber-950/30 border border-amber-200/80 dark:border-amber-800/50 p-3 text-xs sm:text-sm text-amber-950 dark:text-amber-200 leading-relaxed">
                <MathText text={activeQuestion.hint} />
              </div>
            )}
          </div>
        )}

        {/* Instant Explanation & Calculus Link */}
        {picked !== null && (
          <div
            className={`rounded-xl p-4 space-y-3 border ${
              isCorrectPicked
                ? 'bg-emerald-50/70 dark:bg-emerald-950/25 border-emerald-200 dark:border-emerald-800/60'
                : 'bg-rose-50/70 dark:bg-rose-950/25 border-rose-200 dark:border-rose-800/60'
            }`}
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-sm font-semibold">
                {isCorrectPicked ? (
                  <>
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                    <span className="text-emerald-800 dark:text-emerald-200">
                      答对了！基本功又稳了一分
                    </span>
                  </>
                ) : (
                  <>
                    <XCircle className="w-4 h-4 text-rose-600 dark:text-rose-400" />
                    <span className="text-rose-800 dark:text-rose-200">
                      正确答案是 {activeQuestion.answer}，没关系，看清下面一步就彻底记住！
                    </span>
                  </>
                )}
              </div>

              <button
                type="button"
                onClick={handleNext}
                className="px-4 py-1.5 rounded-lg text-xs font-medium bg-[#1f1f1d] dark:bg-white text-white dark:text-[#191919] hover:opacity-90"
              >
                {mode === 'infinite' ? '再来一道随机题 →' : '下一题 →'}
              </button>
            </div>

            <div className="text-xs sm:text-sm text-[#37352f] dark:text-[#e6e6e4] leading-relaxed bg-white/80 dark:bg-[#1d1d1b] rounded-lg p-3 border border-black/5 dark:border-white/5">
              <span className="font-semibold">保姆级解析：</span>
              <MathText text={activeQuestion.explanation} />
            </div>

            <div className="flex items-start gap-1.5 text-xs text-blue-800 dark:text-blue-300 bg-blue-50/80 dark:bg-blue-950/35 rounded-lg px-3 py-2 border border-blue-100 dark:border-blue-900/40">
              <Compass className="w-3.5 h-3.5 shrink-0 mt-0.5 text-blue-500" />
              <span>
                <strong>考研高数哪里会用到它：</strong>
                <MathText text={activeQuestion.calculusLink} />
              </span>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
