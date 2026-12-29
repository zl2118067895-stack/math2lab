export type ModuleId = 'm0' | 'm1' | 'm2' | 'm3' | 'm4' | 'm5' | 'm6';

export type Difficulty = 'foundation' | 'standard' | 'exam';

export type QuestionType = 'choice' | 'solve';

export type MistakeTag = '公式记错' | '计算粗心' | '完全没思路';

export type ThemeMode = 'light' | 'dark' | 'system';

export interface SyllabusTopic {
  id: string;
  moduleId: ModuleId;
  title: string;
  summary: string;
  keyPoints: string[];
  foundationTip: string;
  prereqHint?: string;
}

export interface SyllabusModule {
  id: ModuleId;
  code: string;
  title: string;
  shortTitle: string;
  subtitle: string;
  examWeight: string;
  prerequisites: ModuleId[];
  prereqWarning?: string;
  topics: SyllabusTopic[];
}

export interface FormulaItem {
  id: string;
  moduleId: ModuleId;
  topicId: string;
  title: string;
  category: string;
  lhs: string;
  rhs: string;
  operator?: string; // defaults to '='
  condition?: string;
  tip: string;
  highFreq?: boolean;
  tags: string[];
}

export interface ComparisonItem {
  name: string;
  formula: string;
  condition: string;
  memoryHook: string;
  example?: string;
}

export interface ComparisonCard {
  id: string;
  moduleId: ModuleId;
  title: string;
  subtitle: string;
  dangerLevel: 'high' | 'medium';
  items: ComparisonItem[];
  pitfallSummary: string;
}

export interface QuestionOption {
  label: string;
  text: string;
}

export interface Question {
  id: string;
  moduleId: ModuleId;
  topicId: string;
  difficulty: Difficulty;
  type: QuestionType;
  title: string;
  stem: string;
  options?: QuestionOption[];
  answer: string;
  hints: [string, string];
  solutionSteps: string[];
  source: string;
  isCustom?: boolean;
}

// IndexedDB Record Schemas
export interface TopicProgressRecord {
  topicId: string;
  moduleId: ModuleId;
  completed: boolean;
  confidence: 0 | 1 | 2 | 3; // 0: 未学, 1: 模糊, 2: 基本掌握, 3: 熟练
  updatedAt: string;
}

export interface AttemptRecord {
  id?: number;
  questionId: string;
  moduleId: ModuleId;
  topicId: string;
  isCorrect: boolean;
  attemptedAt: string;
}

export interface MistakeRecord {
  questionId: string;
  moduleId: ModuleId;
  tags: MistakeTag[];
  userNote: string;
  wrongCount: number;
  reviewStage: number; // 0..5 -> Ebbinghaus [1, 2, 4, 7, 15] days
  nextReviewAt: string;
  lastReviewedAt?: string;
  resolved: boolean;
  createdAt: string;
}

export interface FlashcardRecord {
  formulaId: string;
  moduleId: ModuleId;
  reviewStage: number; // 0..5
  reviewCount: number;
  nextReviewAt: string;
  lastReviewedAt?: string;
  addedAt: string;
}

export interface CustomNoteRecord {
  id: string;
  title: string;
  moduleId: ModuleId;
  content: string;
  tags: string[];
  createdAt: string;
  updatedAt: string;
}

export interface CustomQuestionRecord extends Question {
  createdAt: string;
}

export interface DailyActivityRecord {
  date: string; // YYYY-MM-DD
  questionsAnswered: number;
  correctCount: number;
  mistakesReviewed: number;
  flashcardsReviewed: number;
  pomodorosCompleted?: number;
}

export interface StudyGoalConfig {
  examTitle: string;
  examDate: string; // YYYY-MM-DD
  dailyTarget: number;
  pomodoroMinutes: number;
  updatedAt?: string;
}

export interface VideoLesson {
  id: string;
  moduleId: ModuleId;
  topicId?: string;
  title: string;
  teacher: string;
  styleTag: '零基础精讲' | '动画直觉' | '自选课程';
  bvid?: string;
  page?: number;
  youtubeId?: string;
  externalUrl: string;
  focusTip: string;
  isCustom?: boolean;
}

export interface VideoProgressRecord {
  videoId: string;
  moduleId: ModuleId;
  watched: boolean;
  note: string;
  watchedAt?: string;
  updatedAt: string;
}

export interface CustomVideoRecord extends VideoLesson {
  createdAt: string;
}

export interface SettingRecord {
  key: string;
  value: string;
}

export interface GistConfig {
  token: string;
  gistId: string;
  autoSync?: boolean;
  lastSyncAt?: string;
  lastSyncDirection?: 'push' | 'pull' | 'both';
}

export interface AiConfig {
  enabled: boolean;
  baseUrl: string;
  apiKey: string;
  model: string;
}

export interface BackupPayload {
  schemaVersion: 1;
  app: 'Math2Lab';
  exportedAt: string;
  data: {
    topicProgress: TopicProgressRecord[];
    attempts: AttemptRecord[];
    mistakes: MistakeRecord[];
    flashcards: FlashcardRecord[];
    customNotes: CustomNoteRecord[];
    customQuestions: CustomQuestionRecord[];
    dailyActivity: DailyActivityRecord[];
    videoProgress?: VideoProgressRecord[];
    customVideos?: CustomVideoRecord[];
    warmupSolvedIds?: string[];
    studyGoal?: StudyGoalConfig;
  };
}
