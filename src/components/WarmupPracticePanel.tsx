import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import {
  AlertTriangle,
  BookOpenCheck,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Compass,
  Flame,
  Lightbulb,
  PenLine,
  Shuffle,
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
  db,
  getSetting,
  getSettingSync,
  recordDailyDelta,
  setSetting,
} from '../db/database';
import { MathText } from './MathText';
import { IosSegmentedControl } from './IosSegmentedControl';
import { showIosToast, triggerHaptic } from './IosToast';

const STAGES: WarmupStage[] = ['elementary', 'middle', 'high'];

interface WarmupPracticePanelProps {
  onOpenScratchpad?: () => void;
}

export const WarmupPracticePanel: React.FC<WarmupPracticePanelProps> = ({
  onOpenScratchpad,
}) => {
  const [stage, setStage] = useState<WarmupStage>('elementary');
  const [mode, setMode] = useState<'curated' | 'infinite'>('curated');
  const [solvedIds, setSolvedIds] = useState<string[]>(() =>
    getSettingSync<string[]>('warmupSolvedIds', [])
  );
  const liveWarmupSetting = useLiveQuery(() => db.settings.get('warmupSolvedIds'), []);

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
  const [showSolutionBeforePick, setShowSolutionBeforePick] = useState(false);
  const cardTopRef = useRef<HTMLDivElement | null>(null);
  const initialWarmupIdRef = useRef<string | null>(null);
  const hasSwitchedWarmupRef = useRef(false);

  useEffect(() => {
    if (liveWarmupSetting?.value) {
      try {
        const parsed = JSON.parse(liveWarmupSetting.value) as string[];
        if (Array.isArray(parsed)) {
          setSolvedIds(parsed);
          return;
        }
      } catch {
        // fallback below
      }
    }
    getSetting<string[]>('warmupSolvedIds', []).then((loaded) => {
      if (loaded.length > 0) {
        setSolvedIds((prev) => Array.from(new Set([...prev, ...loaded])));
      }
    });
  }, [liveWarmupSetting?.value]);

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
    setShowSolutionBeforePick(false);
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
    showIosToast(
      isCorrect ? '答对了！基础手感 +1' : '选错啦，看看下方不跳步详解',
      isCorrect ? 'success' : 'error'
    );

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

  const handleNext = (scrollUp = false) => {
    triggerHaptic(6);
    if (mode === 'curated') {
      setCuratedIdx((i) => (i + 1) % stageQuestions.length);
    } else {
      setRandomQuestion(generateRandomWarmupQuestion(stage));
    }
    resetQuestionState();
    if (scrollUp && cardTopRef.current) {
      cardTopRef.current.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  const handlePrev = (scrollUp = false) => {
    triggerHaptic(6);
    setCuratedIdx((i) => (i - 1 + stageQuestions.length) % stageQuestions.length);
    resetQuestionState();
    if (scrollUp && cardTopRef.current) {
      cardTopRef.current.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  const isCorrectPicked = picked !== null && picked === activeQuestion.answer;

  return (
    <div className="space-y-4">
      {/* Compact iOS Stage Selector + Progress */}
      <div className="grid grid-cols-3 gap-2.5">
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
              className={`ios-card ios-press text-left p-3 sm:p-3.5 transition space-y-2 ${
                active ? 'ring-2 ring-[#007aff] dark:ring-[#0a84ff]' : ''
              }`}
            >
              <div className="flex items-center justify-between gap-1">
                <span className="text-[13px] sm:text-sm font-semibold text-[#1c1c1e] dark:text-white">
                  {meta.short}基础
                </span>
                <span className="text-[11px] font-semibold tabular-nums text-[#007aff] dark:text-[#0a84ff]">
                  {stat.done}/{stat.total}
                </span>
              </div>
              <div className="h-1.5 rounded-full bg-black/[0.06] dark:bg-white/[0.1] overflow-hidden">
                <div
                  className="h-full rounded-full bg-[#34c759] transition-all"
                  style={{ width: `${pct}%` }}
                />
              </div>
            </button>
          );
        })}
      </div>

      {/* Sliding iOS Mode Segmented Control */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <IosSegmentedControl
          size="sm"
          className="w-60"
          value={mode}
          onChange={handleModeChange}
          options={[
            {
              value: 'curated',
              label: `精选闯关 (${stageQuestions.length})`,
              icon: <Trophy className="w-3.5 h-3.5 text-[#ff9500] shrink-0" />,
            },
            {
              value: 'infinite',
              label: '无限随机',
              icon: <Shuffle className="w-3.5 h-3.5 text-[#007aff] dark:text-[#0a84ff] shrink-0" />,
            },
          ]}
        />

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
              onClick={() => handlePrev()}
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
              onClick={() => handleNext()}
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
      {(() => {
        if (initialWarmupIdRef.current === null) {
          initialWarmupIdRef.current = activeQuestion.id;
        } else if (activeQuestion.id !== initialWarmupIdRef.current) {
          hasSwitchedWarmupRef.current = true;
        }
        return null;
      })()}
      <div
        ref={cardTopRef}
        key={activeQuestion.id}
        className={`ios-card ${hasSwitchedWarmupRef.current ? 'ios-panel-in ' : ''}p-5 sm:p-6 space-y-5 scroll-mt-16`}
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-[11px] font-semibold px-2 py-0.5 rounded bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300">
              {WARMUP_STAGE_META[activeQuestion.stage].short}基础
            </span>
            <span className="text-[11px] px-2 py-0.5 rounded bg-[#f1f0ec] dark:bg-[#2c2c2a] text-[#5c5a54] dark:text-[#c7c6c1]">
              {activeQuestion.category}
            </span>
          </div>
          <div className="flex items-center gap-2">
            {mode === 'curated' && solvedSet.has(activeQuestion.id) && (
              <span className="inline-flex items-center gap-1 text-[11px] font-medium text-emerald-600 dark:text-emerald-400">
                <CheckCircle2 className="w-3.5 h-3.5" />
                已通关
              </span>
            )}
            {onOpenScratchpad && (
              <button
                type="button"
                onClick={onOpenScratchpad}
                className="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-medium border bg-[#f7f6f3] dark:bg-[#2a2a28] text-[#4a4842] dark:text-[#d4d3ce] border-[#e5e4df] dark:border-[#343432] hover:border-blue-400 transition"
              >
                <PenLine className="w-3 h-3" />
                草稿纸
              </button>
            )}
          </div>
        </div>

        <div className="space-y-3">
          <h2 className="text-base sm:text-lg font-bold text-[#1f1f1d] dark:text-white">
            {activeQuestion.title}
          </h2>
          <div className="text-base sm:text-lg leading-relaxed text-[#1c1c1e] dark:text-[#f5f5f7] bg-[#f7f7fa] dark:bg-[#2c2c2e]/70 rounded-2xl p-4 sm:p-5">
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
                className={`ios-btn text-left px-4 py-3.5 rounded-2xl border transition flex items-center gap-3 ${
                  isCorrectOpt
                    ? 'ios-pop border-[#34c759] bg-[#34c759]/10'
                    : isWrongPicked
                      ? 'ios-shake border-[#ff3b30] bg-[#ff3b30]/10'
                      : 'border-black/[0.06] dark:border-white/[0.09] hover:border-[#007aff]/50 bg-[#f9f9fb] dark:bg-[#2c2c2e]/60 cursor-pointer'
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

        {/* Pre-answer Gentle Hint & Detailed Walkthrough Toggles */}
        {picked === null && (
          <div className="pt-1 space-y-2.5">
            <div className="flex flex-wrap items-center gap-4">
              <button
                type="button"
                onClick={() => setShowHint((v) => !v)}
                className="inline-flex items-center gap-1.5 text-xs font-medium text-amber-700 dark:text-amber-400 hover:underline"
              >
                <Lightbulb className="w-3.5 h-3.5" />
                {showHint ? '收起提示' : '拿不准？先看一句提示'}
              </button>

              <button
                type="button"
                onClick={() => setShowSolutionBeforePick((v) => !v)}
                className="inline-flex items-center gap-1.5 text-xs font-medium text-blue-700 dark:text-blue-400 hover:underline"
              >
                <BookOpenCheck className="w-3.5 h-3.5" />
                {showSolutionBeforePick ? '收起详细解答' : '完全不会？直接看超详细解答'}
              </button>
            </div>

            {showHint && (
              <div className="rounded-xl bg-amber-50/70 dark:bg-amber-950/30 border border-amber-200/80 dark:border-amber-800/50 p-3 text-xs sm:text-sm text-amber-950 dark:text-amber-200 leading-relaxed">
                <MathText text={activeQuestion.hint} />
              </div>
            )}
          </div>
        )}

        {/* Detailed Step-by-Step Explanation (shown after picking OR when user clicks "直接看超详细解答") */}
        {(picked !== null || showSolutionBeforePick) && (
          <div
            className={`rounded-xl p-4 sm:p-5 space-y-3.5 border ${
              picked === null
                ? 'bg-[#fbfaf8] dark:bg-[#232321] border-[#e6e5e0] dark:border-[#323230]'
                : isCorrectPicked
                  ? 'bg-emerald-50/65 dark:bg-emerald-950/25 border-emerald-200 dark:border-emerald-800/60'
                  : 'bg-rose-50/65 dark:bg-rose-950/25 border-rose-200 dark:border-rose-800/60'
            }`}
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-sm font-semibold">
                {picked === null ? (
                  <>
                    <BookOpenCheck className="w-4 h-4 text-blue-600 dark:text-blue-400" />
                    <span className="text-[#1f1f1d] dark:text-white">
                      超详细保姆级解答（正确答案：{activeQuestion.answer}）
                    </span>
                  </>
                ) : isCorrectPicked ? (
                  <>
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                    <span className="text-emerald-800 dark:text-emerald-200">
                      答对了！下面再顺一遍完整步骤巩固记忆
                    </span>
                  </>
                ) : (
                  <>
                    <XCircle className="w-4 h-4 text-rose-600 dark:text-rose-400" />
                    <span className="text-rose-800 dark:text-rose-200">
                      正确答案是 {activeQuestion.answer}，跟着下面每一步拆解一次就能彻底懂！
                    </span>
                  </>
                )}
              </div>

              <button
                type="button"
                onClick={() => handleNext(true)}
                className="ios-btn px-4 py-1.5 rounded-full text-xs font-semibold bg-[#007aff] dark:bg-[#0a84ff] text-white"
              >
                {mode === 'infinite' ? '再来一道随机题 →' : '下一题 →'}
              </button>
            </div>

            {/* Numbered Zero-Skip Detailed Steps */}
            <div className="space-y-2">
              <div className="text-xs font-semibold text-[#5c5a54] dark:text-[#b8b7b2]">
                不跳步详细推导过程：
              </div>
              <ol className="space-y-2">
                {activeQuestion.detailedSteps.map((step, idx) => (
                  <li
                    key={idx}
                    className="flex items-start gap-2.5 rounded-xl bg-white dark:bg-[#1a1a18] border border-black/6 dark:border-white/8 p-3 text-xs sm:text-sm leading-relaxed text-[#2f2e2b] dark:text-[#e6e6e4]"
                  >
                    <span className="px-2 py-0.5 rounded-md bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300 font-semibold text-[11px] shrink-0 mt-0.5">
                      第 {idx + 1} 步
                    </span>
                    <div className="min-w-0 flex-1">
                      <MathText text={step} />
                    </div>
                  </li>
                ))}
              </ol>
            </div>

            {/* Why Wrong Options Are Traps */}
            {activeQuestion.wrongOptionNotes && activeQuestion.wrongOptionNotes.length > 0 && (
              <div className="rounded-xl bg-amber-50/80 dark:bg-amber-950/30 border border-amber-200/80 dark:border-amber-800/50 p-3 space-y-1.5 text-xs text-amber-950 dark:text-amber-200">
                <div className="font-semibold flex items-center gap-1.5">
                  <AlertTriangle className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400 shrink-0" />
                  避坑排雷：常见错选原因
                </div>
                <ul className="list-disc pl-4 space-y-1 leading-relaxed">
                  {activeQuestion.wrongOptionNotes.map((note, idx) => (
                    <li key={idx}>
                      <MathText text={note} />
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {/* Memory Rule */}
            {activeQuestion.memoryRule && (
              <div className="rounded-xl bg-emerald-50/80 dark:bg-emerald-950/30 border border-emerald-200/80 dark:border-emerald-800/50 px-3.5 py-2.5 text-xs text-emerald-950 dark:text-emerald-200 leading-relaxed">
                <span className="font-semibold">万能速记口诀：</span>
                <MathText text={activeQuestion.memoryRule} />
              </div>
            )}

            {/* Calculus Link */}
            <div className="flex items-start gap-1.5 text-xs text-blue-800 dark:text-blue-300 bg-blue-50/80 dark:bg-blue-950/35 rounded-xl px-3.5 py-2.5 border border-blue-100 dark:border-blue-900/40">
              <Compass className="w-3.5 h-3.5 shrink-0 mt-0.5 text-blue-500" />
              <span>
                <strong>考研高数哪里会用到它：</strong>
                <MathText text={activeQuestion.calculusLink} />
              </span>
            </div>
          </div>
        )}

        {/* Bottom Quick Action Bar (easy thumb reach after reading detailed steps!) */}
        <div className="pt-3 border-t border-black/[0.06] dark:border-white/[0.08] flex items-center justify-between gap-2">
          {mode === 'curated' ? (
            <button
              type="button"
              onClick={() => handlePrev(true)}
              className="ios-btn inline-flex items-center gap-1 px-3.5 py-2 rounded-full text-xs font-medium bg-[#f2f2f7] dark:bg-[#2c2c2e] text-[#1c1c1e] dark:text-white"
            >
              <ChevronLeft className="w-3.5 h-3.5" />
              上一题
            </button>
          ) : (
            <span className="text-[11px] text-[#8e8e93]">随机热身</span>
          )}

          {onOpenScratchpad && (
            <button
              type="button"
              onClick={onOpenScratchpad}
              className="ios-btn inline-flex items-center gap-1 px-3 py-2 rounded-full text-xs font-medium bg-[#007aff]/10 dark:bg-[#0a84ff]/15 text-[#007aff] dark:text-[#0a84ff]"
            >
              <PenLine className="w-3.5 h-3.5" />
              草稿纸
            </button>
          )}

          <button
            type="button"
            onClick={() => handleNext(true)}
            className="ios-btn inline-flex items-center gap-1 px-4 py-2 rounded-full text-xs font-semibold bg-[#007aff] dark:bg-[#0a84ff] text-white"
          >
            {mode === 'infinite' ? '再来一题' : '下一题'}
            <ChevronRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    </div>
  );
};
