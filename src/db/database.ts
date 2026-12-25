import Dexie, { type Table } from 'dexie';
import type {
  AiConfig,
  AttemptRecord,
  CustomNoteRecord,
  CustomQuestionRecord,
  CustomVideoRecord,
  DailyActivityRecord,
  FlashcardRecord,
  GistConfig,
  MistakeRecord,
  MistakeTag,
  ModuleId,
  SettingRecord,
  ThemeMode,
  TopicProgressRecord,
  VideoProgressRecord,
} from '../types';
import { EBBINGHAUS_INTERVALS, getNextReviewIso, getTodayDateKey } from '../utils/ebbinghaus';

class Math2LabDB extends Dexie {
  topicProgress!: Table<TopicProgressRecord, string>;
  attempts!: Table<AttemptRecord, number>;
  mistakes!: Table<MistakeRecord, string>;
  flashcards!: Table<FlashcardRecord, string>;
  customNotes!: Table<CustomNoteRecord, string>;
  customQuestions!: Table<CustomQuestionRecord, string>;
  dailyActivity!: Table<DailyActivityRecord, string>;
  settings!: Table<SettingRecord, string>;
  videoProgress!: Table<VideoProgressRecord, string>;
  customVideos!: Table<CustomVideoRecord, string>;

  constructor() {
    super('Math2LabDB');
    this.version(1).stores({
      topicProgress: 'topicId, moduleId, completed, updatedAt',
      attempts: '++id, questionId, moduleId, topicId, isCorrect, attemptedAt',
      mistakes: 'questionId, moduleId, resolved, nextReviewAt, createdAt',
      flashcards: 'formulaId, moduleId, nextReviewAt, addedAt',
      customNotes: 'id, moduleId, updatedAt, createdAt',
      customQuestions: 'id, moduleId, topicId, difficulty, createdAt',
      dailyActivity: 'date',
      settings: 'key',
    });
    this.version(2).stores({
      topicProgress: 'topicId, moduleId, completed, updatedAt',
      attempts: '++id, questionId, moduleId, topicId, isCorrect, attemptedAt',
      mistakes: 'questionId, moduleId, resolved, nextReviewAt, createdAt',
      flashcards: 'formulaId, moduleId, nextReviewAt, addedAt',
      customNotes: 'id, moduleId, updatedAt, createdAt',
      customQuestions: 'id, moduleId, topicId, difficulty, createdAt',
      dailyActivity: 'date',
      settings: 'key',
      videoProgress: 'videoId, moduleId, watched, updatedAt',
      customVideos: 'id, moduleId, createdAt',
    });
  }
}

export const db = new Math2LabDB();

let mutationHook: (() => void) | null = null;
export function registerMutationHook(fn: () => void): void {
  mutationHook = fn;
}
export function notifyLocalChange(): void {
  mutationHook?.();
}

export async function recordDailyDelta(delta: {
  questionsAnswered?: number;
  correctCount?: number;
  mistakesReviewed?: number;
  flashcardsReviewed?: number;
}): Promise<void> {
  const date = getTodayDateKey();
  const existing = await db.dailyActivity.get(date);
  if (existing) {
    await db.dailyActivity.put({
      date,
      questionsAnswered: existing.questionsAnswered + (delta.questionsAnswered ?? 0),
      correctCount: existing.correctCount + (delta.correctCount ?? 0),
      mistakesReviewed: existing.mistakesReviewed + (delta.mistakesReviewed ?? 0),
      flashcardsReviewed: existing.flashcardsReviewed + (delta.flashcardsReviewed ?? 0),
    });
  } else {
    await db.dailyActivity.put({
      date,
      questionsAnswered: delta.questionsAnswered ?? 0,
      correctCount: delta.correctCount ?? 0,
      mistakesReviewed: delta.mistakesReviewed ?? 0,
      flashcardsReviewed: delta.flashcardsReviewed ?? 0,
    });
  }
  notifyLocalChange();
}

