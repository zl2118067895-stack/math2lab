import React, { useMemo, useState } from 'react';
import { useIosNavigate } from '../utils/iosTransition';
import {
  AlertTriangle,
  BookOpen,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Layers,
  PenTool,
  PlayCircle,
  Sparkles,
  Target,
} from 'lucide-react';
import { db, getSettingSync, setTopicProgress } from '../db/database';
import { useCachedLiveQuery } from '../db/useCachedLiveQuery';
import { ALL_TOPICS, MODULE_MAP, SYLLABUS_MODULES } from '../data/syllabus';
import { SEED_QUESTIONS } from '../data/seedQuestions';
import { WARMUP_QUESTIONS } from '../data/warmupQuestions';
import { MathText } from '../components/MathText';
import { Heatmap } from '../components/Heatmap';
import { StudyFocusWidget } from '../components/StudyFocusWidget';
import { showIosToast } from '../components/IosToast';
import { useUiMode } from '../contexts/UiModeContext';
import { getTodayDateKey, isDueForReview } from '../utils/ebbinghaus';
import type { ModuleId } from '../types';

const CONFIDENCE_OPTIONS: { level: 0 | 1 | 2 | 3; label: string; activeStyle: string }[] = [
  { level: 0, label: '未学', activeStyle: 'bg-black/[0.08] dark:bg-white/[0.16] text-[#1c1c1e] dark:text-white' },
  { level: 1, label: '模糊', activeStyle: 'bg-[#ff9500]/18 text-[#b25e00] dark:text-[#ff9f0a]' },
  { level: 2, label: '掌握', activeStyle: 'bg-[#007aff]/15 text-[#007aff] dark:text-[#0a84ff]' },
  { level: 3, label: '熟练', activeStyle: 'bg-[#34c759]/18 text-[#1f8337] dark:text-[#30d158]' },
];

// Remember the user's open module across tab switches so Dashboard never resets or jumps
let lastExpandedModule: ModuleId | null = 'm0';

