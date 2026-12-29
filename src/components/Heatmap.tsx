import React, { useMemo } from 'react';
import type { DailyActivityRecord } from '../types';
import { getTodayDateKey } from '../utils/ebbinghaus';

interface HeatmapProps {
  records: DailyActivityRecord[];
  weeks?: number;
}

export const Heatmap: React.FC<HeatmapProps> = ({ records, weeks = 12 }) => {
  const { grid, totalActions } = useMemo(() => {
    const map = new Map<string, number>();
    for (const r of records) {
      map.set(
        r.date,
        r.questionsAnswered + r.mistakesReviewed + r.flashcardsReviewed + (r.pomodorosCompleted ?? 0)
      );
    }

    const today = new Date();
    const totalDays = weeks * 7;
    const start = new Date(today);
    start.setDate(today.getDate() - totalDays + 1);

    const cols: { date: string; count: number; isToday: boolean }[][] = [];
    const todayKey = getTodayDateKey(today);
    let sum = 0;

    for (let w = 0; w < weeks; w++) {
      const col: { date: string; count: number; isToday: boolean }[] = [];
      for (let d = 0; d < 7; d++) {
        const cur = new Date(start);
        cur.setDate(start.getDate() + w * 7 + d);
        const key = getTodayDateKey(cur);
        const count = map.get(key) ?? 0;
        sum += count;
        col.push({ date: key, count, isToday: key === todayKey });
      }
      cols.push(col);
    }
    return { grid: cols, totalActions: sum };
  }, [records, weeks]);

  const getCellColor = (count: number) => {
    if (count === 0) return 'bg-[#efeee9] dark:bg-[#2a2a28]';
    if (count <= 2) return 'bg-emerald-200 dark:bg-emerald-900/70';
    if (count <= 5) return 'bg-emerald-400 dark:bg-emerald-700';
    if (count <= 10) return 'bg-emerald-500 dark:bg-emerald-500';
    return 'bg-emerald-600 dark:bg-emerald-400';
  };

  return (
    <div className="space-y-2.5">
      <div className="flex items-center justify-between text-xs text-[#787774] dark:text-[#9b9a97]">
        <span>近 {weeks} 周学习热力图（累计 {totalActions} 次有效刷题/复习）</span>
        <div className="flex items-center gap-1">
          <span>少</span>
          {[0, 2, 5, 10, 15].map((n) => (
            <span key={n} className={`w-2.5 h-2.5 rounded-[3px] ${getCellColor(n)}`} />
          ))}
          <span>多</span>
        </div>
      </div>

      <div className="overflow-x-auto pb-1">
        <div className="inline-flex gap-1.5 min-w-full justify-between sm:justify-start">
          {grid.map((col, wIdx) => (
            <div key={wIdx} className="flex flex-col gap-1.5">
              {col.map((cell) => (
                <div
                  key={cell.date}
                  title={`${cell.date}：${cell.count} 次学习动作`}
                  className={`w-3.5 h-3.5 sm:w-4 sm:h-4 rounded-[3px] transition-colors ${getCellColor(cell.count)} ${
                    cell.isToday ? 'ring-1.5 ring-blue-500 dark:ring-blue-400' : ''
                  }`}
                />
              ))}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
