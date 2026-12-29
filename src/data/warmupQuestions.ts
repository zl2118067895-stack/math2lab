import { ELEMENTARY_WARMUP_QUESTIONS } from './warmupElementary';
import { MIDDLE_WARMUP_QUESTIONS } from './warmupMiddle';
import { HIGH_WARMUP_QUESTIONS } from './warmupHigh';

export type WarmupStage = 'elementary' | 'middle' | 'high';

export interface WarmupQuestion {
  id: string;
  stage: WarmupStage;
  category: string;
  title: string;
  stem: string;
  options: { label: string; text: string }[];
  answer: string;
  hint: string;
  explanation: string;
  detailedSteps: string[];
  wrongOptionNotes?: string[];
  memoryRule?: string;
  calculusLink: string;
}

export const WARMUP_STAGE_META: Record<
  WarmupStage,
  { label: string; short: string; badge: string; desc: string }
> = {
  elementary: {
    label: '小学计算急救',
    short: '小学',
    badge: '正负数 · 分数 · 括号',
    desc: '彻底解决异分母通分、分数除法、去括号变号与正负号算错的底层痛点。',
  },
  middle: {
    label: '初中代数急救',
    short: '初中',
    badge: '因式分解 · 方程 · 指数根式',
    desc: '打通完全平方、十字相乘、负/分数指数幂与不等式变号——高数变形的地基。',
  },
  high: {
    label: '高中衔接急救',
    short: '高中',
    badge: '指对数 · 弧度三角 · 配方直线',
    desc: '补牢对数运算、特殊角三角值、弧度制、二次配方与切线点斜式，无缝衔接高数。',
  },
};

export const WARMUP_QUESTIONS: WarmupQuestion[] = [
  ...ELEMENTARY_WARMUP_QUESTIONS,
  ...MIDDLE_WARMUP_QUESTIONS,
  ...HIGH_WARMUP_QUESTIONS,
];