export const DashboardPage: React.FC = () => {
  const navigate = useIosNavigate();
  const { focusMode } = useUiMode();
  const [expandedModule, setExpandedModule] = useState<ModuleId | null>(lastExpandedModule);
  const [animateExpanded, setAnimateExpanded] = useState(false);
  const [poppedTopicKey, setPoppedTopicKey] = useState<string | null>(null);

  const selectExpandedModule = (next: ModuleId | null) => {
    lastExpandedModule = next;
    setAnimateExpanded(true);
    setExpandedModule(next);
  };

  const topicProgressList = useCachedLiveQuery('topicProgress', () => db.topicProgress.toArray(), [], []);
  const attemptsList = useCachedLiveQuery('attempts', () => db.attempts.toArray(), [], []);
  const mistakesList = useCachedLiveQuery('mistakes', () => db.mistakes.toArray(), [], []);
  const flashcardsList = useCachedLiveQuery('flashcards', () => db.flashcards.toArray(), [], []);
  const dailyActivityList = useCachedLiveQuery('dailyActivity', () => db.dailyActivity.toArray(), [], []);
  const customQuestionsCount = useCachedLiveQuery('customQuestionsCount', () => db.customQuestions.count(), [], 0);
  const warmupSettingRec = useCachedLiveQuery('warmupSettingRec', () => db.settings.get('warmupSolvedIds'), [], undefined);

  const warmupSolvedCount = useMemo(() => {
    let list: string[] = [];
    if (warmupSettingRec?.value) {
      try {
        list = JSON.parse(warmupSettingRec.value) as string[];
      } catch {
        list = [];
      }
    } else {
      list = getSettingSync<string[]>('warmupSolvedIds', []);
    }
    const valid = new Set(WARMUP_QUESTIONS.map((q) => q.id));
    return list.filter((id) => valid.has(id)).length;
  }, [warmupSettingRec]);

  const progressMap = useMemo(() => {
    const m = new Map<string, 0 | 1 | 2 | 3>();
    for (const r of topicProgressList) m.set(r.topicId, r.confidence);
    return m;
  }, [topicProgressList]);

  const moduleMastery = useMemo(() => {
    const result: Record<ModuleId, { percent: number; topicDone: number; totalTopics: number; accuracy: number | null; attemptedCount: number }> = {
      m0: { percent: 0, topicDone: 0, totalTopics: 0, accuracy: null, attemptedCount: 0 },
      m1: { percent: 0, topicDone: 0, totalTopics: 0, accuracy: null, attemptedCount: 0 },
      m2: { percent: 0, topicDone: 0, totalTopics: 0, accuracy: null, attemptedCount: 0 },
      m3: { percent: 0, topicDone: 0, totalTopics: 0, accuracy: null, attemptedCount: 0 },
      m4: { percent: 0, topicDone: 0, totalTopics: 0, accuracy: null, attemptedCount: 0 },
      m5: { percent: 0, topicDone: 0, totalTopics: 0, accuracy: null, attemptedCount: 0 },
      m6: { percent: 0, topicDone: 0, totalTopics: 0, accuracy: null, attemptedCount: 0 },
    };

    for (const mod of SYLLABUS_MODULES) {
      const totalTopics = mod.topics.length;
      let confSum = 0;
      let topicDone = 0;
      for (const t of mod.topics) {
        const c = progressMap.get(t.id) ?? 0;
        confSum += c / 3;
        if (c >= 2) topicDone++;
      }
      const topicRatio = totalTopics > 0 ? confSum / totalTopics : 0;

      const modAttempts = attemptsList.filter((a) => a.moduleId === mod.id);
      const uniqueCorrect = new Set(modAttempts.filter((a) => a.isCorrect).map((a) => a.questionId)).size;
      const accuracy =
        modAttempts.length > 0
          ? Math.round((modAttempts.filter((a) => a.isCorrect).length / modAttempts.length) * 100)
          : null;

      const practiceRatio = Math.min(1, uniqueCorrect / 6);
      const percent = Math.round((topicRatio * 0.65 + practiceRatio * 0.35) * 100);

      result[mod.id] = {
        percent,
        topicDone,
        totalTopics,
        accuracy,
        attemptedCount: modAttempts.length,
      };
    }
    return result;
  }, [progressMap, attemptsList]);

  const todayStats = useMemo(() => {
    const todayKey = getTodayDateKey();
    const today = dailyActivityList.find((d) => d.date === todayKey);
    const dueMistakes = mistakesList.filter((m) => !m.resolved && isDueForReview(m.nextReviewAt)).length;
    const activeMistakes = mistakesList.filter((m) => !m.resolved).length;
    const masteredTopics = ALL_TOPICS.filter((t) => (progressMap.get(t.id) ?? 0) >= 2).length;
    const overallPercent = Math.round(
      SYLLABUS_MODULES.reduce((acc, m) => acc + moduleMastery[m.id].percent, 0) / SYLLABUS_MODULES.length
    );

    return {
      todayAnswered: today?.questionsAnswered ?? 0,
      todayReviewed: (today?.mistakesReviewed ?? 0) + (today?.flashcardsReviewed ?? 0),
      todayPomodoros: today?.pomodorosCompleted ?? 0,
      dueMistakes,
      activeMistakes,
      flashcardsCount: flashcardsList.length,
      masteredTopics,
      totalTopics: ALL_TOPICS.length,
      overallPercent,
    };
  }, [dailyActivityList, mistakesList, flashcardsList, progressMap, moduleMastery]);

  const getUnmetPrerequisites = (prereqs: ModuleId[]) =>
    prereqs.filter((pid) => moduleMastery[pid].percent < 60);

  return (
    <div className="space-y-5">
      {/* iOS Large Title Header */}
      <section className="space-y-1 px-0.5">
        <h1 className="text-[28px] sm:text-[32px] font-bold tracking-tight text-[#1c1c1e] dark:text-white leading-tight">
          学习台
        </h1>
        {!focusMode && (
          <p className="text-[13px] text-[#8e8e93]">
            考研数学二（高数 + 线代）· 内置 {SEED_QUESTIONS.length + customQuestionsCount} 题，离线可用
          </p>
        )}
      </section>

      {/* Apple-style Focus Widgets (hidden in Pure Focus Mode) */}
      {!focusMode && (
        <StudyFocusWidget
          todayActions={todayStats.todayAnswered + todayStats.todayReviewed}
          todayPomodoros={todayStats.todayPomodoros}
        />
      )}

      {/* Core Learning Quick Shortcuts: ultra-compact 3-pill row in Focus Mode, full 4-card grid in Full View */}
      {focusMode ? (
        <section className="grid grid-cols-3 gap-2">
          <button
            type="button"
            onClick={() => navigate('/practice?tab=warmup')}
            className="ios-card ios-press px-3 py-2.5 flex items-center justify-center gap-1.5 text-[12px] sm:text-[13px] font-semibold text-[#1c1c1e] dark:text-white"
          >
            <Sparkles className="w-3.5 h-3.5 text-[#34c759] dark:text-[#30d158] shrink-0" />
            <span className="truncate">基础热身</span>
          </button>

          <button
            type="button"
            onClick={() => navigate('/practice?tab=review')}
            className="ios-card ios-press px-3 py-2.5 flex items-center justify-center gap-1.5 text-[12px] sm:text-[13px] font-semibold text-[#1c1c1e] dark:text-white"
          >
            <Target className="w-3.5 h-3.5 text-[#ff3b30] dark:text-[#ff453a] shrink-0" />
            <span className="truncate">待复习</span>
            {todayStats.dueMistakes > 0 && (
              <span className="px-1.5 py-0.2 rounded-full bg-[#ff3b30] text-white text-[10px] font-bold tabular-nums">
                {todayStats.dueMistakes}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={() => navigate('/formulas?tab=flashcards')}
            className="ios-card ios-press px-3 py-2.5 flex items-center justify-center gap-1.5 text-[12px] sm:text-[13px] font-semibold text-[#1c1c1e] dark:text-white"
          >
            <Layers className="w-3.5 h-3.5 text-[#007aff] dark:text-[#0a84ff] shrink-0" />
            <span className="truncate">记忆卡</span>
          </button>
        </section>
      ) : (
        <section className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          <button
            type="button"
            onClick={() => navigate('/practice?tab=warmup')}
            className="ios-card ios-press p-4 text-left space-y-2.5"
          >
            <div className="flex items-center justify-between">
              <span className="w-8 h-8 rounded-full bg-[#34c759]/14 text-[#248a3d] dark:text-[#30d158] flex items-center justify-center">
                <Sparkles className="w-4 h-4" />
              </span>
              <ChevronRight className="w-4 h-4 text-[#c7c7cc] dark:text-[#48484a]" />
            </div>
            <div>
              <div className="text-[14px] font-semibold text-[#1c1c1e] dark:text-white">
                小初高热身
              </div>
              <div className="text-[12px] text-[#8e8e93] tabular-nums">
                已通 {warmupSolvedCount}/{WARMUP_QUESTIONS.length} 题
              </div>
            </div>
          </button>

          <button
            type="button"
            onClick={() => navigate('/practice?tab=review')}
            className="ios-card ios-press p-4 text-left space-y-2.5"
          >
            <div className="flex items-center justify-between">
              <span className="w-8 h-8 rounded-full bg-[#ff3b30]/12 text-[#ff3b30] dark:text-[#ff453a] flex items-center justify-center">
                <Target className="w-4 h-4" />
              </span>
              <span className="text-[20px] font-bold tabular-nums text-[#ff3b30] dark:text-[#ff453a]">
                {todayStats.dueMistakes}
              </span>
            </div>
            <div>
              <div className="text-[14px] font-semibold text-[#1c1c1e] dark:text-white">
                待复习错题
              </div>
              <div className="text-[12px] text-[#8e8e93] tabular-nums">
                错题本共 {todayStats.activeMistakes} 道
              </div>
            </div>
          </button>

          <button
            type="button"
            onClick={() => navigate('/formulas?tab=flashcards')}
            className="ios-card ios-press p-4 text-left space-y-2.5"
          >
            <div className="flex items-center justify-between">
              <span className="w-8 h-8 rounded-full bg-[#007aff]/12 text-[#007aff] dark:text-[#0a84ff] flex items-center justify-center">
                <Layers className="w-4 h-4" />
              </span>
              <span className="text-[20px] font-bold tabular-nums text-[#1c1c1e] dark:text-white">
                {todayStats.flashcardsCount}
              </span>
            </div>
            <div>
              <div className="text-[14px] font-semibold text-[#1c1c1e] dark:text-white">
                公式记忆卡
              </div>
              <div className="text-[12px] text-[#8e8e93]">
                遮挡自测速背
              </div>
            </div>
          </button>

          <div className="ios-card p-4 space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="w-8 h-8 rounded-full bg-[#5856d6]/12 text-[#5856d6] dark:text-[#5e5ce6] flex items-center justify-center">
                <CheckCircle2 className="w-4 h-4" />
              </span>
              <span className="text-[20px] font-bold tabular-nums text-[#1c1c1e] dark:text-white">
                {todayStats.overallPercent}%
              </span>
            </div>
            <div>
              <div className="text-[14px] font-semibold text-[#1c1c1e] dark:text-white">
                综合掌握度
              </div>
              <div className="text-[12px] text-[#8e8e93] tabular-nums">
                考点 {todayStats.masteredTopics}/{todayStats.totalTopics}
              </div>
            </div>
          </div>
        </section>
      )}

      {/* Clean iOS Inset Grouped Module List (Module 0 ~ 6) */}
      <section className="space-y-2">
        <div className="flex items-center justify-between px-1">
          <h2 className="text-[13px] font-semibold text-[#8e8e93] tracking-wide">
            数二闯关地图（Module 0 ~ 6）
          </h2>
          {!focusMode && (
            <button
              type="button"
              onClick={() => navigate('/visual-lab')}
              className="ios-press text-[12px] font-medium text-[#007aff] dark:text-[#0a84ff]"
            >
              动态实验 →
            </button>
          )}
        </div>

        <div className="ios-card overflow-hidden divide-y divide-black/[0.06] dark:divide-white/[0.08]">
          {SYLLABUS_MODULES.map((mod, idx) => {
            const stats = moduleMastery[mod.id];
            const unmet = getUnmetPrerequisites(mod.prerequisites);
            const isOpen = expandedModule === mod.id;

            return (
              <div key={mod.id}>
                <button
                  type="button"
                  onClick={() => selectExpandedModule(isOpen ? null : mod.id)}
                  className="w-full px-4 sm:px-5 py-3.5 flex items-center justify-between gap-3 text-left hover:bg-black/[0.02] dark:hover:bg-white/[0.03] active:bg-black/[0.04] dark:active:bg-white/[0.05] transition-colors"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span className="w-8 h-8 rounded-[10px] bg-[#f2f2f7] dark:bg-[#2c2c2e] text-[12px] font-semibold text-[#3a3a3c] dark:text-[#d1d1d6] flex items-center justify-center shrink-0 tabular-nums">
                      M{idx}
                    </span>
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <h3 className="text-[15px] font-semibold text-[#1c1c1e] dark:text-white truncate">
                          {mod.title}
                        </h3>
                        {unmet.length > 0 && (
                          <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-[#b25e00] dark:text-[#ff9f0a] bg-[#ff9500]/12 px-1.5 py-0.5 rounded-full">
                            需先补 M{SYLLABUS_MODULES.findIndex((m) => m.id === unmet[0])}
                          </span>
                        )}
                      </div>
                      <div className="text-[12px] text-[#8e8e93] mt-0.5 truncate">
                        {mod.examWeight} · {stats.topicDone}/{stats.totalTopics} 考点
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-3 shrink-0">
                    <div className="hidden sm:flex items-center gap-2">
                      <div className="w-16 h-1.5 rounded-full bg-black/[0.06] dark:bg-white/[0.1] overflow-hidden">
                        <div
                          className={`h-full rounded-full transition-all ${
                            stats.percent >= 60 ? 'bg-[#34c759]' : 'bg-[#007aff] dark:bg-[#0a84ff]'
                          }`}
                          style={{ width: `${stats.percent}%` }}
                        />
                      </div>
                      <span className="text-[12px] font-medium tabular-nums text-[#8e8e93] w-8 text-right">
                        {stats.percent}%
                      </span>
                    </div>
                    <span className="sm:hidden text-[12px] font-semibold tabular-nums text-[#8e8e93]">
                      {stats.percent}%
                    </span>
                    <span className="text-[#c7c7cc] dark:text-[#636366]">
                      {isOpen ? <ChevronDown className="w-4 h-4" /> : <ChevronRight className="w-4 h-4" />}
                    </span>
                  </div>
                </button>

                {isOpen && (
                  <div className={`${animateExpanded ? 'ios-reveal ' : ''}px-4 sm:px-5 pb-4 pt-1 bg-[#f9f9fb] dark:bg-[#151517] space-y-3.5`}>
                    {unmet.length > 0 && mod.prereqWarning && (
                      <div className="rounded-2xl bg-[#ff9500]/10 dark:bg-[#ff9f0a]/12 px-3.5 py-2.5 flex items-center justify-between gap-2 text-xs text-[#9c5100] dark:text-[#ffb340]">
                        <span className="flex items-center gap-1.5">
                          <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                          <span>{mod.prereqWarning}</span>
                        </span>
                        <button
                          type="button"
                          onClick={() => selectExpandedModule(unmet[0])}
                          className="ios-press shrink-0 px-2.5 py-1 rounded-full bg-[#ff9500] text-white text-[11px] font-semibold"
                        >
                          先补 {MODULE_MAP[unmet[0]].code}
                        </button>
                      </div>
                    )}

                    {/* Clean iOS Action Pills */}
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() => navigate(`/videos?module=${mod.id}`)}
                        className="ios-press inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-semibold bg-[#007aff] dark:bg-[#0a84ff] text-white"
                      >
                        <PlayCircle className="w-3.5 h-3.5" />
                        看本章视频
                      </button>
                      <button
                        type="button"
                        onClick={() => navigate(`/practice?module=${mod.id}`)}
                        className="ios-press inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-semibold bg-[#007aff]/12 dark:bg-[#0a84ff]/20 text-[#007aff] dark:text-[#64b5ff]"
                      >
                        <PenTool className="w-3.5 h-3.5" />
                        刷本章题库
                      </button>
                      <button
                        type="button"
                        onClick={() => navigate(`/formulas?module=${mod.id}`)}
                        className="ios-press inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-semibold bg-white dark:bg-[#2c2c2e] text-[#1c1c1e] dark:text-white shadow-2xs"
                      >
                        <BookOpen className="w-3.5 h-3.5 text-[#007aff] dark:text-[#0a84ff]" />
                        速查本章公式
                      </button>
                    </div>

                    {/* Topic List inside Inset Card */}
                    <div className="rounded-2xl bg-white dark:bg-[#1c1c1e] border border-black/[0.04] dark:border-white/[0.08] divide-y divide-black/[0.05] dark:divide-white/[0.07]">
                      {mod.topics.map((topic) => {
                        const conf = progressMap.get(topic.id) ?? 0;
                        return (
                          <div key={topic.id} className="p-3.5 space-y-2">
                            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                              <div>
                                <div className="text-[14px] font-semibold text-[#1c1c1e] dark:text-white">
                                  {topic.title}
                                </div>
                                <div className="text-[12px] text-[#8e8e93] mt-0.5">
                                  <MathText text={topic.summary} />
                                </div>
                              </div>
                              <div className="flex items-center gap-1 shrink-0">
                                {CONFIDENCE_OPTIONS.map((opt) => {
                                  const key = `${topic.id}-${opt.level}`;
                                  return (
                                    <button
                                      key={opt.level}
                                      type="button"
                                      onClick={async () => {
                                        setPoppedTopicKey(key);
                                        window.setTimeout(() => {
                                          setPoppedTopicKey((cur) => (cur === key ? null : cur));
                                        }, 340);
                                        await setTopicProgress(topic.id, mod.id, opt.level);
                                        showIosToast(
                                          opt.level >= 2
                                            ? `已标记为「${opt.label}」`
                                            : `已更新为「${opt.label}」`,
                                          opt.level >= 2 ? 'success' : 'info'
                                        );
                                      }}
                                      className={`ios-btn px-2.5 py-1 rounded-full text-[11px] font-medium transition ${
                                        conf === opt.level
                                          ? `${opt.activeStyle} ${poppedTopicKey === key ? 'ios-pop' : ''}`
                                          : 'text-[#8e8e93] hover:bg-black/[0.04] dark:hover:bg-white/[0.06]'
                                      }`}
                                    >
                                      {opt.label}
                                    </button>
                                  );
                                })}
                              </div>
                            </div>

                            <ul className="space-y-1 text-[12px] text-[#48484a] dark:text-[#c7c7cc] pl-4 list-disc">
                              {topic.keyPoints.map((kp, i) => (
                                <li key={i} className="leading-relaxed">
                                  <MathText text={kp} />
                                </li>
                              ))}
                            </ul>

                            <div className="text-[12px] px-3 py-2 rounded-xl bg-[#007aff]/[0.06] dark:bg-[#0a84ff]/[0.12] text-[#0055b3] dark:text-[#64b5ff]">
                              <span className="font-semibold">避坑：</span>
                              <MathText text={topic.foundationTip} />
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </section>

      {/* Clean Heatmap Card (hidden in Pure Focus Mode) */}
      {!focusMode && (
        <section className="space-y-2">
          <h2 className="text-[13px] font-semibold text-[#8e8e93] tracking-wide px-1">
            学习坚持度
          </h2>
          <div className="ios-card p-4 sm:p-5">
            <Heatmap records={dailyActivityList} weeks={12} />
          </div>
        </section>
      )}
    </div>
  );
};
