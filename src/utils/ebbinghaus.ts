export const EBBINGHAUS_INTERVALS = [1, 2, 4, 7, 15] as const;

export function addDaysIso(baseDate: Date, days: number): string {
  const d = new Date(baseDate.getTime());
  d.setDate(d.getDate() + days);
  return d.toISOString();
}

export function getNextReviewIso(stage: number, from: Date = new Date()): string {
  const clamped = Math.max(0, Math.min(stage, EBBINGHAUS_INTERVALS.length - 1));
  return addDaysIso(from, EBBINGHAUS_INTERVALS[clamped]);
}

export function isDueForReview(nextReviewAt: string, now: Date = new Date()): boolean {
  return new Date(nextReviewAt).getTime() <= now.getTime();
}

export function getTodayDateKey(date: Date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function formatRelativeDue(nextReviewAt: string, now: Date = new Date()): string {
  const diffMs = new Date(nextReviewAt).getTime() - now.getTime();
  const diffHours = Math.round(diffMs / (1000 * 60 * 60));
  if (diffHours <= 0) {
    const overdueDays = Math.floor(Math.abs(diffHours) / 24);
    if (overdueDays === 0) return '今日待复习';
    return `已逾期 ${overdueDays} 天`;
  }
  const days = Math.ceil(diffHours / 24);
  if (days <= 1) return '明天复习';
  return `${days} 天后复习`;
}

export function getStageLabel(stage: number): string {
  if (stage >= EBBINGHAUS_INTERVALS.length) return '已完成 5 轮巩固';
  const days = EBBINGHAUS_INTERVALS[Math.max(0, stage)];
  return `第 ${stage + 1}/5 轮（间隔 ${days} 天）`;
}