// ===================== 无限随机计算热身生成器 =====================
function randInt(min: number, max: number): number {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

function gcd(a: number, b: number): number {
  let x = Math.abs(a);
  let y = Math.abs(b);
  while (y !== 0) {
    const t = y;
    y = x % y;
    x = t;
  }
  return x || 1;
}

function formatFrac(num: number, den: number): string {
  if (den < 0) {
    num = -num;
    den = -den;
  }
  if (num === 0) return '0';
  const g = gcd(num, den);
  const n = num / g;
  const d = den / g;
  if (d === 1) return `${n}`;
  return n < 0 ? `-\\frac{${-n}}{${d}}` : `\\frac{${n}}{${d}}`;
}

function shuffle<T>(arr: T[]): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function buildChoiceOptions(correctText: string, wrongCandidates: string[]): {
  options: { label: string; text: string }[];
  answer: string;
} {
  const uniqueWrongs: string[] = [];
  for (const w of wrongCandidates) {
    if (w !== correctText && !uniqueWrongs.includes(w)) {
      uniqueWrongs.push(w);
    }
    if (uniqueWrongs.length === 3) break;
  }
  let extra = 1;
  while (uniqueWrongs.length < 3) {
    const cand = `$${extra + 7}$`;
    if (cand !== correctText && !uniqueWrongs.includes(cand)) {
      uniqueWrongs.push(cand);
    }
    extra++;
  }
  const labels = ['A', 'B', 'C', 'D'];
  const all = shuffle([correctText, ...uniqueWrongs]);
  const options = all.map((text, idx) => ({ label: labels[idx], text }));
  const answer = options.find((o) => o.text === correctText)!.label;
  return { options, answer };
}

export function generateRandomWarmupQuestion(stage: WarmupStage): WarmupQuestion {
  const uid = `rand-${stage}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;

  if (stage === 'elementary') {
    const kind = randInt(0, 3);
    if (kind === 0) {
      const dens = [2, 3, 4, 5, 6];
      const d1 = dens[randInt(0, 2)];
      const d2 = dens[randInt(2, 4)];
      const n1 = randInt(1, d1 - 1);
      const n2 = randInt(1, d2 - 1);
      const isAdd = Math.random() > 0.4;
      const num = isAdd ? n1 * d2 + n2 * d1 : n1 * d2 - n2 * d1;
      const den = d1 * d2;
      const ansFrac = formatFrac(num, den);
      const correct = `$${ansFrac}$`;
      const trap1 = `$${formatFrac(isAdd ? n1 + n2 : n1 - n2, d1 + d2)}$`;
      const trap2 = `$${formatFrac(isAdd ? n1 * d2 - n2 * d1 : n1 * d2 + n2 * d1, den)}$`;
      const trap3 = `$${formatFrac(num + 1, den)}$`;
      const trap4 = `$${formatFrac(num - 1, den)}$`;
      const { options, answer } = buildChoiceOptions(correct, [trap1, trap2, trap3, trap4]);
      const op = isAdd ? '+' : '-';
      return {
        id: uid,
        stage,
        category: '随机热身 · 分数通分',
        title: '异分母分数加减运算',
        stem: `计算 $${formatFrac(n1, d1)} ${op} ${formatFrac(n2, d2)} =$（ ）。`,
        options,
        answer,
        hint: `先通分成公分母 ${den}，再对分子做${isAdd ? '加法' : '减法'}并约分。`,
        explanation: `通分得 $\\frac{${n1 * d2}}{${den}} ${op} \\frac{${n2 * d1}}{${den}} = ${ansFrac}$。`,
        detailedSteps: [
          `找公分母：将两个分母相乘得到公分母 $${d1} \\times ${d2} = ${den}$。`,
          `分别通分（分子分母同乘一个数）：$$${formatFrac(n1, d1)} = \\frac{${n1}\\times ${d2}}{${den}} = \\frac{${n1 * d2}}{${den}},\\qquad ${formatFrac(n2, d2)} = \\frac{${n2}\\times ${d1}}{${den}} = \\frac{${n2 * d1}}{${den}}$$`,
          `分母 $${den}$ 保持不变，分子直接做${isAdd ? '加法' : '减法'}：$$\\frac{${n1 * d2} ${op} ${n2 * d1}}{${den}} = \\frac{${num}}{${den}} = ${ansFrac}$$`,
        ],
        memoryRule: '异分母加减先通分，分母不变分子算，最后化最简！',
        calculusLink: '定积分算上下限差值每天必练的手感！',
      };
    }

    if (kind === 1) {
      const a = randInt(2, 9);
      const b = randInt(1, 8);
      const c = randInt(3, 12);
      const val = a - (b - c);
      const correct = `$${val}$`;
      const { options, answer } = buildChoiceOptions(correct, [
        `$${a - b - c}$`,
        `$${a + b - c}$`,
        `$${-val}$`,
        `$${val + 2}$`,
      ]);
      return {
        id: uid,
        stage,
        category: '随机热身 · 去括号变号',
        title: '带负号的括号运算',
        stem: `计算 $${a} - (${b} - ${c}) =$（ ）。`,
        options,
        answer,
        hint: `括号前面是减号，去掉括号后里面两项都要变号：$-${b} + ${c}$！`,
        explanation: `去括号变号得 $${a} - ${b} + ${c} = ${val}$。`,
        detailedSteps: [
          `方法一（先算括号里）：$${b} - ${c} = ${b - c}$，再算 $${a} - (${b - c}) = ${a} ${b - c < 0 ? `+ ${-(b - c)}` : `- ${b - c}`} = ${val}$。`,
          `方法二（去括号变号）：括号前是负号，拆开括号时 $+${b}$ 变 $-${b}$，$-${c}$ 变 $+${c}$：$$${a} - ${b} + ${c} = ${val}$$`,
        ],
        memoryRule: '括号前是负号，拆括号时里面每一项都要变号！',
        calculusLink: '牛顿-莱布尼茨公式 $F(b) - F(a)$ 防止符号算反。',
      };
    }

    if (kind === 2) {
      const n1 = randInt(1, 5);
      const d1 = randInt(2, 6);
      const n2 = randInt(2, 6);
      const d2 = randInt(2, 7);
      const ansFrac = formatFrac(n1 * d2, d1 * n2);
      const correct = `$${ansFrac}$`;
      const { options, answer } = buildChoiceOptions(correct, [
        `$${formatFrac(n1 * n2, d1 * d2)}$`,
        `$${formatFrac(d1 * n2, n1 * d2)}$`,
        `$${formatFrac(n1 * d2 + 1, d1 * n2)}$`,
        `$${formatFrac(n1 + d2, d1 + n2)}$`,
      ]);
      return {
        id: uid,
        stage,
        category: '随机热身 · 分数除法',
        title: '分数除法变乘倒数',
        stem: `计算 $${formatFrac(n1, d1)} \\div ${formatFrac(n2, d2)} =$（ ）。`,
        options,
        answer,
        hint: `除以分数等于乘以它的倒数：把 $\\div ${formatFrac(n2, d2)}$ 改为 $\\times ${formatFrac(d2, n2)}$！`,
        explanation: `$${formatFrac(n1, d1)} \\times ${formatFrac(d2, n2)} = ${ansFrac}$。`,
        detailedSteps: [
          `保持前面的分数 $${formatFrac(n1, d1)}$ 不变，除号变乘号，后面的除数上下颠倒成倒数 $${formatFrac(d2, n2)}$。`,
          `分子乘分子、分母乘分母：$$\\frac{${n1} \\times ${d2}}{${d1} \\times ${n2}} = \\frac{${n1 * d2}}{${d1 * n2}}$$`,
          `分子分母同除以最大公因数约分，化为最简结果 $${ansFrac}$。`,
        ],
        memoryRule: '前不变、除变乘、后颠倒！',
        calculusLink: '幂函数积分除以新指数时高频使用。',
      };
    }

    const a = randInt(2, 5);
    const b = randInt(2, 5);
    const val = -(a * a) + b * b;
    const correct = `$${val}$`;
    const { options, answer } = buildChoiceOptions(correct, [
      `$${a * a + b * b}$`,
      `$${-(a * a) - b * b}$`,
      `$${a * a - b * b}$`,
      `$${val + 2}$`,
    ]);
    return {
      id: uid,
      stage,
      category: '随机热身 · 乘方符号',
      title: '区分有无括号的平方',
      stem: `计算 $-${a}^2 + (-${b})^2 =$（ ）。`,
      options,
      answer,
      hint: `$-${a}^2 = -${a * a}$，而 $(-${b})^2 = +${b * b}$！`,
      explanation: `$-${a}^2 + (-${b})^2 = -${a * a} + ${b * b} = ${val}$。`,
      detailedSteps: [
        `第一项 $-${a}^2$ 没有括号，平方只作用在 $${a}$ 上：$-${a}^2 = -(${a}\\times ${a}) = -${a * a}$。`,
        `第二项 $(-${b})^2$ 有括号，连负号一起平方，负负得正：$(-${b})\\times(-${b}) = +${b * b}$。`,
        `相加得 $-${a * a} + ${b * b} = ${val}$。`,
      ],
      memoryRule: '没括号平方不管负号，有括号连负号一起平方！',
      calculusLink: '多项式代值计算防符号失误。',
    };
  }

  if (stage === 'middle') {
    const kind = randInt(0, 3);
    if (kind === 0) {
      const nonZeroRoots = [-4, -3, -2, -1, 1, 2, 3, 4, 5];
      const r1 = nonZeroRoots[randInt(0, nonZeroRoots.length - 1)];
      let r2 = nonZeroRoots[randInt(0, nonZeroRoots.length - 1)];
      if (r2 === r1) r2 = r1 === 5 ? -1 : r1 + 1 === 0 ? 1 : r1 + 1;
      const b = -(r1 + r2);
      const c = r1 * r2;
      const bStr = b === 0 ? '' : b > 0 ? (b === 1 ? '+ x' : `+ ${b}x`) : b === -1 ? '- x' : `- ${-b}x`;
      const cStr = c === 0 ? '' : c > 0 ? `+ ${c}` : `- ${-c}`;
      const [s1, s2] = r1 < r2 ? [r1, r2] : [r2, r1];
      const correct = `$x_1 = ${s1},\\ x_2 = ${s2}$`;
      const { options, answer } = buildChoiceOptions(correct, [
        `$x_1 = ${-s2},\\ x_2 = ${-s1}$`,
        `$x_1 = ${s1 + 1},\\ x_2 = ${s2 - 1}$`,
        `$x_1 = ${s1},\\ x_2 = ${-s2}$`,
        `$x_1 = ${s1 - 1},\\ x_2 = ${s2 + 1}$`,
      ]);
      const p1 = -s1;
      const p2 = -s2;
      return {
        id: uid,
        stage,
        category: '随机热身 · 十字相乘',
        title: '快速解一元二次方程',
        stem: `方程 $x^2 ${bStr} ${cStr} = 0$ 的两个根是（ ）。`,
        options,
        answer,
        hint: `找两个数乘积为 $${c}$、相加为 $${b}$！`,
        explanation: `因式分解得 $(x ${p1 >= 0 ? `+ ${p1}` : `- ${-p1}`})(x ${p2 >= 0 ? `+ ${p2}` : `- ${-p2}`}) = 0$，解得 $x_1=${s1},\\ x_2=${s2}$。`,
        detailedSteps: [
          `用十字相乘法，找两个数 $p, q$ 使 $p\\cdot q = ${c}$ 且 $p + q = ${b}$，易凑得 $p = ${p1},\\ q = ${p2}$。`,
          `写成两括号相乘：$$(x ${p1 >= 0 ? `+ ${p1}` : `- ${-p1}`})(x ${p2 >= 0 ? `+ ${p2}` : `- ${-p2}`}) = 0$$`,
          `分别令每个括号等于 $0$ 并移项变号，解得 $x_1 = ${s1},\\ x_2 = ${s2}$。`,
        ],
        memoryRule: '拆常数项凑中间项，解根记得把括号里的数取相反数！',
        calculusLink: '二阶常系数微分方程求特征根几乎每次必解！',
      };
    }

    if (kind === 1) {
      const a = randInt(2, 6);
      const isPlus = Math.random() > 0.5;
      const sign = isPlus ? '+' : '-';
      const correct = `$x^2 ${sign} ${2 * a}x + ${a * a}$`;
      const { options, answer } = buildChoiceOptions(correct, [
        `$x^2 ${sign} ${a * a}$`,
        `$x^2 ${sign} ${a}x + ${a * a}$`,
        `$x^2 ${isPlus ? '-' : '+'} ${2 * a}x + ${a * a}$`,
        `$x^2 ${sign} ${2 * a}x - ${a * a}$`,
      ]);
      return {
        id: uid,
        stage,
        category: '随机热身 · 完全平方',
        title: '完全平方展开防漏 2ab',
        stem: `展开 $(x ${sign} ${a})^2 =$（ ）。`,
        options,
        answer,
        hint: `套用 $(a ${sign} b)^2 = a^2 ${sign} 2ab + b^2$，中间项系数是 $2\\times ${a} = ${2 * a}$！`,
        explanation: `$(x ${sign} ${a})^2 = x^2 ${sign} ${2 * a}x + ${a * a}$。`,
        detailedSteps: [
          `对照完全平方公式 $(a ${sign} b)^2 = a^2 ${sign} 2ab + b^2$，这里 $a = x,\\ b = ${a}$。`,
          `分别算出三项：首平方 $x^2$，二倍乘积 $${sign} 2\\cdot x\\cdot ${a} = ${sign} ${2 * a}x$，尾平方 $+${a}^2 = +${a * a}$。`,
          `拼接得 $x^2 ${sign} ${2 * a}x + ${a * a}$。`,
        ],
        memoryRule: '首平方、尾平方、二倍乘积放中央，尾平方永远加号！',
        calculusLink: '积分展开与圆域方程展开必用。',
      };
    }

    if (kind === 2) {
      const n = [2, 3, 4][randInt(0, 2)];
      const m = randInt(1, 5);
      const inDen = Math.random() > 0.35;
      const expStr = formatFrac(inDen ? -m : m, n);
      const rootLatex = n === 2 ? `\\sqrt{x${m > 1 ? `^${m}` : ''}}` : `\\sqrt[${n}]{x${m > 1 ? `^${m}` : ''}}`;
      const expr = inDen ? `\\frac{1}{${rootLatex}}` : rootLatex;
      const correct = `$x^{${expStr}}$`;
      const { options, answer } = buildChoiceOptions(correct, [
        `$x^{${formatFrac(inDen ? m : -m, n)}}$`,
        `$x^{${formatFrac(inDen ? -n : n, m)}}$`,
        `$x^{${formatFrac(inDen ? -m - 1 : m + 1, n)}}$`,
        `$-x^{${formatFrac(m, n)}}$`,
      ]);
      return {
        id: uid,
        stage,
        category: '随机热身 · 指数转化',
        title: '根式/分式转化为幂函数',
        stem: `当 $x > 0$ 时，将 $${expr}$ 改写为 $x^k$ 的形式是（ ）。`,
        options,
        answer,
        hint: `根号次方放分母（$\\sqrt[${n}]{x^${m}} = x^{${formatFrac(m, n)}}$），在分母里就给指数加负号！`,
        explanation: `$${expr} = x^{${expStr}}$。`,
        detailedSteps: [
          `先把根式按“内上外下”写成正分数指数：$${rootLatex} = x^{${formatFrac(m, n)}}$。`,
          inDen
            ? `因为它在分母上，按负指数取倒数法则把指数加上负号：$$\\frac{1}{x^{${formatFrac(m, n)}}} = x^{${expStr}}$$`
            : `它就在分子位置，不需要加负号，直接得 $x^{${expStr}}$。`,
        ],
        memoryRule: '根号变分数指数（内上外下），在分母就给指数加负号！',
        calculusLink: '幂函数求导与不定积分的第一步变形。',
      };
    }

    const a = randInt(2, 5);
    const ansNum = randInt(-4, 4);
    const rhs = -a * ansNum;
    const isGt = Math.random() > 0.5;
    const sym = isGt ? '>' : '<';
    const flipped = isGt ? '<' : '>';
    const correct = `$x ${flipped} ${ansNum}$`;
    const { options, answer } = buildChoiceOptions(correct, [
      `$x ${sym} ${ansNum}$`,
      `$x ${flipped} ${-ansNum === ansNum ? ansNum + 1 : -ansNum}$`,
      `$x ${sym} ${-ansNum === ansNum ? ansNum - 1 : -ansNum}$`,
      `$x ${flipped} ${ansNum + 2}$`,
    ]);
    return {
      id: uid,
      stage,
      category: '随机热身 · 不等式变号',
      title: '负数系数一元一次不等式',
      stem: `解不等式 $-${a}x ${sym} ${rhs}$，解集是（ ）。`,
      options,
      answer,
      hint: `两边同时除以负数 $-${a}$，不等号方向必须从 $${sym}$ 翻转为 $${flipped}$！`,
      explanation: `两边同除以 $-${a}$ 并变号得 $x ${flipped} ${ansNum}$。`,
      detailedSteps: [
        `为了把 $x$ 的系数 $-${a}$ 化为 $1$，不等式两边同时除以负数 $-${a}$。`,
        `除以负数时，不等号必须调头（$${sym}$ 变 $${flipped}$）：$$x ${flipped} \\frac{${rhs}}{-${a}} = ${ansNum}$$`,
      ],
      memoryRule: '不等式乘除负数，不等号立刻调头！',
      calculusLink: '解 $f\'(x)>0$ 找单调区间时防符号翻车。',
    };
  }

  // 高中随机热身
  const kind = randInt(0, 2);
  if (kind === 0) {
    const table: { expr: string; ans: string; deg: string }[] = [
      { expr: '\\sin\\frac{\\pi}{6}', ans: '\\frac{1}{2}', deg: '30^\\circ' },
      { expr: '\\sin\\frac{\\pi}{4}', ans: '\\frac{\\sqrt{2}}{2}', deg: '45^\\circ' },
      { expr: '\\sin\\frac{\\pi}{3}', ans: '\\frac{\\sqrt{3}}{2}', deg: '60^\\circ' },
      { expr: '\\sin\\frac{\\pi}{2}', ans: '1', deg: '90^\\circ' },
      { expr: '\\cos\\frac{\\pi}{6}', ans: '\\frac{\\sqrt{3}}{2}', deg: '30^\\circ' },
      { expr: '\\cos\\frac{\\pi}{4}', ans: '\\frac{\\sqrt{2}}{2}', deg: '45^\\circ' },
      { expr: '\\cos\\frac{\\pi}{3}', ans: '\\frac{1}{2}', deg: '60^\\circ' },
      { expr: '\\cos\\pi', ans: '-1', deg: '180^\\circ' },
      { expr: '\\tan\\frac{\\pi}{4}', ans: '1', deg: '45^\\circ' },
      { expr: '\\tan\\frac{\\pi}{3}', ans: '\\sqrt{3}', deg: '60^\\circ' },
      { expr: '\\tan\\frac{\\pi}{6}', ans: '\\frac{\\sqrt{3}}{3}', deg: '30^\\circ' },
    ];
    const pick = table[randInt(0, table.length - 1)];
    const pool = ['0', '1', '-1', '\\frac{1}{2}', '\\frac{\\sqrt{2}}{2}', '\\frac{\\sqrt{3}}{2}', '\\sqrt{3}', '\\frac{\\sqrt{3}}{3}'];
    const correct = `$${pick.ans}$`;
    const { options, answer } = buildChoiceOptions(
      correct,
      shuffle(pool).map((p) => `$${p}$`)
    );
    return {
      id: uid,
      stage,
      category: '随机热身 · 特殊角三角值',
      title: '秒答弧度制特殊角三角值',
      stem: `计算 $${pick.expr} =$（ ）。`,
      options,
      answer,
      hint: `先把弧度换成角度：对应 $${pick.deg}$，再回忆特殊角三角值！`,
      explanation: `对应角度 $${pick.deg}$，结果 $${pick.expr} = ${pick.ans}$。`,
      detailedSteps: [
        `先用 $\\pi = 180^\\circ$ 将弧度转角度，对应 $${pick.deg}$。`,
        `对照特殊角三角表直接读出：$$${pick.expr} = ${pick.ans}$$`,
      ],
      memoryRule: '先心算 $180^\\circ\\div n$ 转角度，再套 1-2-3 口诀！',
      calculusLink: '定积分三角换元与极坐标积分上下限代值必用！',
    };
  }

  if (kind === 1) {
    const a = randInt(1, 5);
    const b = randInt(1, 5);
    const val = a + b;
    const correct = `$${val}$`;
    const { options, answer } = buildChoiceOptions(correct, [
      `$${a * b}$`,
      `$e^{${val}}$`,
      `$${val + 1}$`,
      `$${Math.abs(a - b) || 1}$`,
    ]);
    return {
      id: uid,
      stage,
      category: '随机热身 · 对数运算',
      title: '自然对数快速化简',
      stem: `计算 $\\ln(e^{${a}}) + \\ln(e^{${b}}) + \\ln 1 =$（ ）。`,
      options,
      answer,
      hint: '记住 $\\ln(e^k) = k$ 且 $\\ln 1 = 0$！',
      explanation: `$${a} + ${b} + 0 = ${val}$。`,
      detailedSteps: [
        `利用核心结论 $\\ln(e^k) = k$：$\\ln(e^{${a}}) = ${a}$，$\\ln(e^{${b}}) = ${b}$。`,
        `牢记 $\\ln 1 = 0$（因为 $e^0 = 1$）。`,
        `三项相加得 $${a} + ${b} + 0 = ${val}$。`,
      ],
      memoryRule: '$\\ln(e^k) = k$，$\\ln 1 = 0$！',
      calculusLink: '定积分结果化简与指数极限计算必备。',
    };
  }

  const h = randInt(1, 5);
  const k = randInt(-3, 5);
  const c = h * h + k;
  const cStr = c === 0 ? '' : c > 0 ? `+ ${c}` : `- ${-c}`;
  const kStr = k === 0 ? '' : k > 0 ? `+ ${k}` : `- ${-k}`;
  const correct = `$(x - ${h})^2 ${kStr}$`;
  const { options, answer } = buildChoiceOptions(correct, [
    `$(x - ${h})^2 ${cStr}$`,
    `$(x + ${h})^2 ${kStr}$`,
    `$(x - ${2 * h})^2 ${kStr}$`,
    `$(x - ${h})^2 + ${Math.abs(k) + 2}$`,
  ]);
  return {
    id: uid,
    stage,
    category: '随机热身 · 二次配方',
    title: '二次函数快速配方',
    stem: `将 $x^2 - ${2 * h}x ${cStr}$ 配方后的标准形式是（ ）。`,
    options,
    answer,
    hint: `取一次项系数 $-${2 * h}$ 的一半 $-${h}$，补上 $(-${h})^2 = ${h * h}$ 再减去它！`,
    explanation: `$x^2 - ${2 * h}x ${cStr} = (x - ${h})^2 ${kStr}$。`,
    detailedSteps: [
      `看一次项系数 $-${2 * h}$，取它的一半得 $-${h}$，平方为 $${h * h}$。`,
      `加上 $${h * h}$ 的同时再减去 $${h * h}$：$$(x^2 - ${2 * h}x + ${h * h}) - ${h * h} ${cStr}$$`,
      `前三项打包成完全平方，后面常数合并（$-${h * h} + (${c}) = ${k}$）：$$(x - ${h})^2 ${kStr}$$`,
    ],
    memoryRule: '一次项系数一半的平方，一加一减！',
    calculusLink: '不定积分分母含二次多项式时，配方化为 $\\arctan$ 型必用！',
  };
}
