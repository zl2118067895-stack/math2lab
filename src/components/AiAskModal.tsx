import React, { useEffect, useState } from 'react';
import { useIosNavigate } from '../utils/iosTransition';
import { Bot, Loader2, Send, Settings, Sparkles, X } from 'lucide-react';
import type { AiConfig, Question } from '../types';
import { askAiAboutStep, getAiConfig } from '../services/aiTutor';
import { MarkdownMathView } from './MarkdownMathView';
import { MathText } from './MathText';

interface AiAskModalProps {
  open: boolean;
  onClose: () => void;
  question: Question | null;
  stepLabel: string;
  stepContent: string;
}

const QUICK_PROMPTS = [
  '这一步为什么可以这样变形？请零基础拆解',
  '这里用到了哪个前置公式或定理？',
  '有没有更容易记住的思路或防踩坑提醒？',
];

export const AiAskModal: React.FC<AiAskModalProps> = ({
  open,
  onClose,
  question,
  stepLabel,
  stepContent,
}) => {
  const navigate = useIosNavigate();
  const [config, setConfig] = useState<AiConfig | null>(null);
  const [followUp, setFollowUp] = useState('');
  const [loading, setLoading] = useState(false);
  const [reply, setReply] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open) return;
    setReply('');
    setError('');
    setFollowUp('');
    getAiConfig().then(setConfig);
  }, [open, question?.id, stepLabel]);

  if (!open || !question) return null;

  const isConfigured = Boolean(
    config?.enabled && config.baseUrl.trim() && config.apiKey.trim() && config.model.trim()
  );

  const handleAsk = async (promptText?: string) => {
    const qText = (promptText ?? followUp).trim() || QUICK_PROMPTS[0];
    setFollowUp(qText);
    setLoading(true);
    setError('');
    setReply('');
    try {
      const answer = await askAiAboutStep({
        question,
        stepLabel,
        stepContent,
        userFollowUp: qText,
        config: config ?? undefined,
      });
      setReply(answer);
    } catch (err) {
      setError(err instanceof Error ? err.message : '请求失败，请检查网络或 AI 设置');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/40 backdrop-blur-[2px] p-0 sm:p-4"
      onClick={onClose}
    >
      <div
        className="w-full sm:max-w-xl max-h-[88vh] flex flex-col rounded-t-[26px] sm:rounded-[24px] ios-sheet-glass border border-black/[0.08] dark:border-white/[0.12] shadow-2xl overflow-hidden pb-safe"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Mobile iOS Sheet Grabber */}
        <div className="sm:hidden pt-2 flex justify-center">
          <div className="w-9 h-1 rounded-full bg-black/15 dark:bg-white/25" />
        </div>
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-black/[0.06] dark:border-white/[0.08]">
          <div className="flex items-center gap-2">
            <div className="w-7 h-7 rounded-lg bg-blue-50 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400 flex items-center justify-center">
              <Sparkles className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-sm font-semibold text-[#1f1f1d] dark:text-white">
                AI 追问这一步
              </h3>
              <p className="text-xs text-[#787774] dark:text-[#9b9a97]">{stepLabel}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-[#787774] hover:bg-[#f1f0ec] dark:hover:bg-[#2c2c2a]"
            aria-label="关闭"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="p-5 overflow-y-auto space-y-4">
          {/* Context snapshot */}
          <div className="rounded-xl bg-[#f7f6f3] dark:bg-[#262624] border border-[#ecebe7] dark:border-[#323230] p-3.5 text-sm">
            <div className="text-xs font-medium text-[#787774] dark:text-[#9b9a97] mb-1">
              当前定位步骤
            </div>
            <MathText text={stepContent} className="text-[#37352f] dark:text-[#e6e6e4]" />
          </div>

          {!isConfigured ? (
            <div className="rounded-xl border border-amber-200 dark:border-amber-800/60 bg-amber-50/70 dark:bg-amber-950/30 p-4 space-y-3">
              <div className="flex items-start gap-2.5">
                <Bot className="w-5 h-5 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
                <div className="space-y-1.5 text-sm">
                  <div className="font-semibold text-amber-900 dark:text-amber-200">
                    尚未启用 AI 分步答疑接口（默认关闭）
                  </div>
                  <p className="text-amber-800/90 dark:text-amber-300/90 leading-relaxed text-xs sm:text-sm">
                    Math2Lab 坚持纯前端零后端架构。你可以在「设置」中填入兼容 OpenAI 格式的{' '}
                    <code className="px-1 rounded bg-amber-100 dark:bg-amber-900/50">Base URL</code>、
                    <code className="px-1 rounded bg-amber-100 dark:bg-amber-900/50">API Key</code>（例如
                    DeepSeek、SiliconFlow、OpenRouter 或 OpenAI）和{' '}
                    <code className="px-1 rounded bg-amber-100 dark:bg-amber-900/50">Model Name</code>。
                    密钥仅保存在你的本地浏览器中，直接从前端发请求，不经过任何第三方中转服务器。
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  onClose();
                  navigate('/settings');
                }}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-medium bg-[#1f1f1d] dark:bg-white text-white dark:text-[#191919] hover:opacity-90 transition"
              >
                <Settings className="w-3.5 h-3.5" />
                前往设置页配置 AI 接口
              </button>
            </div>
          ) : (
            <>
              <div className="flex flex-wrap gap-1.5">
                {QUICK_PROMPTS.map((qp) => (
                  <button
                    key={qp}
                    type="button"
                    disabled={loading}
                    onClick={() => handleAsk(qp)}
                    className="text-xs px-2.5 py-1.5 rounded-lg border border-[#e5e4df] dark:border-[#343432] bg-white dark:bg-[#262624] hover:border-blue-400 dark:hover:border-blue-500 text-[#4a4842] dark:text-[#d4d3ce] transition text-left"
                  >
                    {qp}
                  </button>
                ))}
              </div>

              <div className="flex gap-2">
                <input
                  type="text"
                  value={followUp}
                  onChange={(e) => setFollowUp(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && !loading) handleAsk();
                  }}
                  placeholder="输入你的困惑，例如：为什么这一步要乘以 1/x'(t)？"
                  className="flex-1 px-3 py-2 text-sm rounded-lg border border-[#e5e4df] dark:border-[#353532] bg-white dark:bg-[#191919] focus:outline-none focus:ring-2 focus:ring-blue-500/40"
                />
                <button
                  type="button"
                  disabled={loading}
                  onClick={() => handleAsk()}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-sm font-medium bg-blue-600 text-white hover:bg-blue-700 disabled:opacity-50 transition shrink-0"
                >
                  {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
                  发送
                </button>
              </div>

              {error && (
                <div className="rounded-lg bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800/60 p-3 text-xs text-rose-700 dark:text-rose-300">
                  {error}
                </div>
              )}

              {loading && (
                <div className="flex items-center gap-2 text-sm text-[#787774] py-4 justify-center">
                  <Loader2 className="w-4 h-4 animate-spin text-blue-500" />
                  <span>正在向 {config?.model} 请求分步讲解...</span>
                </div>
              )}

              {reply && (
                <div className="rounded-xl border border-blue-100 dark:border-blue-900/40 bg-blue-50/40 dark:bg-blue-950/20 p-4">
                  <div className="text-xs font-medium text-blue-700 dark:text-blue-400 mb-2 flex items-center gap-1.5">
                    <Bot className="w-3.5 h-3.5" />
                    AI 助教分步解答（{config?.model}）
                  </div>
                  <MarkdownMathView content={reply} />
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
};
