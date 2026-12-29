import { DEFAULT_AI_CONFIG, getSetting, getSettingSync } from '../db/database';
import type { AiConfig, Question } from '../types';

export function getAiConfigSync(): AiConfig {
  return getSettingSync<AiConfig>('aiConfig', DEFAULT_AI_CONFIG);
}

export async function getAiConfig(): Promise<AiConfig> {
  return getSetting<AiConfig>('aiConfig', DEFAULT_AI_CONFIG);
}

function buildChatEndpoint(baseUrl: string): string {
  const clean = baseUrl.trim().replace(/\/+$/, '');
  return clean.endsWith('/chat/completions') ? clean : `${clean}/chat/completions`;
}

export async function askAiAboutStep(params: {
  question: Question;
  stepLabel: string;
  stepContent: string;
  userFollowUp: string;
  config?: AiConfig;
}): Promise<string> {
  const cfg = params.config ?? (await getAiConfig());
  if (!cfg.enabled) {
    throw new Error('AI_DISABLED');
  }
  if (!cfg.baseUrl.trim() || !cfg.apiKey.trim() || !cfg.model.trim()) {
    throw new Error('AI_INCOMPLETE');
  }

  const endpoint = buildChatEndpoint(cfg.baseUrl);

  const systemPrompt = [
    '你是一位极有耐心、擅长辅导“考研数学二（高等数学 + 线性代数）零基础学生”的数学助教。',
    '要求：',
    '1. 严格紧扣考研数学二大纲，不要引入数一/数三超纲概念（如无穷级数、空间解析几何、三重积分、曲线曲面积分）。',
    '2. 解释要通俗、分步、不跳步，重点讲清楚“为什么要做这一步变形”以及“用到了哪个前置公式”。',
    '3. 所有数学公式请使用标准的 LaTeX 语法：行内用 $...$，独立公式块用 $$...$$。',
  ].join('\n');

  const userPrompt = [
    `【当前题目】${params.question.title}`,
    `题干：${params.question.stem}`,
    params.question.options?.length
      ? `选项：${params.question.options.map((o) => `${o.label}. ${o.text}`).join('  ')}`
      : '',
    `标准答案：${params.question.answer}`,
    '',
    `【我卡壳的步骤】${params.stepLabel}`,
    `步骤内容：${params.stepContent}`,
    '',
    `【我的追问】${params.userFollowUp.trim() || '这一步为什么可以这样变形？请用最通俗的零基础方式拆解给我看。'}`,
  ]
    .filter(Boolean)
    .join('\n');

  const res = await fetch(endpoint, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${cfg.apiKey.trim()}`,
    },
    body: JSON.stringify({
      model: cfg.model.trim(),
      temperature: 0.3,
      messages: [
        { role: 'system', content: systemPrompt },
        { role: 'user', content: userPrompt },
      ],
    }),
  });

  if (!res.ok) {
    const body = await res.text();
    throw new Error(`接口请求失败（HTTP ${res.status}）：${body.slice(0, 200)}`);
  }

  const data = (await res.json()) as {
    choices?: { message?: { content?: string } }[];
  };
  const answer = data.choices?.[0]?.message?.content?.trim();
  if (!answer) {
    throw new Error('AI 接口返回了空内容，请检查 Model Name 或接口兼容性。');
  }
  return answer;
}

export async function testAiConnection(cfg: AiConfig): Promise<string> {
  if (!cfg.baseUrl.trim() || !cfg.apiKey.trim() || !cfg.model.trim()) {
    throw new Error('请完整填写 Base URL、API Key 与 Model Name');
  }
  const endpoint = buildChatEndpoint(cfg.baseUrl);
  const res = await fetch(endpoint, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${cfg.apiKey.trim()}`,
    },
    body: JSON.stringify({
      model: cfg.model.trim(),
      max_tokens: 40,
      messages: [{ role: 'user', content: '请用一句话回复：Math2Lab 连接成功，并写出 $\\lim_{x\\to 0}\\frac{\\sin x}{x}=1$。' }],
    }),
  });
  if (!res.ok) {
    const body = await res.text();
    throw new Error(`连接失败（HTTP ${res.status}）：${body.slice(0, 180)}`);
  }
  const data = (await res.json()) as { choices?: { message?: { content?: string } }[] };
  return data.choices?.[0]?.message?.content?.trim() || '连接成功！';
}
