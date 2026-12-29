import React, { useMemo, useState } from 'react';
import {
  Calendar,
  Check,
  CheckCircle2,
  Coffee,
  Pause,
  Play,
  RotateCcw,
  SlidersHorizontal,
  Target,
  Timer,
  X,
} from 'lucide-react';
import { formatTimerClock, useStudyTimer } from '../contexts/StudyTimerContext';
import { IosSegmentedControl } from './IosSegmentedControl';
import { showIosToast } from './IosToast';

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
    setEditingGoal((v) => !v);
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
    showIosToast('考研倒计时与目标已保存', 'success');
  };

  return (
    <section className="space-y-3">
      {justFinished && (
        <div className="ios-card px-4 py-3 flex items-center justify-between gap-3 text-xs sm:text-sm bg-[#34c759]/12 dark:bg-[#30d158]/15 border-[#34c759]/25 text-[#1b7a32] dark:text-[#63e683]">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>
              {justFinished === 'focus'
                ? '完成 1 个专注番茄！休息 5 分钟再继续。'
                : '休息结束，准备好开始下一轮专注了吗？'}
            </span>
          </div>
          <button
            type="button"
            onClick={dismissFinished}
            className="ios-press p-1 rounded-full hover:bg-black/[0.06] dark:hover:bg-white/[0.1] shrink-0"
            aria-label="关闭提醒"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
        {/* Widget 1: Exam Countdown */}
        <div className="ios-card p-4 flex flex-col justify-between gap-3">
          <div className="flex items-center justify-between">
            <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#8e8e93]">
              <Calendar className="w-3.5 h-3.5 text-[#007aff] dark:text-[#0a84ff]" />
              倒计时
            </span>
            <button
              type="button"
              onClick={openEditor}
              className="ios-press inline-flex items-center gap-1 text-[11px] font-medium px-2 py-0.5 rounded-full text-[#007aff] dark:text-[#0a84ff] bg-[#007aff]/10 dark:bg-[#0a84ff]/15"
            >
              <SlidersHorizontal className="w-2.5 h-2.5" />
              设置日期
            </button>
          </div>

          <div className="space-y-0.5">
            <div className="text-xs text-[#636366] dark:text-[#aeaeb2] truncate">
              {goal.examTitle}
            </div>
            <div className="flex items-baseline gap-1">
              {daysLeft > 0 ? (
                <>
                  <span className="text-[32px] font-bold tracking-tight tabular-nums leading-none text-[#1c1c1e] dark:text-white">
                    {daysLeft}
                  </span>
                  <span className="text-xs font-medium text-[#8e8e93]">天</span>
                </>
              ) : daysLeft === 0 ? (
                <span className="text-lg font-bold text-[#34c759]">今天上考场，加油！</span>
              ) : (
                <span className="text-sm font-semibold text-[#8e8e93]">
                  已过 {Math.abs(daysLeft)} 天
                </span>
              )}
            </div>
          </div>

          <div className="text-[11px] text-[#8e8e93] tabular-nums">
            目标日 {goal.examDate}
          </div>
        </div>

        {/* Widget 2: Daily Target */}
        <div className="ios-card p-4 flex flex-col justify-between gap-3">
          <div className="flex items-center justify-between">
            <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#8e8e93]">
              <Target className="w-3.5 h-3.5 text-[#34c759] dark:text-[#30d158]" />
              今日目标
            </span>
            {goalReached ? (
              <span className="inline-flex items-center gap-1 text-[11px] font-semibold px-2 py-0.5 rounded-full bg-[#34c759]/14 text-[#248a3d] dark:text-[#30d158]">
                <Check className="w-3 h-3" />
                已达标
              </span>
            ) : (
              <span className="text-[11px] font-medium tabular-nums text-[#8e8e93]">
                {targetRatio}%
              </span>
            )}
          </div>

          <div className="space-y-2">
            <div className="flex items-baseline gap-1">
              <span className="text-[30px] font-bold tracking-tight tabular-nums leading-none text-[#1c1c1e] dark:text-white">
                {todayActions}
              </span>
              <span className="text-xs text-[#8e8e93]">/ {goal.dailyTarget} 次刷题或复习</span>
            </div>

            <div className="h-2 rounded-full bg-black/[0.06] dark:bg-white/[0.1] overflow-hidden">
              <div
                className={`h-full rounded-full transition-all duration-300 ${
                  goalReached ? 'bg-[#34c759]' : 'bg-[#007aff] dark:bg-[#0a84ff]'
                }`}
                style={{ width: `${targetRatio}%` }}
              />
            </div>
          </div>

          <div className="flex items-center justify-between">
            <span className="text-[11px] text-[#8e8e93]">每日目标</span>
            <div className="ios-segment">
              {TARGET_PRESETS.map((n) => (
                <button
                  key={n}
                  type="button"
                  onClick={async () => {
                    await updateGoal({ dailyTarget: n });
                    showIosToast(`今日目标已设为 ${n} 次`, 'success');
                  }}
                  className={`ios-segment-item px-2 py-0.5 text-[11px] font-medium tabular-nums ${
                    goal.dailyTarget === n
                      ? 'ios-segment-active'
                      : 'text-[#636366] dark:text-[#aeaeb2]'
                  }`}
                >
                  {n}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Widget 3: Pomodoro Focus */}
        <div
          className={`ios-card p-4 flex flex-col justify-between gap-3 transition-colors ${
            running
              ? mode === 'focus'
                ? 'ring-2 ring-[#007aff]/35 dark:ring-[#0a84ff]/45'
                : 'ring-2 ring-[#34c759]/35 dark:ring-[#30d158]/45'
              : ''
          }`}
        >
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#8e8e93]">
              {mode === 'focus' ? (
                <Timer className="w-3.5 h-3.5 text-[#ff3b30] dark:text-[#ff453a]" />
              ) : (
                <Coffee className="w-3.5 h-3.5 text-[#34c759] dark:text-[#30d158]" />
              )}
              番茄专注
            </span>
            <IosSegmentedControl
              size="sm"
              className="w-28"
              value={mode}
              onChange={(next) => {
                switchMode(next);
                showIosToast(next === 'focus' ? '切回专注模式' : '切至 5 分钟休息', 'timer');
              }}
              options={[
                { value: 'focus', label: '专注' },
                { value: 'break', label: '休 5 分' },
              ]}
            />
          </div>

          <div className="flex items-center justify-between gap-2">
            <div className="text-[32px] font-bold tracking-tight tabular-nums leading-none text-[#1c1c1e] dark:text-white">
              {formatTimerClock(secondsLeft)}
            </div>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => {
                  const willRun = !running;
                  toggle();
                  showIosToast(
                    willRun
                      ? mode === 'focus'
                        ? `开始专注（${goal.pomodoroMinutes} 分钟）`
                        : '开始 5 分钟休息'
                      : '番茄钟已暂停',
                    'timer'
                  );
                }}
                className={`ios-btn inline-flex items-center gap-1 px-3.5 py-1.5 rounded-full text-xs font-semibold text-white transition ${
                  running
                    ? 'bg-[#ff9500] dark:bg-[#ff9f0a]'
                    : 'bg-[#007aff] dark:bg-[#0a84ff]'
                }`}
              >
                {running ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                {running ? '暂停' : '开始'}
              </button>
              <button
                type="button"
                onClick={() => {
                  reset();
                  showIosToast('计时器已重置', 'info');
                }}
                className="ios-btn p-2 rounded-full bg-black/[0.06] dark:bg-white/[0.1] text-[#636366] dark:text-[#aeaeb2]"
                title="重置计时器"
                aria-label="重置计时器"
              >
                <RotateCcw className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] text-[#8e8e93]">
              今日 <strong className="text-[#1c1c1e] dark:text-white tabular-nums">{todayPomodoros}</strong> 个番茄
            </span>
            <div className="ios-segment">
              {FOCUS_PRESETS.map((m) => (
                <button
                  key={m}
                  type="button"
                  disabled={running}
                  onClick={() => selectFocusMinutes(m)}
                  className={`ios-segment-item px-2 py-0.5 text-[11px] font-medium tabular-nums disabled:opacity-40 ${
                    goal.pomodoroMinutes === m && mode === 'focus'
                      ? 'ios-segment-active'
                      : 'text-[#636366] dark:text-[#aeaeb2]'
                  }`}
                >
                  {m}m
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Clean inline iOS sheet editor */}
      {editingGoal && (
        <form
          onSubmit={handleSaveEditor}
          className="ios-card ios-reveal p-4 grid grid-cols-1 sm:grid-cols-4 gap-3 items-end"
        >
          <div className="space-y-1">
            <label className="block text-[11px] font-medium text-[#8e8e93]">目标名称</label>
            <input
              type="text"
              value={draftTitle}
              onChange={(e) => setDraftTitle(e.target.value)}
              placeholder="例如：27考研数二初试"
              className="w-full px-3 py-2 rounded-xl text-xs bg-[#f2f2f7] dark:bg-[#2c2c2e] border-0 focus:outline-none focus:ring-2 focus:ring-[#007aff]/40"
            />
          </div>
          <div className="space-y-1">
            <label className="block text-[11px] font-medium text-[#8e8e93]">考试日期</label>
            <input
              type="date"
              value={draftDate}
              onChange={(e) => setDraftDate(e.target.value)}
              className="w-full px-3 py-2 rounded-xl text-xs bg-[#f2f2f7] dark:bg-[#2c2c2e] border-0 focus:outline-none focus:ring-2 focus:ring-[#007aff]/40"
            />
          </div>
          <div className="space-y-1">
            <label className="block text-[11px] font-medium text-[#8e8e93]">每日刷题/复习目标</label>
            <input
              type="number"
              min={1}
              max={200}
              value={draftTarget}
              onChange={(e) => setDraftTarget(e.target.value)}
              className="w-full px-3 py-2 rounded-xl text-xs bg-[#f2f2f7] dark:bg-[#2c2c2e] border-0 focus:outline-none focus:ring-2 focus:ring-[#007aff]/40"
            />
          </div>
          <div className="flex items-center gap-2">
            <button
              type="submit"
              className="ios-press flex-1 px-3 py-2 rounded-xl text-xs font-semibold bg-[#007aff] dark:bg-[#0a84ff] text-white"
            >
              保存设置
            </button>
            <button
              type="button"
              onClick={() => setEditingGoal(false)}
              className="ios-press px-3 py-2 rounded-xl text-xs font-medium bg-black/[0.06] dark:bg-white/[0.1] text-[#3a3a3c] dark:text-[#d1d1d6]"
            >
              取消
            </button>
          </div>
        </form>
      )}
    </section>
  );
};
