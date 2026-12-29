import React, { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import {
  AlertTriangle,
  ArrowRight,
  BookOpen,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Flame,
  Layers,
  PenTool,
  PlayCircle,
  Sparkles,
  Target,
} from 'lucide-react';
import { db, getSettingSync, setTopicProgress } from '../db/database';
import { ALL_TOPICS, MODULE_MAP, SYLLABUS_MODULES } from '../data/syllabus';
import { SEED_QUESTIONS } from '../data/seedQuestions';
import { WARMUP_QUESTIONS } from '../data/warmupQuestions';
import { MathText } from '../components/MathText';
import { Heatmap } from '../components/Heatmap';
import { StudyFocusWidget } from '../components/StudyFocusWidget';
import { getTodayDateKey, isDueForReview } from '../utils/ebbinghaus';
import type { ModuleId } from '../types';

const CONFIDENCE_OPTIONS: { level: 0 | 1 | 2 | 3; label: string; style: string }[] = [
  { level: 0, label: '未学', style: 'bg-[#f1f0ec] text-[#787774] dark:bg-[#2c2c2a] dark:text-[#9b9a97]' },
  { level: 1, label: '模糊', style: 'bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300' },
  { level: 2, label: '掌握', style: 'bg-blue-100 text-blue-800 dark:bg-blue-950/60 dark:text-blue-300' },
  { level: 3, label: '熟练', style: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300' },
];

export const DashboardPage: React.FC = () => {
  const navigate = useNavigate();
  const [expandedModule, setExpandedModule] = useState<ModuleId | null>('m0');

  const topicProgressList = useLiveQuery(() => db.topicProgress.toArray(), [], []);
  const attemptsList = useLiveQuery(() => db.attempts.toArray(), [], []);
  const mistakesList = useLiveQuery(() => db.mistakes.toArray(), [], []);
  const flashcardsList = useLiveQuery(() => db.flashcards.toArray(), [], []);
  const dailyActivityList = useLiveQuery(() => db.dailyActivity.toArray(), [], []);
  const customQuestionsCount = useLiveQuery(() => db.customQuestions.count(), [], 0);
  const warmupSettingRec = useLiveQuery(() => db.settings.get('warmupSolvedIds'), []);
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

      // Blend self-confidence (65%) + solved practice ratio (35%, capped at 6 questions)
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
    <div className="space-y-8">
      {/* Header */}
      <section className="space-y-2">
        <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium bg-[#f7f6f3] dark:bg-[#252523] border border-[#e9e8e4] dark:border-[#323230] text-[#5c5a54] dark:text-[#b8b7b2]">
          <Sparkles className="w-3.5 h-3.5 text-blue-500" />
          <span>考研数学二（高数 + 线代）专属 · 已严格剔除级数 / 空间几何 / 三重与线面积分</span>
        </div>
        <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-[#1f1f1d] dark:text-white">
          知识图谱与闯关路径
        </h1>
        <p className="text-sm text-[#787774] dark:text-[#9b9a97] max-w-2xl">
          从 Module 0 前置急救包出发，完整覆盖高数（Module 1~5）与线性代数（Module 6）。内置 {SEED_QUESTIONS.length + customQuestionsCount} 道数二精选题，支持离线刷题与艾宾浩斯防遗忘复习。
        </p>
      </section>

      {/* Exam Countdown + Daily Goal + Pomodoro Clock */}
      <StudyFocusWidget
        todayActions={todayStats.todayAnswered + todayStats.todayReviewed}
        todayPomodoros={todayStats.todayPomodoros}
      />

      {/* Today KPI Cards */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <div className="rounded-xl border border-[#eae9e5] dark:border-[#2e2e2c] bg-white dark:bg-[#202020] p-4 space-y-1">
          <div className="flex items-center justify-between text-xs text-[#787774] dark:text-[#9b9a97]">
            <span>今日学习动作</span>
            <Flame className="w-4 h-4 text-orange-500" />
          </div>
          <div className="text-2xl font-bold text-[#1f1f1d] dark:text-white">
            {todayStats.todayAnswered + todayStats.todayReviewed}
          </div>
          <div className="text-xs text-[#787774] dark:text-[#9b9a97]">
            刷题 {todayStats.todayAnswered} · 复习 {todayStats.todayReviewed}
          </div>
        </div>

        <button
          type="button"
          onClick={() => navigate('/practice?tab=review')}
          className="text-left rounded-xl border border-[#eae9e5] dark:border-[#2e2e2c] bg-white dark:bg-[#202020] hover:border-rose-300 dark:hover:border-rose-700/70 p-4 space-y-1 transition"
        >
          <div className="flex items-center justify-between text-xs text-[#787774] dark:text-[#9b9a97]">
            <span>今日待复习错题</span>
            <Target className="w-4 h-4 text-rose-500" />
          </div>
          <div className="text-2xl font-bold text-rose-600 dark:text-rose-400">
            {todayStats.dueMistakes}
          </div>
          <div className="text-xs text-[#787774] dark:text-[#9b9a97]">
            未消灭错题共 {todayStats.activeMistakes} 道 →
          </div>
        </button>

        <button
          type="button"
          onClick={() => navigate('/formulas?tab=flashcards')}
          className="text-left rounded-xl border border-[#eae9e5] dark:border-[#2e2e2c] bg-white dark:bg-[#202020] hover:border-blue-300 dark:hover:border-blue-700/70 p-4 space-y-1 transition"
        >
          <div className="flex items-center justify-between text-xs text-[#787774] dark:text-[#9b9a97]">
            <span>公式记忆卡片</span>
            <Layers className="w-4 h-4 text-blue-500" />
          </div>
          <div className="text-2xl font-bold text-[#1f1f1d] dark:text-white">
            {todayStats.flashcardsCount}
          </div>
          <div className="text-xs text-[#787774] dark:text-[#9b9a97]">
            遮挡右半边快速自测 →
          </div>
        </button>

        <div className="rounded-xl border border-[#eae9e5] dark:border-[#2e2e2c] bg-white dark:bg-[#202020] p-4 space-y-1">
          <div className="flex items-center justify-between text-xs text-[#787774] dark:text-[#9b9a97]">
            <span>数二综合掌握度</span>
            <CheckCircle2 className="w-4 h-4 text-emerald-500" />
          </div>
          <div className="text-2xl font-bold text-[#1f1f1d] dark:text-white">
            {todayStats.overallPercent}%
          </div>
          <div className="text-xs text-[#787774] dark:text-[#9b9a97]">
            已掌握考点 {todayStats.masteredTopics}/{todayStats.totalTopics}
          </div>
        </div>
      </section>

      {/* K-12 Zero-Base Warmup Quick Entry */}
      <section className="rounded-xl border border-emerald-200/80 dark:border-emerald-900/50 bg-emerald-50/55 dark:bg-emerald-950/20 p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1.5">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-emerald-600 text-white">
              零基础起跑线
            </span>
            <h2 className="text-base font-bold text-emerald-950 dark:text-emerald-100">
              小学 · 初中 · 高中 最基础计算急救刷题
            </h2>
          </div>
          <p className="text-xs text-emerald-900/80 dark:text-emerald-200/80 leading-relaxed max-w-2xl">
            觉得高数题无从下手？先花几天打牢分数通分、正负号括号、完全平方、十字相乘、负/分数指数幂与特殊角三角值——内置 40 道保姆级闯关题 + 无限随机计算热身（已通关 {warmupSolvedCount}/{WARMUP_QUESTIONS.length}）。
          </p>
        </div>
        <button
          type="button"
          onClick={() => navigate('/practice?tab=warmup')}
          className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl text-xs sm:text-sm font-semibold bg-emerald-600 text-white hover:bg-emerald-700 transition shrink-0"
        >
          开始打基础刷题
          <ArrowRight className="w-4 h-4" />
        </button>
      </section>

      {/* Dependency Visual Chain Overview */}
      <section className="rounded-xl border border-[#eae9e5] dark:border-[#2e2e2c] bg-[#fbfaf8] dark:bg-[#202020] p-4 sm:p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-semibold text-[#1f1f1d] dark:text-white">
              Module 0 ~ 6 前置依赖闯关路线（高数 + 线代）
            </h2>
            <p className="text-xs text-[#787774] dark:text-[#9b9a97]">
              前置模块掌握度低于 60% 时会自动高亮依赖提醒，避免“跳级学不懂”
            </p>
          </div>
          <button
            type="button"
            onClick={() => navigate('/visual-lab')}
            className="inline-flex items-center gap-1.5 text-xs font-medium px-3 py-1.5 rounded-lg bg-white dark:bg-[#292927] border border-[#e5e4df] dark:border-[#363633] hover:border-blue-400 transition"
          >
            打开动态图像实验室
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>

        {/* Mini dependency flow strip (wraps cleanly so all 7 modules stay fully visible) */}
        <div className="flex flex-wrap items-center gap-1.5">
          {SYLLABUS_MODULES.map((mod, idx) => {
            const pct = moduleMastery[mod.id].percent;
            const unmet = getUnmetPrerequisites(mod.prerequisites);
            const active = expandedModule === mod.id;
            return (
              <React.Fragment key={mod.id}>
                <button
                  type="button"
                  onClick={() => setExpandedModule(active ? null : mod.id)}
                  className={`px-2.5 py-1.5 rounded-lg border text-left transition ${
                    active
                      ? 'border-blue-500 bg-blue-50/70 dark:bg-blue-950/40'
                      : unmet.length > 0
                        ? 'border-amber-200 dark:border-amber-800/60 bg-white dark:bg-[#262624]'
                        : 'border-[#e5e4df] dark:border-[#343432] bg-white dark:bg-[#262624]'
                  }`}
                >
                  <div className="flex items-center gap-1.5">
                    <span className="text-[11px] font-mono font-semibold text-[#787774] dark:text-[#9b9a97]">
                      M{idx}
                    </span>
                    <span className="text-xs font-semibold text-[#1f1f1d] dark:text-white whitespace-nowrap">
                      {mod.shortTitle}
                    </span>
                  </div>
                  <div className="mt-1.5 flex items-center gap-1.5">
                    <div className="w-12 h-1.5 rounded-full bg-[#ecebe7] dark:bg-[#353532] overflow-hidden">
                      <div
                        className={`h-full rounded-full transition-all ${
                          pct >= 60 ? 'bg-emerald-500' : pct > 0 ? 'bg-blue-500' : 'bg-transparent'
                        }`}
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                    <span className="text-[11px] text-[#787774] dark:text-[#9b9a97] tabular-nums">{pct}%</span>
                  </div>
                </button>
                {idx < SYLLABUS_MODULES.length - 1 && (
                  <ArrowRight className="w-3 h-3 text-[#b4b3ae] shrink-0" />
                )}
              </React.Fragment>
            );
          })}
        </div>

        {/* Detailed Accordion Stage Cards */}
        <div className="space-y-3">
          {SYLLABUS_MODULES.map((mod) => {
            const stats = moduleMastery[mod.id];
            const unmet = getUnmetPrerequisites(mod.prerequisites);
            const isOpen = expandedModule === mod.id;

            return (
              <div
                key={mod.id}
                className="rounded-xl border border-[#e9e8e4] dark:border-[#30302e] bg-white dark:bg-[#1d1d1b] overflow-hidden transition"
              >
                <button
                  type="button"
                  onClick={() => setExpandedModule(isOpen ? null : mod.id)}
                  className="w-full px-4 sm:px-5 py-4 flex items-start sm:items-center justify-between gap-3 text-left hover:bg-[#faf9f6] dark:hover:bg-[#232321] transition"
                >
                  <div className="flex items-start gap-3 min-w-0">
                    <span className="mt-0.5 text-[#787774]">
                      {isOpen ? <ChevronDown className="w-4 h-4" /> : <ChevronRight className="w-4 h-4" />}
                    </span>
                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-xs font-mono font-semibold px-2 py-0.5 rounded bg-[#f1f0ec] dark:bg-[#2c2c2a] text-[#4a4842] dark:text-[#d4d3ce]">
                          {mod.code}
                        </span>
                        <h3 className="text-[15px] font-semibold text-[#1f1f1d] dark:text-white">
                          {mod.title}
                        </h3>
                        <span className="text-[11px] text-[#787774] dark:text-[#9b9a97]">
                          {mod.examWeight}
                        </span>
                      </div>
                      <p className="text-xs text-[#787774] dark:text-[#9b9a97] line-clamp-2">
                        {mod.subtitle}
                      </p>
                      {unmet.length > 0 && (
                        <div className="inline-flex items-center gap-1.5 text-[11px] font-medium text-amber-700 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/50 border border-amber-200/80 dark:border-amber-800/60 px-2 py-0.5 rounded-md mt-1">
                          <AlertTriangle className="w-3 h-3 shrink-0" />
                          <span>
                            前置依赖未达标：{unmet.map((id) => `${MODULE_MAP[id].code} ${MODULE_MAP[id].shortTitle}`).join('、')}
                          </span>
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="shrink-0 text-right space-y-1">
                    <div className="text-sm font-bold text-[#1f1f1d] dark:text-white">
                      {stats.percent}%
                    </div>
                    <div className="w-20 h-1.5 rounded-full bg-[#efeee9] dark:bg-[#2e2e2c] overflow-hidden">
                      <div
                        className={`h-full rounded-full ${
                          stats.percent >= 60 ? 'bg-emerald-500' : 'bg-blue-500'
                        }`}
                        style={{ width: `${stats.percent}%` }}
                      />
                    </div>
                    <div className="text-[11px] text-[#787774] dark:text-[#9b9a97]">
                      {stats.topicDone}/{stats.totalTopics} 考点
                    </div>
                  </div>
                </button>

                {isOpen && (
                  <div className="px-4 sm:px-5 pb-5 pt-2 border-t border-[#f0efe9] dark:border-[#2a2a28] space-y-4">
                    {unmet.length > 0 && mod.prereqWarning && (
                      <div className="rounded-lg border border-amber-200 dark:border-amber-800/60 bg-amber-50/70 dark:bg-amber-950/30 p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs text-amber-900 dark:text-amber-200">
                        <div className="flex items-start gap-2">
                          <AlertTriangle className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
                          <span>{mod.prereqWarning}</span>
                        </div>
                        <button
                          type="button"
                          onClick={() => setExpandedModule(unmet[0])}
                          className="shrink-0 px-2.5 py-1 rounded-md bg-amber-600 text-white font-medium hover:bg-amber-700 transition self-start sm:self-center"
                        >
                          先补 {MODULE_MAP[unmet[0]].code}
                        </button>
                      </div>
                    )}

                    {/* Quick actions for this module */}
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() => navigate(`/videos?module=${mod.id}`)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-blue-600 text-white hover:bg-blue-700 transition"
                      >
                        <PlayCircle className="w-3.5 h-3.5" />
                        看本章中文视频
                      </button>
                      <button
                        type="button"
                        onClick={() => navigate(`/practice?module=${mod.id}`)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-[#1f1f1d] dark:bg-white text-white dark:text-[#191919] hover:opacity-90 transition"
                      >
                        <PenTool className="w-3.5 h-3.5" />
                        刷本章题库
                      </button>
                      <button
                        type="button"
                        onClick={() => navigate(`/formulas?module=${mod.id}`)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border border-[#e5e4df] dark:border-[#343432] bg-white dark:bg-[#252523] hover:border-blue-400 transition"
                      >
                        <BookOpen className="w-3.5 h-3.5" />
                        速查本章公式
                      </button>
                    </div>

                    {/* Topic checklist */}
                    <div className="space-y-3">
                      {mod.topics.map((topic) => {
                        const conf = progressMap.get(topic.id) ?? 0;
                        return (
                          <div
                            key={topic.id}
                            className="rounded-lg border border-[#efeee9] dark:border-[#2c2c2a] bg-[#fbfaf8] dark:bg-[#232321] p-3.5 space-y-2.5"
                          >
                            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                              <div>
                                <div className="text-sm font-semibold text-[#1f1f1d] dark:text-white">
                                  {topic.title}
                                </div>
                                <div className="text-xs text-[#787774] dark:text-[#9b9a97] mt-0.5">
                                  <MathText text={topic.summary} />
                                </div>
                              </div>
                              <div className="flex items-center gap-1 shrink-0">
                                {CONFIDENCE_OPTIONS.map((opt) => (
                                  <button
                                    key={opt.level}
                                    type="button"
                                    onClick={() => setTopicProgress(topic.id, mod.id, opt.level)}
                                    className={`px-2 py-1 rounded-md text-[11px] font-medium transition ${
                                      conf === opt.level
                                        ? `${opt.style} ring-1 ring-current`
                                        : 'text-[#9b9a97] hover:bg-[#efeee9] dark:hover:bg-[#2e2e2c]'
                                    }`}
                                  >
                                    {opt.label}
                                  </button>
                                ))}
                              </div>
                            </div>

                            <ul className="space-y-1 text-xs text-[#4a4842] dark:text-[#cfceca] pl-4 list-disc">
                              {topic.keyPoints.map((kp, i) => (
                                <li key={i} className="leading-relaxed">
                                  <MathText text={kp} />
                                </li>
                              ))}
                            </ul>

                            <div className="text-xs px-2.5 py-2 rounded-md bg-blue-50/70 dark:bg-blue-950/25 text-blue-900 dark:text-blue-200 border border-blue-100 dark:border-blue-900/40">
                              <span className="font-semibold">零基础避坑：</span>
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

      {/* Mastery & Activity Heatmap */}
      <section className="rounded-xl border border-[#eae9e5] dark:border-[#2e2e2c] bg-white dark:bg-[#202020] p-4 sm:p-5 space-y-5">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-semibold text-[#1f1f1d] dark:text-white">
            学习坚持度与章节掌握热力图
          </h2>
        </div>

        <Heatmap records={dailyActivityList} weeks={12} />

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 pt-2 border-t border-[#f0efe9] dark:border-[#2b2b29]">
          {SYLLABUS_MODULES.map((mod) => {
            const st = moduleMastery[mod.id];
            return (
              <div
                key={mod.id}
                className="p-3 rounded-lg bg-[#f7f6f3] dark:bg-[#252523] space-y-1.5"
              >
                <div className="flex items-center justify-between text-xs">
                  <span className="font-medium text-[#1f1f1d] dark:text-white">
                    {mod.code} · {mod.shortTitle}
                  </span>
                  <span className="font-semibold text-[#5c5a54] dark:text-[#c7c6c1]">
                    {st.percent}%
                  </span>
                </div>
                <div className="h-2 rounded-full bg-[#e6e5e0] dark:bg-[#333330] overflow-hidden">
                  <div
                    className={`h-full rounded-full transition-all ${
                      st.percent >= 75
                        ? 'bg-emerald-500'
                        : st.percent >= 40
                          ? 'bg-blue-500'
                          : 'bg-amber-400'
                    }`}
                    style={{ width: `${st.percent}%` }}
                  />
                </div>
                <div className="flex justify-between text-[11px] text-[#787774] dark:text-[#9b9a97]">
                  <span>考点 {st.topicDone}/{st.totalTopics}</span>
                  <span>
                    {st.accuracy !== null ? `刷题正确率 ${st.accuracy}%` : '暂未刷题'}
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
};