export async function recordQuestionAttempt(params: {
  questionId: string;
  moduleId: ModuleId;
  topicId: string;
  isCorrect: boolean;
  tags?: MistakeTag[];
}): Promise<void> {
  const now = new Date();
  const nowIso = now.toISOString();

  await db.attempts.add({
    questionId: params.questionId,
    moduleId: params.moduleId,
    topicId: params.topicId,
    isCorrect: params.isCorrect,
    attemptedAt: nowIso,
  });

  await recordDailyDelta({
    questionsAnswered: 1,
    correctCount: params.isCorrect ? 1 : 0,
  });

  if (!params.isCorrect) {
    const existing = await db.mistakes.get(params.questionId);
    if (existing) {
      const mergedTags = Array.from(new Set([...existing.tags, ...(params.tags ?? [])]));
      await db.mistakes.put({
        ...existing,
        tags: mergedTags,
        wrongCount: existing.wrongCount + 1,
        reviewStage: 0,
        nextReviewAt: getNextReviewIso(0, now),
        resolved: false,
      });
    } else {
      await db.mistakes.put({
        questionId: params.questionId,
        moduleId: params.moduleId,
        tags: params.tags ?? [],
        userNote: '',
        wrongCount: 1,
        reviewStage: 0,
        nextReviewAt: getNextReviewIso(0, now),
        resolved: false,
        createdAt: nowIso,
      });
    }
  }
}

export async function reviewMistake(questionId: string, mastered: boolean): Promise<void> {
  const existing = await db.mistakes.get(questionId);
  if (!existing) return;
  const now = new Date();
  const nowIso = now.toISOString();

  await recordDailyDelta({ mistakesReviewed: 1 });

  if (mastered) {
    const nextStage = existing.reviewStage + 1;
    const isResolved = nextStage >= EBBINGHAUS_INTERVALS.length;
    await db.mistakes.put({
      ...existing,
      reviewStage: nextStage,
      resolved: isResolved,
      lastReviewedAt: nowIso,
      nextReviewAt: isResolved ? getNextReviewIso(EBBINGHAUS_INTERVALS.length - 1, now) : getNextReviewIso(nextStage, now),
    });
  } else {
    await db.mistakes.put({
      ...existing,
      wrongCount: existing.wrongCount + 1,
      reviewStage: 0,
      resolved: false,
      lastReviewedAt: nowIso,
      nextReviewAt: getNextReviewIso(0, now),
    });
  }
}

export async function updateMistakeMeta(
  questionId: string,
  updates: { tags?: MistakeTag[]; userNote?: string; resolved?: boolean }
): Promise<void> {
  const existing = await db.mistakes.get(questionId);
  if (!existing) return;
  await db.mistakes.put({
    ...existing,
    ...updates,
  });
  notifyLocalChange();
}

export async function toggleFlashcard(formulaId: string, moduleId: ModuleId): Promise<boolean> {
  const existing = await db.flashcards.get(formulaId);
  if (existing) {
    await db.flashcards.delete(formulaId);
    notifyLocalChange();
    return false;
  }
  const now = new Date();
  await db.flashcards.put({
    formulaId,
    moduleId,
    reviewStage: 0,
    reviewCount: 0,
    nextReviewAt: now.toISOString(),
    addedAt: now.toISOString(),
  });
  notifyLocalChange();
  return true;
}

export async function rateFlashcard(
  formulaId: string,
  rating: 'again' | 'fuzzy' | 'easy'
): Promise<void> {
  const existing = await db.flashcards.get(formulaId);
  if (!existing) return;
  const now = new Date();
  let nextStage = existing.reviewStage;
  if (rating === 'again') nextStage = 0;
  else if (rating === 'fuzzy') nextStage = Math.max(0, existing.reviewStage);
  else nextStage = Math.min(EBBINGHAUS_INTERVALS.length - 1, existing.reviewStage + 1);

  await db.flashcards.put({
    ...existing,
    reviewStage: nextStage,
    reviewCount: existing.reviewCount + 1,
    lastReviewedAt: now.toISOString(),
    nextReviewAt: getNextReviewIso(nextStage, now),
  });

  await recordDailyDelta({ flashcardsReviewed: 1 });
}

