import React, { useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import {
  CheckCircle2,
  Download,
  FileCode2,
  FileText,
  PenLine,
  Plus,
  Trash2,
  Upload,
} from 'lucide-react';
import { db, notifyLocalChange } from '../db/database';
import {
  parseAndValidateQuestionImport,
  triggerJsonDownload,
  triggerTextDownload,
} from '../db/sync';
import { MODULE_MAP, SYLLABUS_MODULES } from '../data/syllabus';
import { MarkdownMathView } from '../components/MarkdownMathView';
import { MathText } from '../components/MathText';
import type { CustomNoteRecord, CustomQuestionRecord, ModuleId } from '../types';

const SAMPLE_QUESTION_TEMPLATE = {
  schemaVersion: 1,
  description: 'Math2Lab 考研数学二自定义题库标准 JSON 模板（moduleId 支持 m0 ~ m6，含高数与线代）',
  questions: [
    {
      id: 'custom-demo-001',
      moduleId: 'm1',
      topicId: 'm1-t4',
      difficulty: 'standard',
      type: 'choice',
      title: '泰勒展开求 0/0 型极限示例',
      stem: '计算极限 $\\lim_{x\\to 0}\\frac{x - \\sin x}{x^3} =$（ ）。',
      options: [
        { label: 'A', text: '$\\frac{1}{6}$' },
        { label: 'B', text: '$-\\frac{1}{6}$' },
        { label: 'C', text: '$\\frac{1}{3}$' },
        { label: 'D', text: '$0$' },
      ],
      answer: 'A',
      hints: [
        '考点：分子相减发生等价无穷小抵消，直接用泰勒展开到 3 阶。',
        '写出 $\\sin x = x - \\frac{x^3}{6} + o(x^3)$ 代入分子即可。',
      ],
      solutionSteps: [
        '第一步：将 $\\sin x$ 展开到 3 阶：$$\\sin x = x - \\frac{x^3}{6} + o(x^3)$$',
        '第二步：代入原式化简：$$\\lim_{x\\to 0}\\frac{x - (x - \\frac{x^3}{6} + o(x^3))}{x^3} = \\frac{1}{6}$$ 故选 A。',
      ],
      source: '我的自建题库',
    },
    {
      id: 'custom-demo-002',
      moduleId: 'm3',
      topicId: 'm3-t1',
      difficulty: 'foundation',
      type: 'solve',
      title: '分部积分计算示例',
      stem: '计算不定积分 $$\\int \\ln x\\,dx$$',
      answer: '$x\\ln x - x + C$',
      hints: [
        '考点：反三角与对数单独出现时，把它看成 $1 \\cdot \\ln x$ 用分部积分！',
        '令 $u = \\ln x$，$dv = dx$，套用 $\\int u\\,dv = uv - \\int v\\,du$。',
      ],
      solutionSteps: [
        '第一步：令 $u = \\ln x, v = x$，则 $du = \\frac{1}{x}dx$。',
        '第二步：套分部积分公式：$$\\int \\ln x\\,dx = x\\ln x - \\int x\\cdot\\frac{1}{x}\\,dx = x\\ln x - x + C$$',
      ],
      source: '我的自建题库',
    },
  ],
};

const SAMPLE_MD_NOTE = `# 泰勒展开 8 个必背公式速记笔记

> 适用场景：当 $x \\to 0$ 且加减法发生低阶项抵消时，直接展开到与分母同阶！

## 核心展开式

$$
\\sin x = x - \\frac{x^3}{6} + o(x^3), \\quad \\cos x = 1 - \\frac{x^2}{2} + \\frac{x^4}{24} + o(x^4)
$$

$$
\\ln(1+x) = x - \\frac{x^2}{2} + \\frac{x^3}{3} + o(x^3), \\quad e^x = 1 + x + \\frac{x^2}{2} + \\frac{x^3}{6} + o(x^3)
$$

## 我的易错提醒
- $\\tan x = x + \\frac{x^3}{3} + o(x^3)$，分母是 **3** 不是 $3!=6$！
- 看到 $\\sqrt{1+x}$ 记得套 $(1+x)^\\alpha$ 取 $\\alpha = \\frac{1}{2}$。
`;

export const ImportCenterPage: React.FC = () => {
  const navigate = useNavigate();
  const [activeTab, setActiveTab] = useState<'notes' | 'questions'>('notes');
  const [defaultModule, setDefaultModule] = useState<ModuleId>('m1');
  const [dragging, setDragging] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; msg: string } | null>(null);

  // Note viewer / editor state
  const [selectedNoteId, setSelectedNoteId] = useState<string | null>(null);
  const [editingNote, setEditingNote] = useState<CustomNoteRecord | null>(null);

  // Staged JSON question preview
  const [stagedQuestions, setStagedQuestions] = useState<CustomQuestionRecord[] | null>(null);

  const mdInputRef = useRef<HTMLInputElement>(null);
  const jsonInputRef = useRef<HTMLInputElement>(null);

  const customNotes = useLiveQuery(
    () => db.customNotes.orderBy('updatedAt').reverse().toArray(),
    [],
    []
  );
  const customQuestions = useLiveQuery(
    () => db.customQuestions.orderBy('createdAt').reverse().toArray(),
    [],
    []
  );

  const selectedNote = customNotes.find((n) => n.id === selectedNoteId) ?? customNotes[0] ?? null;

  const handleMdFiles = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    setFeedback(null);
    let imported = 0;
    let lastId = '';

    for (const file of Array.from(files)) {
      if (!file.name.toLowerCase().endsWith('.md') && !file.name.toLowerCase().endsWith('.txt')) {
        setFeedback({ type: 'err', msg: `已跳过非 Markdown 文件：${file.name}` });
        continue;
      }
      const content = await file.text();
      const headingMatch = content.match(/^#\s+(.+)$/m);
      const title = headingMatch ? headingMatch[1].trim() : file.name.replace(/\.(md|txt)$/i, '');
      const now = new Date().toISOString();
      const id = `note-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      await db.customNotes.put({
        id,
        title,
        moduleId: defaultModule,
        content,
        tags: ['Markdown 导入'],
        createdAt: now,
        updatedAt: now,
      });
      lastId = id;
      imported++;
    }

    if (imported > 0) {
      notifyLocalChange();
      setSelectedNoteId(lastId);
      setEditingNote(null);
      setFeedback({ type: 'ok', msg: `成功导入 ${imported} 篇 Markdown 笔记到 IndexedDB（自动支持 LaTeX 渲染）！` });
    }
  };

  const handleJsonFile = async (file: File | null) => {
    if (!file) return;
    setFeedback(null);
    try {
      const text = await file.text();
      const raw = JSON.parse(text) as unknown;
      const parsed = parseAndValidateQuestionImport(raw);
      setStagedQuestions(parsed);
      setFeedback({
        type: 'ok',
        msg: `校验通过！共解析出 ${parsed.length} 道数二题目，请确认下方预览后点击导入。`,
      });
    } catch (err) {
      setStagedQuestions(null);
      setFeedback({
        type: 'err',
        msg: err instanceof Error ? err.message : 'JSON 文件解析失败，请对照标准模板检查格式',
      });
    }
  };

  const confirmImportQuestions = async () => {
    if (!stagedQuestions?.length) return;
    await db.customQuestions.bulkPut(stagedQuestions);
    notifyLocalChange();
    const count = stagedQuestions.length;
    setStagedQuestions(null);
    setFeedback({
      type: 'ok',
      msg: `已将 ${count} 道自定义题目写入本地 IndexedDB 题库！现在可直接去「刷题」页面练习。`,
    });
  };

  const createBlankNote = () => {
    const now = new Date().toISOString();
    setEditingNote({
      id: `note-${Date.now()}`,
      title: '未命名数二笔记',
      moduleId: defaultModule,
      content: '## 核心公式\n\n$$\\lim_{x\\to 0}\\frac{\\sin x}{x} = 1$$\n\n- 写下你的理解与易错点...',
      tags: ['手写笔记'],
      createdAt: now,
      updatedAt: now,
    });
  };

  const saveEditedNote = async () => {
    if (!editingNote) return;
    const updated = { ...editingNote, updatedAt: new Date().toISOString() };
    await db.customNotes.put(updated);
    notifyLocalChange();
    setSelectedNoteId(updated.id);
    setEditingNote(null);
    setFeedback({ type: 'ok', msg: '笔记已保存到本地 IndexedDB。' });
  };

  const deleteNote = async (id: string) => {
    await db.customNotes.delete(id);
    notifyLocalChange();
    if (selectedNoteId === id) setSelectedNoteId(null);
    if (editingNote?.id === id) setEditingNote(null);
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <section className="space-y-2">
        <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-[#1f1f1d] dark:text-white">
          导入中心与个人笔记库
        </h1>
        <p className="text-sm text-[#787774] dark:text-[#9b9a97]">
          拖拽上传 <code className="px-1 rounded bg-[#f1f0ec] dark:bg-[#2c2c2a]">.md</code> 笔记（自动解析 LaTeX 公式）或 <code className="px-1 rounded bg-[#f1f0ec] dark:bg-[#2c2c2a]">.json</code> 题库，全部本地持久化存储并支持 Gist 跨端同步。
        </p>
      </section>

      {/* Tabs */}
      <div className="flex flex-wrap gap-2 border-b border-[#ecebe7] dark:border-[#2e2e2c] pb-3">
        <button
          type="button"
          onClick={() => {
            setActiveTab('notes');
            setFeedback(null);
          }}
          className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs sm:text-sm font-medium transition ${
            activeTab === 'notes'
              ? 'bg-[#1f1f1d] dark:bg-white text-white dark:text-[#191919]'
              : 'bg-[#f7f6f3] dark:bg-[#252523] text-[#5c5a54] dark:text-[#c7c6c1]'
          }`}
        >
          <FileText className="w-4 h-4" />
          Markdown 笔记库 ({customNotes.length})
        </button>
        <button
          type="button"
          onClick={() => {
            setActiveTab('questions');
            setFeedback(null);
          }}
          className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs sm:text-sm font-medium transition ${
            activeTab === 'questions'
              ? 'bg-[#1f1f1d] dark:bg-white text-white dark:text-[#191919]'
              : 'bg-[#f7f6f3] dark:bg-[#252523] text-[#5c5a54] dark:text-[#c7c6c1]'
          }`}
        >
          <FileCode2 className="w-4 h-4" />
          JSON 题库批量导入 ({customQuestions.length})
        </button>
      </div>

      {feedback && (
        <div
          className={`rounded-xl px-4 py-3 text-xs sm:text-sm border flex items-center justify-between gap-2 ${
            feedback.type === 'ok'
              ? 'bg-emerald-50 dark:bg-emerald-950/35 border-emerald-200 dark:border-emerald-800/60 text-emerald-800 dark:text-emerald-200'
              : 'bg-rose-50 dark:bg-rose-950/35 border-rose-200 dark:border-rose-800/60 text-rose-800 dark:text-rose-200'
          }`}
        >
          <span>{feedback.msg}</span>
          {feedback.type === 'ok' && activeTab === 'questions' && !stagedQuestions && (
            <button
              type="button"
              onClick={() => navigate('/practice')}
              className="shrink-0 underline font-medium"
            >
              立即去刷题 →
            </button>
          )}
        </div>
      )}

      {/* ================= TAB 1: MARKDOWN NOTES ================= */}
      {activeTab === 'notes' && (
        <div className="space-y-5">
          {/* Drag & Drop Bar */}
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setDragging(true);
            }}
            onDragLeave={() => setDragging(false)}
            onDrop={(e) => {
              e.preventDefault();
              setDragging(false);
              handleMdFiles(e.dataTransfer.files);
            }}
            className={`rounded-2xl border-2 border-dashed p-5 sm:p-6 transition text-center space-y-3 ${
              dragging
                ? 'border-blue-500 bg-blue-50/60 dark:bg-blue-950/30'
                : 'border-[#deddd7] dark:border-[#383835] bg-[#fbfaf8] dark:bg-[#202020]'
            }`}
          >
            <Upload className="w-7 h-7 text-[#787774] mx-auto" />
            <div className="space-y-1">
              <div className="text-sm font-semibold text-[#1f1f1d] dark:text-white">
                拖拽或点击上传 <code className="px-1 rounded bg-[#ecebe7] dark:bg-[#2e2e2c]">.md</code> 高数笔记
              </div>
              <p className="text-xs text-[#787774] dark:text-[#9b9a97]">
                自动识别行内 <code className="font-mono">$...$</code> 与块级 <code className="font-mono">$$...$$</code> LaTeX 公式并存入本地 IndexedDB
              </p>
            </div>
            <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
              <select
                value={defaultModule}
                onChange={(e) => setDefaultModule(e.target.value as ModuleId)}
                className="text-xs px-2.5 py-2 rounded-lg border border-[#e5e4df] dark:border-[#343432] bg-white dark:bg-[#191919]"
                aria-label="归属章节"
              >
                {SYLLABUS_MODULES.map((m) => (
                  <option key={m.id} value={m.id}>
                    归属：{m.code} {m.shortTitle}
                  </option>
                ))}
              </select>

              <button
                type="button"
                onClick={() => mdInputRef.current?.click()}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-medium bg-[#1f1f1d] dark:bg-white text-white dark:text-[#191919]"
              >
                <Upload className="w-3.5 h-3.5" />
                选择 .md 文件
              </button>
              <button
                type="button"
                onClick={createBlankNote}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-medium border border-[#e5e4df] dark:border-[#343432] bg-white dark:bg-[#262624]"
              >
                <Plus className="w-3.5 h-3.5" />
                在线新建笔记
              </button>
              <button
                type="button"
                onClick={() => triggerTextDownload('math2lab-sample-note.md', SAMPLE_MD_NOTE)}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs text-[#787774] hover:text-[#1f1f1d] dark:hover:text-white"
              >
                <Download className="w-3.5 h-3.5" />
                下载示例 .md
              </button>
            </div>
            <input
              ref={mdInputRef}
              type="file"
              accept=".md,.markdown,.txt"
              multiple
              className="hidden"
              onChange={(e) => {
                handleMdFiles(e.target.files);
                e.target.value = '';
              }}
            />
          </div>

          {/* Editor OR Notes Split View */}
          {editingNote ? (
            <div className="rounded-2xl border border-[#eae9e5] dark:border-[#2e2e2c] bg-white dark:bg-[#202020] p-5 space-y-4">
              <div className="flex flex-wrap items-center gap-2.5 justify-between">
                <input
                  type="text"
                  value={editingNote.title}
                  onChange={(e) => setEditingNote({ ...editingNote, title: e.target.value })}
                  className="flex-1 min-w-[200px] text-base font-semibold px-3 py-1.5 rounded-lg border border-[#e5e4df] dark:border-[#343432] bg-[#fbfaf8] dark:bg-[#191919]"
                />
                <div className="flex items-center gap-2">
                  <select
                    value={editingNote.moduleId}
                    onChange={(e) =>
                      setEditingNote({ ...editingNote, moduleId: e.target.value as ModuleId })
                    }
                    className="text-xs px-2.5 py-2 rounded-lg border border-[#e5e4df] dark:border-[#343432] bg-white dark:bg-[#191919]"
                  >
                    {SYLLABUS_MODULES.map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.code} {m.shortTitle}
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    onClick={() => setEditingNote(null)}
                    className="px-3 py-1.5 rounded-lg text-xs border border-[#e5e4df] dark:border-[#343432]"
                  >
                    取消
                  </button>
                  <button
                    type="button"
                    onClick={saveEditedNote}
                    className="px-4 py-1.5 rounded-lg text-xs font-medium bg-blue-600 text-white hover:bg-blue-700"
                  >
                    保存笔记
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                <textarea
                  rows={14}
                  value={editingNote.content}
                  onChange={(e) => setEditingNote({ ...editingNote, content: e.target.value })}
                  className="w-full p-3.5 text-sm font-mono rounded-xl border border-[#e5e4df] dark:border-[#343432] bg-[#fbfaf8] dark:bg-[#191919] focus:outline-none focus:ring-2 focus:ring-blue-500/30"
                  placeholder="支持标准 Markdown 以及 $...$ / $$...$$ 公式..."
                />
                <div className="rounded-xl border border-[#ecebe7] dark:border-[#30302e] bg-white dark:bg-[#1a1a18] p-4 overflow-y-auto max-h-[380px]">
                  <div className="text-[11px] uppercase tracking-wider text-[#9b9a97] mb-2">
                    实时 KaTeX 渲染预览
                  </div>
                  <MarkdownMathView content={editingNote.content} />
                </div>
              </div>
            </div>
          ) : customNotes.length > 0 ? (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
              <div className="lg:col-span-4 space-y-2">
                {customNotes.map((n) => {
                  const active = selectedNote?.id === n.id;
                  return (
                    <button
                      key={n.id}
                      type="button"
                      onClick={() => setSelectedNoteId(n.id)}
                      className={`w-full text-left p-3.5 rounded-xl border transition ${
                        active
                          ? 'border-blue-500 bg-blue-50/50 dark:bg-blue-950/30'
                          : 'border-[#eae9e5] dark:border-[#2e2e2c] bg-white dark:bg-[#202020] hover:bg-[#faf9f6] dark:hover:bg-[#262624]'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[11px] font-mono px-1.5 py-0.5 rounded bg-[#f1f0ec] dark:bg-[#2c2c2a]">
                          {MODULE_MAP[n.moduleId].code}
                        </span>
                        <span className="text-[11px] text-[#9b9a97]">
                          {new Date(n.updatedAt).toLocaleDateString()}
                        </span>
                      </div>
                      <div className="text-sm font-semibold text-[#1f1f1d] dark:text-white mt-1.5 truncate">
                        {n.title}
                      </div>
                    </button>
                  );
                })}
              </div>

              {selectedNote && (
                <div className="lg:col-span-8 rounded-2xl border border-[#eae9e5] dark:border-[#2e2e2c] bg-white dark:bg-[#202020] p-5 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[#f0efe9] dark:border-[#2c2c2a]">
                    <div>
                      <span className="text-[11px] font-mono text-[#787774]">
                        {MODULE_MAP[selectedNote.moduleId].code} · {MODULE_MAP[selectedNote.moduleId].title}
                      </span>
                      <h2 className="text-lg font-bold text-[#1f1f1d] dark:text-white">
                        {selectedNote.title}
                      </h2>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => setEditingNote(selectedNote)}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs border border-[#e5e4df] dark:border-[#343432] hover:bg-[#f7f6f3] dark:hover:bg-[#2a2a28]"
                      >
                        <PenLine className="w-3.5 h-3.5" />
                        编辑
                      </button>
                      <button
                        type="button"
                        onClick={() => deleteNote(selectedNote.id)}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs text-rose-600 dark:text-rose-400 border border-rose-200 dark:border-rose-900/50 hover:bg-rose-50 dark:hover:bg-rose-950/40"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        删除
                      </button>
                    </div>
                  </div>
                  <MarkdownMathView content={selectedNote.content} />
                </div>
              )}
            </div>
          ) : (
            <div className="text-center py-8 text-xs text-[#787774]">
              还没有自定义笔记。你可以拖拽本地 <code className="font-mono">.md</code> 文件到上方，或点击「在线新建笔记」。
            </div>
          )}
        </div>
      )}

      {/* ================= TAB 2: JSON QUESTION IMPORT ================= */}
      {activeTab === 'questions' && (
        <div className="space-y-5">
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setDragging(true);
            }}
            onDragLeave={() => setDragging(false)}
            onDrop={(e) => {
              e.preventDefault();
              setDragging(false);
              handleJsonFile(e.dataTransfer.files?.[0] ?? null);
            }}
            className={`rounded-2xl border-2 border-dashed p-5 sm:p-6 transition text-center space-y-3 ${
              dragging
                ? 'border-blue-500 bg-blue-50/60 dark:bg-blue-950/30'
                : 'border-[#deddd7] dark:border-[#383835] bg-[#fbfaf8] dark:bg-[#202020]'
            }`}
          >
            <FileCode2 className="w-7 h-7 text-[#787774] mx-auto" />
            <div className="space-y-1">
              <div className="text-sm font-semibold text-[#1f1f1d] dark:text-white">
                拖拽或上传标准 <code className="px-1 rounded bg-[#ecebe7] dark:bg-[#2e2e2c]">.json</code> 题库文件
              </div>
              <p className="text-xs text-[#787774] dark:text-[#9b9a97]">
                系统会自动校验数二章节范围（支持 m0~m6，含高数与线性代数），批量扩充至本地刷题库
              </p>
            </div>
            <div className="flex flex-wrap justify-center gap-2 pt-1">
              <button
                type="button"
                onClick={() => jsonInputRef.current?.click()}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-medium bg-[#1f1f1d] dark:bg-white text-white dark:text-[#191919]"
              >
                <Upload className="w-3.5 h-3.5" />
                选择 .json 题库
              </button>
              <button
                type="button"
                onClick={() =>
                  triggerJsonDownload('math2lab-question-template.json', SAMPLE_QUESTION_TEMPLATE)
                }
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-medium border border-[#e5e4df] dark:border-[#343432] bg-white dark:bg-[#262624]"
              >
                <Download className="w-3.5 h-3.5" />
                下载标准 JSON 题库模板
              </button>
            </div>
            <input
              ref={jsonInputRef}
              type="file"
              accept=".json,application/json"
              className="hidden"
              onChange={(e) => {
                handleJsonFile(e.target.files?.[0] ?? null);
                e.target.value = '';
              }}
            />
          </div>

          {/* Preview Staged Questions */}
          {stagedQuestions && stagedQuestions.length > 0 && (
            <div className="rounded-2xl border border-blue-200 dark:border-blue-800/60 bg-blue-50/40 dark:bg-blue-950/20 p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="text-sm font-semibold text-blue-900 dark:text-blue-200">
                  待导入预览（{stagedQuestions.length} 道题）
                </div>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => setStagedQuestions(null)}
                    className="px-3 py-1.5 rounded-lg text-xs border border-[#e5e4df] dark:border-[#343432] bg-white dark:bg-[#202020]"
                  >
                    取消
                  </button>
                  <button
                    type="button"
                    onClick={confirmImportQuestions}
                    className="inline-flex items-center gap-1 px-4 py-1.5 rounded-lg text-xs font-medium bg-blue-600 text-white hover:bg-blue-700"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    确认批量导入
                  </button>
                </div>
              </div>
              <div className="space-y-2 max-h-72 overflow-y-auto">
                {stagedQuestions.map((q) => (
                  <div
                    key={q.id}
                    className="p-3 rounded-xl bg-white dark:bg-[#202020] border border-[#ecebe7] dark:border-[#30302e] text-xs space-y-1"
                  >
                    <div className="flex items-center gap-2">
                      <span className="font-mono px-1.5 py-0.5 rounded bg-[#f1f0ec] dark:bg-[#2c2c2a]">
                        {MODULE_MAP[q.moduleId].code}
                      </span>
                      <span className="font-semibold">{q.title}</span>
                    </div>
                    <MathText text={q.stem} className="text-[#5c5a54] dark:text-[#b8b7b2]" />
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Already Imported Questions */}
          <div className="space-y-3">
            <h2 className="text-sm font-semibold text-[#1f1f1d] dark:text-white">
              已导入的自定义题目（{customQuestions.length}）
            </h2>
            {customQuestions.length === 0 ? (
              <div className="text-xs text-[#787774] py-4">
                暂未导入自定义题目。你可以先点击上方「下载标准 JSON 题库模板」查看字段结构。
              </div>
            ) : (
              <div className="space-y-2.5">
                {customQuestions.map((q) => (
                  <div
                    key={q.id}
                    className="p-3.5 rounded-xl border border-[#eae9e5] dark:border-[#2e2e2c] bg-white dark:bg-[#202020] flex items-start justify-between gap-3"
                  >
                    <div className="space-y-1 min-w-0">
                      <div className="flex items-center gap-2 text-xs">
                        <span className="font-mono px-1.5 py-0.5 rounded bg-[#f1f0ec] dark:bg-[#2c2c2a]">
                          {MODULE_MAP[q.moduleId].code}
                        </span>
                        <span className="font-semibold text-[#1f1f1d] dark:text-white">
                          {q.title}
                        </span>
                      </div>
                      <div className="text-xs text-[#5c5a54] dark:text-[#b8b7b2]">
                        <MathText text={q.stem} />
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={async () => {
                        await db.customQuestions.delete(q.id);
                        notifyLocalChange();
                      }}
                      className="p-1.5 rounded-lg text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 shrink-0"
                      aria-label="删除自定义题目"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
