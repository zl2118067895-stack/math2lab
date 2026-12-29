import React, { useMemo, useState } from 'react';
import {
  Calendar,
  Check,
  CheckCircle2,
  Coffee,
  Edit3,
  Pause,
  Play,
  RotateCcw,
  Target,
  Timer,
  X,
} from 'lucide-react';
import { formatTimerClock, useStudyTimer } from '../contexts/StudyTimerContext';

interface StudyFocusWidgetProps {
  todayActions: number;
  todayPomodoros: number;
}

const FOCUS_PRESETS = [15, 25, 45];
const TARGET_PRESETS = [5, 10, 15, 20];

function computeDaysUntil(dateStr: string): number {
  const parts = dateStr.split('-').map(Number);
  if (parts.length !== 3 || parts.some((n) => Number.isNaN(n))) return 0;
  const target = new Date(parts[0], parts[1] - 1, parts[2]);
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  return Math.round((target.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
}

export const StudyFocusWidget: React.FC<StudyFocusWidgetProps> = ({
  todayActions,
  todayPomodoros,
}) => {
  const {
    goal,
    updateGoal,
    mode,
    secondsLeft,
    running,
    justFinished,
    dismissFinished,
    toggle,
    reset,
    switchMode,
    selectFocusMinutes,
  } = useStudyTimer();

  const [editingGoal, setEditingGoal] = useState(false);
  const [draftTitle, setDraftTitle] = useState(goal.examTitle);
  const [draftDate, setDraftDate] = useState(goal.examDate);
  const [draftTarget, setDraftTarget] = useState(String(goal.dailyTarget));

  const daysLeft = useMemo(() => computeDaysUntil(goal.examDate), [goal.examDate]);
  const targetRatio = Math.min(100, Math.round((todayActions / Math.max(1, goal.dailyTarget)) * 100));
  const goalReached = todayActions >= goal.dailyTarget;

  const openEditor = () => {
    setDraftTitle(goal.examTitle);
    setDraftDate(goal.examDate);
    setDraftTarget(String(goal.dailyTarget));
    setEditingGoal(true);
  };

  const handleSaveEditor = async (e: React.FormEvent) => {
    e.preventDefault();
    const parsedTarget = Math.max(1, Math.min(200, parseInt(draftTarget, 10) || 10));
    await updateGoal({
      examTitle: draftTitle.trim() || '考研数学二初试',
      examDate: draftDate || goal.examDate,
      dailyTarget: parsedTarget,
    });
    setEditingGoal(false);
  };

  return (
    <section className="space-y-3">
      {justFinished && (
        <div className="rounded-xl border border-emerald-200 dark:border-emerald-800/60 bg-emerald-50 dark:bg-emerald-950/35 px-4 py-2.5 flex items-center justify-between gap-3 text-xs sm:text-sm text-emerald-800 dark:text-emerald-200">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
            <span>
              {justFinished === 'focus'
                ? '刚完成 1 个番茄专注块！已自动计入今日记录，起来活动 5 分钟吧。'
                : '休息结束，状态回满！准备好开始下一段 25 分钟专注了吗？'}
            </span>
          </div>
          <button
            type="button"
            onClick={dismissFinished}
            className="p-1 rounded-md hover:bg-emerald-200/50 dark:hover:bg-emerald-900/50 shrink-0"
            aria-label="关闭提醒"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-3 gap-3 sm:gap-4">
        {/* 1. Exam Countdown Card */}
        <div className="rounded-xl border border-[#eae9e5] dark:border-[#2e2e2c] bg-[#fbfaf8] dark:bg-[#202020] p-4 flex flex-col justify-between gap-3">
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#787774] dark:text-[#9b9a97]">
              <Calendar className="w-3.5 h-3.5 text-blue-500" />
              考研倒计时
            </span>
            <button
              type="button"
              onClick={openEditor}
              className="inline-flex items-center gap-1 text-[11px] px-2 py-0.5 rounded-md text-[#5c5a54] dark:text-[#b4b3ae] hover:bg-[#ecebe7] dark:hover:bg-[#2e2e2c] transition"
            >
              <Edit3 className="w-3 h-3" />
              设置日期
            </button>
          </div>

          <div className="space-y-1">
            <div className="text-xs font-medium text-[#4a4842] dark:text-[#cfceca] truncate">
              {goal.examTitle}
            </div>
            <div className="flex items-baseline gap-1.5">
              {daysLeft > 0 ? (
                <>
                  <span className="text-xs text-[#787774]">还有</span>
                  <span className="text-3xl font-bold tracking-tight tabular-nums text-[#1f1f1d] dark:text-white">
                    {daysLeft}
                  </span>
                  <span className="text-xs text-[#787774]">天</span>
                </>
              ) : daysLeft === 0 ? (
                <span className="text-xl font-bold text-emerald-600 dark:text-emerald-400">
                  今天初试，沉着必胜！
                </span>
              ) : (
                <span className="text-base font-semibold text-[#5c5a54] dark:text-[#c7c6c1]">
                  目标日已过 {Math.abs(daysLeft)} 天（可点右上角更新）
                </span>
              )}
            </div>
          </div>

          <div className="text-[11px] text-[#787774] dark:text-[#9b9a97] flex items-center justify-between">
            <span>目标日：{goal.examDate}</span>
            <span>自动云同步</span>
          </div>
        </div>

        {/* 2. Daily Micro-Goal Card */}
        <div className="rounded-xl border border-[#eae9e5] dark:border-[#2e2e2c] bg-[#fbfaf8] dark:bg-[#202020] p-4 flex flex-col justify-between gap-3">
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#787774] dark:text-[#9b9a97]">
              <Target className="w-3.5 h-3.5 text-emerald-500" />
              今日小目标
            </span>
            {goalReached ? (
              <span className="inline-flex items-center gap-1 text-[11px] font-semibold px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300">
                <Check className="w-3 h-3" />
                今日已达标
              </span>
            ) : (
              <span className="text-[11px] text-[#787774] dark:text-[#9b9a97]">
                还差 {Math.max(0, goal.dailyTarget - todayActions)} 项
              </span>
            )}
          </div>

          <div className="space-y-2">
            <div className="flex items-baseline justify-between">
              <div className="flex items-baseline gap-1">
                <span className="text-2xl font-bold tabular-nums text-[#1f1f1d] dark:text-white">
                  {todayActions}
                </span>
                <span className="text-xs text-[#787774]">/ {goal.dailyTarget} 次刷题或复习</span>
              </div>
              <span className="text-xs font-semibold tabular-nums text-emerald-600 dark:text-emerald-400">
                {targetRatio}%
              </span>
            </div>

            <div className="h-2 rounded-full bg-[#e9e8e4] dark:bg-[#2e2e2c] overflow-hidden">
              <div
                className={`h-full rounded-full transition-all duration-300 ${
                  goalReached ? 'bg-emerald-500' : 'bg-blue-500'
                }`}
                style={{ width: `${targetRatio}%` }}
              />
            </div>
          </div>

          <div className="flex items-center justify-between gap-1.5">
            <span className="text-[11px] text-[#787774] dark:text-[#9b9a97] shrink-0">
              每日门槛：
            </span>
            <div className="flex items-center gap-1">
              {TARGET_PRESETS.map((n) => (
                <button
                  key={n}
                  type="button"
                  onClick={() => updateGoal({ dailyTarget: n })}
                  className={`px-2 py-0.5 rounded text-[11px] font-medium transition ${
                    goal.dailyTarget === n
                      ? 'bg-[#1f1f1d] dark:bg-white text-white dark:text-[#191919]'
                      : 'bg-[#efeee9] dark:bg-[#2c2c2a] text-[#5c5a54] dark:text-[#b8b7b2] hover:bg-[#e5e4df] dark:hover:bg-[#363633]'
                  }`}
                >
                  {n}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* 3. Pomodoro Focus Clock Card */}
        <div
          className={`rounded-xl border p-4 flex flex-col justify-between gap-3 transition ${
            running
              ? mode === 'focus'
                ? 'border-blue-300 dark:border-blue-800/80 bg-blue-50/40 dark:bg-blue-950/20'
                : 'border-emerald-300 dark:border-emerald-800/80 bg-emerald-50/40 dark:bg-emerald-950/20'
              : 'border-[#eae9e5] dark:border-[#2e2e2c] bg-[#fbfaf8] dark:bg-[#202020]'
          }`}
        >
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#787774] dark:text-[#9b9a97]">
              {mode === 'focus' ? (
                <Timer className="w-3.5 h-3.5 text-rose-500" />
              ) : (
                <Coffee className="w-3.5 h-3.5 text-emerald-500" />
              )}
              番茄专注钟
            </span>
            <div className="inline-flex rounded-lg bg-[#efeee9] dark:bg-[#2a2a28] p-0.5 text-[11px]">
              <button
                type="button"
                onClick={() => switchMode('focus')}
                className={`px-2 py-0.5 rounded-md font-medium transition ${
                  mode === 'focus'
                    ? 'bg-white dark:bg-[#3a3a37] text-[#1f1f1d] dark:text-white shadow-2xs'
                    : 'text-[#787774]'
                }`}
              >
                专注
              </button>
              <button
                type="button"
                onClick={() => switchMode('break')}
                className={`px-2 py-0.5 rounded-md font-medium transition ${
                  mode === 'break'
                    ? 'bg-white dark:bg-[#3a3a37] text-emerald-700 dark:text-emerald-300 shadow-2xs'
                    : 'text-[#787774]'
                }`}
              >
                休 5 分
              </button>
            </div>
          </div>

          <div className="flex items-center justify-between gap-2">
            <div className="text-3xl font-bold tracking-tight tabular-nums text-[#1f1f1d] dark:text-white">
              {formatTimerClock(secondsLeft)}
            </div>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={toggle}
                className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-semibold transition ${
                  running
                    ? 'bg-amber-500 hover:bg-amber-600 text-white'
                    : 'bg-[#1f1f1d] dark:bg-white text-white dark:text-[#191919] hover:opacity-90'
                }`}
              >
                {running ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                {running ? '暂停' : '开始'}
              </button>
              <button
                type="button"
                onClick={reset}
                className="p-1.5 rounded-lg border border-[#e5e4df] dark:border-[#343432] bg-white dark:bg-[#262624] text-[#5c5a54] dark:text-[#c7c6c1] hover:bg-[#f1f0ec] dark:hover:bg-[#323230]"
                title="重置计时器"
                aria-label="重置计时器"
              >
                <RotateCcw className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] text-[#787774] dark:text-[#9b9a97]">
              今日番茄：<strong className="text-[#1f1f1d] dark:text-white">{todayPomodoros}</strong> 个
            </span>
            <div className="flex items-center gap-1">
              {FOCUS_PRESETS.map((m) => (
                <button
                  key={m}
                  type="button"
                  disabled={running}
                  onClick={() => selectFocusMinutes(m)}
                  className={`px-1.5 py-0.5 rounded text-[11px] font-medium transition disabled:opacity-40 ${
                    goal.pomodoroMinutes === m && mode === 'focus'
                      ? 'bg-rose-600 text-white'
                      : 'bg-[#efeee9] dark:bg-[#2c2c2a] text-[#5c5a54] dark:text-[#b8b7b2] hover:bg-[#e5e4df] dark:hover:bg-[#363633]'
                  }`}
                >
                  {m}m
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Inline Countdown & Daily Goal Editor */}
      {editingGoal && (
        <form
          onSubmit={handleSaveEditor}
          className="rounded-xl border border-blue-200 dark:border-blue-900/60 bg-white dark:bg-[#202020] p-4 grid grid-cols-1 sm:grid-cols-4 gap-3 items-end"
        >
          <div className="space-y-1">
            <label className="block text-[11px] font-medium text-[#787774]">
              目标名称
            </label>
            <input
              type="text"
              value={draftTitle}
              onChange={(e) => setDraftTitle(e.target.value)}
              placeholder="例如：27考研数二初试"
              className="w-full px-2.5 py-1.5 rounded-lg text-xs border border-[#e5e4df] dark:border-[#343432] bg-[#fbfaf8] dark:bg-[#191919] focus:outline-none focus:ring-1 focus:ring-blue-500"
            />
          </div>
          <div className="space-y-1">
            <label className="block text-[11px] font-medium text-[#787774]">
              考试日期
            </label>
            <input
              type="date"
              value={draftDate}
              onChange={(e) => setDraftDate(e.target.value)}
              className="w-full px-2.5 py-1.5 rounded-lg text-xs border border-[#e5e4df] dark:border-[#343432] bg-[#fbfaf8] dark:bg-[#191919] focus:outline-none focus:ring-1 focus:ring-blue-500"
            />
          </div>
          <div className="space-y-1">
            <label className="block text-[11px] font-medium text-[#787774]">
              每日刷题/复习目标
            </label>
            <input
              type="number"
              min={1}
              max={200}
              value={draftTarget}
              onChange={(e) => setDraftTarget(e.target.value)}
              className="w-full px-2.5 py-1.5 rounded-lg text-xs border border-[#e5e4df] dark:border-[#343432] bg-[#fbfaf8] dark:bg-[#191919] focus:outline-none focus:ring-1 focus:ring-blue-500"
            />
          </div>
          <div className="flex items-center gap-2">
            <button
              type="submit"
              className="flex-1 px-3 py-1.5 rounded-lg text-xs font-semibold bg-blue-600 text-white hover:bg-blue-700 transition"
            >
              保存设置
            </button>
            <button
              type="button"
              onClick={() => setEditingGoal(false)}
              className="px-3 py-1.5 rounded-lg text-xs border border-[#e5e4df] dark:border-[#343432] text-[#5c5a54] dark:text-[#c7c6c1]"
            >
              取消
            </button>
          </div>
        </form>
      )}
    </section>
  );
};