export async function toggleVideoWatched(videoId: string, moduleId: ModuleId): Promise<boolean> {
  const existing = await db.videoProgress.get(videoId);
  const nowIso = new Date().toISOString();
  const nextWatched = !(existing?.watched ?? false);
  await db.videoProgress.put({
    videoId,
    moduleId,
    watched: nextWatched,
    note: existing?.note ?? '',
    watchedAt: nextWatched ? nowIso : existing?.watchedAt,
    updatedAt: nowIso,
  });
  notifyLocalChange();
  return nextWatched;
}

export async function saveVideoNote(videoId: string, moduleId: ModuleId, note: string): Promise<void> {
  const existing = await db.videoProgress.get(videoId);
  const nowIso = new Date().toISOString();
  await db.videoProgress.put({
    videoId,
    moduleId,
    watched: existing?.watched ?? false,
    note,
    watchedAt: existing?.watchedAt,
    updatedAt: nowIso,
  });
  notifyLocalChange();
}

export async function setTopicProgress(
  topicId: string,
  moduleId: ModuleId,
  confidence: 0 | 1 | 2 | 3
): Promise<void> {
  await db.topicProgress.put({
    topicId,
    moduleId,
    completed: confidence >= 2,
    confidence,
    updatedAt: new Date().toISOString(),
  });
  notifyLocalChange();
}

const LS_SETTING_PREFIX = 'math2lab:setting:';

export function getSettingSync<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(`${LS_SETTING_PREFIX}${key}`);
    if (raw) return JSON.parse(raw) as T;
  } catch {
    // Ignore storage read errors
  }
  return fallback;
}

export function setSettingSync<T>(key: string, value: T): void {
  try {
    localStorage.setItem(`${LS_SETTING_PREFIX}${key}`, JSON.stringify(value));
  } catch {
    // Ignore storage write errors (e.g. private browsing quota)
  }
}

export async function getSetting<T>(key: string, fallback: T): Promise<T> {
  let lsValue: T | undefined;
  try {
    const raw = localStorage.getItem(`${LS_SETTING_PREFIX}${key}`);
    if (raw) lsValue = JSON.parse(raw) as T;
  } catch {
    // Ignore localStorage parse errors
  }

  try {
    const rec = await db.settings.get(key);
    if (rec) {
      const idbValue = JSON.parse(rec.value) as T;
      if (lsValue === undefined) {
        setSettingSync(key, idbValue);
        return idbValue;
      }
      // Prefer whichever has non-empty credentials if object-shaped, otherwise localStorage (fresher sync write)
      return lsValue;
    }
  } catch {
    // Fall back to localStorage when IndexedDB is temporarily unavailable on iOS cold boot
  }

  if (lsValue !== undefined) {
    db.settings.put({ key, value: JSON.stringify(lsValue) }).catch(() => {});
    return lsValue;
  }

  return fallback;
}

export async function setSetting<T>(key: string, value: T): Promise<void> {
  const serialized = JSON.stringify(value);
  try {
    localStorage.setItem(`${LS_SETTING_PREFIX}${key}`, serialized);
  } catch {
    // Ignore storage write errors
  }
  try {
    await db.settings.put({ key, value: serialized });
  } catch {
    // localStorage already saved synchronously
  }
  if (key === 'warmupSolvedIds') {
    notifyLocalChange();
  }
}

export const DEFAULT_GIST_CONFIG: GistConfig = {
  token: '',
  gistId: '',
};

export const DEFAULT_AI_CONFIG: AiConfig = {
  enabled: false,
  baseUrl: 'https://api.openai.com/v1',
  apiKey: '',
  model: 'gpt-4o-mini',
};

export async function getThemeSetting(): Promise<ThemeMode> {
  return getSetting<ThemeMode>('theme', 'system');
}

export async function saveThemeSetting(theme: ThemeMode): Promise<void> {
  localStorage.setItem('math2lab-theme', theme);
  await setSetting('theme', theme);
}
