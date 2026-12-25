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
  // ===================== 小学计算急救（12 题） =====================
  {
    id: 'w-e-1',
    stage: 'elementary',
    category: '分数通分',
    title: '异分母分数相加',
    stem: '计算 $\\frac{1}{2} + \\frac{1}{3} =$（ ）。',
    options: [
      { label: 'A', text: '$\\frac{2}{5}$' },
      { label: 'B', text: '$\\frac{5}{6}$' },
      { label: 'C', text: '$\\frac{1}{6}$' },
      { label: 'D', text: '$\\frac{1}{5}$' },
    ],
    answer: 'B',
    hint: '分数相加**绝对不能**分子加分子、分母加分母！先找分母 2 和 3 的最小公倍数 6 通分。',
    explanation: '先通分：$\\frac{1}{2} = \\frac{3}{6}$，$\\frac{1}{3} = \\frac{2}{6}$，分母相同后再把分子相加：$\\frac{3}{6} + \\frac{2}{6} = \\frac{5}{6}$，选 B。',
    calculusLink: '定积分牛顿-莱布尼茨代入上下限相减时每题必用。',
  },
  {
    id: 'w-e-2',
    stage: 'elementary',
    category: '分数通分',
    title: '异分母分数相减',
    stem: '计算 $\\frac{2}{3} - \\frac{1}{4} =$（ ）。',
    options: [
      { label: 'A', text: '$\\frac{1}{12}$' },
      { label: 'B', text: '$\\frac{5}{12}$' },
      { label: 'C', text: '$\\frac{1}{7}$' },
      { label: 'D', text: '$\\frac{11}{12}$' },
    ],
    answer: 'B',
    hint: '找分母 3 和 4 的公倍数 12：$\\frac{2}{3}$ 分子分母同乘 4，$\\frac{1}{4}$ 分子分母同乘 3。',
    explanation: '$\\frac{2}{3} = \\frac{8}{12}$，$\\frac{1}{4} = \\frac{3}{12}$，相减得 $\\frac{8 - 3}{12} = \\frac{5}{12}$，选 B。',
    calculusLink: '算完 $\\int_0^1 (x^2 - x^3)dx = \\frac{1}{3}-\\frac{1}{4}$ 等定积分结果必用。',
  },
  {
    id: 'w-e-3',
    stage: 'elementary',
    category: '分数除法',
    title: '除以分数等于乘以它的倒数',
    stem: '计算 $\\frac{3}{4} \\div \\frac{9}{8} =$（ ）。',
    options: [
      { label: 'A', text: '$\\frac{27}{32}$' },
      { label: 'B', text: '$\\frac{2}{3}$' },
      { label: 'C', text: '$\\frac{3}{2}$' },
      { label: 'D', text: '$\\frac{1}{2}$' },
    ],
    answer: 'B',
    hint: '牢记口诀：除以一个分数 $=$ **乘以它的倒数**，即把 $\\div \\frac{9}{8}$ 改成 $\\times \\frac{8}{9}$，再交叉约分！',
    explanation: '$\\frac{3}{4} \\div \\frac{9}{8} = \\frac{3}{4} \\times \\frac{8}{9}$，3 与 9 约成 1 和 3，8 与 4 约成 2 和 1，得 $\\frac{2}{3}$，选 B。',
    calculusLink: '幂函数积分 $\\int x^{1/2}dx = \\frac{x^{3/2}}{3/2} = \\frac{2}{3}x^{3/2}$ 天天要倒数化简！',
  },
  {
    id: 'w-e-4',
    stage: 'elementary',
    category: '繁分数化简',
    title: '带分数的繁分数运算',
    stem: '化简繁分数 $\\frac{1}{\\frac{1}{2} + \\frac{1}{3}} =$（ ）。',
    options: [
      { label: 'A', text: '$5$' },
      { label: 'B', text: '$\\frac{5}{6}$' },
      { label: 'C', text: '$\\frac{6}{5}$' },
      { label: 'D', text: '$\\frac{1}{5}$' },
    ],
    answer: 'C',
    hint: '先算分母 $\\frac{1}{2}+\\frac{1}{3}=\\frac{5}{6}$，再算 $1$ 除以 $\\frac{5}{6}$（直接取倒数！）。',
    explanation: '分母 $\\frac{1}{2}+\\frac{1}{3} = \\frac{5}{6}$，而 $\\frac{1}{5/6} = 1 \\times \\frac{6}{5} = \\frac{6}{5}$，选 C。（千万不要拆成 $\\frac{1}{1/2}+\\frac{1}{1/3}=5$，分母相加绝不能拆！）',
    calculusLink: '极限与级数/积分化简中极易错将 $\\frac{1}{A+B}$ 误拆为 $\\frac{1}{A}+\\frac{1}{B}$。',
  },
  {
    id: 'w-e-5',
    stage: 'elementary',
    category: '正负数与乘方',
    title: '最经典符号陷阱：-3² 与 (-3)²',
    stem: '计算 $-3^2 + (-3)^2 =$（ ）。',
    options: [
      { label: 'A', text: '$18$' },
      { label: 'B', text: '$0$' },
      { label: 'C', text: '$-18$' },
      { label: 'D', text: '$6$' },
    ],
    answer: 'B',
    hint: '$-3^2$ 没有括号，平方**只管 3 不管负号**，所以 $-3^2 = -(3\\times 3) = -9$；而 $(-3)^2 = (-3)\\times(-3) = +9$！',
    explanation: '$-3^2 = -9$，$(-3)^2 = 9$，相加得 $-9 + 9 = 0$，选 B。',
    calculusLink: '求导、定积分代负数下限时符号最容易在这里翻车！',
  },
  {
    id: 'w-e-6',
    stage: 'elementary',
    category: '去括号变号',
    title: '括号前面是负号，里面全变号',
    stem: '计算 $5 - (3 - 8) =$（ ）。',
    options: [
      { label: 'A', text: '$-6$' },
      { label: 'B', text: '$10$' },
      { label: 'C', text: '$0$' },
      { label: 'D', text: '$-10$' },
    ],
    answer: 'B',
    hint: '可以直接先算括号里 $3-8=-5$，再算 $5-(-5)$；或者去括号变号写成 $5 - 3 + 8$！',
    explanation: '方法一：$3-8=-5$，$5-(-5)=5+5=10$。方法二：括号前是减号，去掉括号里面每项变号：$5 - 3 + 8 = 10$，选 B。',
    calculusLink: '牛顿-莱布尼茨公式 $F(b) - F(a)$ 代入多项式 $F(a)$ 时，减号必须分配给括号内每一项！',
  },
  {
    id: 'w-e-7',
    stage: 'elementary',
    category: '正负数乘除',
    title: '负负得正与混合运算',
    stem: '计算 $(-2) \\times (-3) - (-4) =$（ ）。',
    options: [
      { label: 'A', text: '$2$' },
      { label: 'B', text: '$10$' },
      { label: 'C', text: '$-10$' },
      { label: 'D', text: '$-2$' },
    ],
    answer: 'B',
    hint: '先算乘法 $(-2)\\times(-3)=+6$，再算减去负数 $-(-4) = +4$。',
    explanation: '$(-2)\\times(-3) = 6$，$6 - (-4) = 6 + 4 = 10$，选 B。',
    calculusLink: '分部积分 $uv - \\int v\\,du$ 经常出现连续两个负号相消。',
  },
  {
    id: 'w-e-8',
    stage: 'elementary',
    category: '小数与分数互化',
    title: '高频小数秒变分数',
    stem: '将 $0.125 \\times 16$ 化为分数计算，结果等于（ ）。',
    options: [
      { label: 'A', text: '$1$' },
      { label: 'B', text: '$2$' },
      { label: 'C', text: '$4$' },
      { label: 'D', text: '$0.5$' },
    ],
    answer: 'B',
    hint: '记住常用对应：$0.5=\\frac{1}{2}$，$0.25=\\frac{1}{4}$，$0.125=\\frac{1}{8}$！',
    explanation: '$0.125 = \\frac{1}{8}$，所以 $\\frac{1}{8} \\times 16 = 2$，选 B。考研计算尽量全用分数，不要用小数！',
    calculusLink: '考研数学答案一律写最简分数（如 $\\frac{1}{8}$），用分数运算比小数更准更快。',
  },
  {
    id: 'w-e-9',
    stage: 'elementary',
    category: '乘法分配律',
    title: '逆用分配律提取公因数',
    stem: '简便计算 $7 \\times \\frac{3}{5} + 3 \\times \\frac{3}{5} =$（ ）。',
    options: [
      { label: 'A', text: '$3$' },
      { label: 'B', text: '$6$' },
      { label: 'C', text: '$\\frac{21}{5}$' },
      { label: 'D', text: '$10$' },
    ],
    answer: 'B',
    hint: '两项里都有公因数 $\\frac{3}{5}$，把它提出来：$(7 + 3) \\times \\frac{3}{5}$。',
    explanation: '提取公因数得 $(7 + 3) \\times \\frac{3}{5} = 10 \\times \\frac{3}{5} = 6$，选 B。',
    calculusLink: '高数求导后把公因式 $e^x$ 提出来化简（如 $e^x(x+1)$）完全就是同一套分配律！',
  },
  {
    id: 'w-e-10',
    stage: 'elementary',
    category: '绝对值',
    title: '去掉绝对值符号的铁律',
    stem: '计算 $|3 - 7| + |-2| =$（ ）。',
    options: [
      { label: 'A', text: '$-6$' },
      { label: 'B', text: '$2$' },
      { label: 'C', text: '$6$' },
      { label: 'D', text: '$4$' },
    ],
    answer: 'C',
    hint: '绝对值代表到原点的距离，结果**永远是非负数**（$\\ge 0$）：负数取相反数变正。',
    explanation: '$|3 - 7| = |-4| = 4$，$|-2| = 2$，相加得 $4 + 2 = 6$，选 C。',
    calculusLink: '含绝对值的定积分（如 $\\int_{-1}^1 |x|dx$）与 $\\ln|x|$ 必须准确去绝对值。',
  },
  {
    id: 'w-e-11',
    stage: 'elementary',
    category: '运算顺序',
    title: '分数线自带括号',
    stem: '计算 $\\frac{6 + 4}{2} - \\frac{6}{2} =$（ ）。',
    options: [
      { label: 'A', text: '$5$' },
      { label: 'B', text: '$2$' },
      { label: 'C', text: '$4$' },
      { label: 'D', text: '$7$' },
    ],
    answer: 'B',
    hint: '分子是一个整体：$\\frac{6+4}{2} = \\frac{10}{2} = 5$（或者拆成 $\\frac{6}{2}+\\frac{4}{2}$），千万别把 6 和 2 单独约分忘了 4！',
    explanation: '$\\frac{6+4}{2} = 5$，$\\frac{6}{2} = 3$，$5 - 3 = 2$，选 B。注意：$\\frac{a+b}{c} = \\frac{a}{c} + \\frac{b}{c}$ 两项都要除 $c$！',
    calculusLink: '求极限约分时，分子是和差必须**每一项**同时除以公因子！',
  },
  {
    id: 'w-e-12',
    stage: 'elementary',
    category: '移项基础',
    title: '等式两边移项要变号',
    stem: '如果 $3x - 5 = 10$，那么 $x =$（ ）。',
    options: [
      { label: 'A', text: '$\\frac{5}{3}$' },
      { label: 'B', text: '$5$' },
      { label: 'C', text: '$-5$' },
      { label: 'D', text: '$3$' },
    ],
    answer: 'B',
    hint: '把左边的 $-5$ 移到等号右边变成 $+5$，得到 $3x = 15$，再两边同除以 3。',
    explanation: '$3x = 10 + 5 = 15 \\implies x = \\frac{15}{3} = 5$，选 B。',
    calculusLink: '求驻点 $f\'(x)=0$、解隐函数 $y\'$ 的最后一步全靠移项与系数化 1。',
  },

  // ===================== 初中代数急救（14 题） =====================
  {
    id: 'w-m-1',
    stage: 'middle',
    category: '完全平方公式',
    title: '绝不能漏掉中间项 2ab！',
    stem: '展开 $(x - 3)^2$，结果正确的是（ ）。',
    options: [
      { label: 'A', text: '$x^2 - 9$' },
      { label: 'B', text: '$x^2 + 9$' },
      { label: 'C', text: '$x^2 - 6x + 9$' },
      { label: 'D', text: '$x^2 - 3x + 9$' },
    ],
    answer: 'C',
    hint: '完全平方口诀：“首平方，尾平方，首尾二倍放中央”：$(a-b)^2 = a^2 - 2ab + b^2$！',
    explanation: '$(x - 3)^2 = x^2 - 2\\cdot x\\cdot 3 + 3^2 = x^2 - 6x + 9$，选 C。（最常见的错误是漏掉 $-6x$ 写成 $x^2-9$！）',
    calculusLink: '展开被积函数、二重积分圆域配方 $(x-a)^2+y^2=a^2$ 每套卷必考！',
  },
  {
    id: 'w-m-2',
    stage: 'middle',
    category: '平方差公式',
    title: '平方差因式分解',
    stem: '把 $4x^2 - 9$ 因式分解，结果是（ ）。',
    options: [
      { label: 'A', text: '$(4x - 3)(4x + 3)$' },
      { label: 'B', text: '$(2x - 3)(2x + 3)$' },
      { label: 'C', text: '$(2x - 3)^2$' },
      { label: 'D', text: '$(2x - 9)(2x + 1)$' },
    ],
    answer: 'B',
    hint: '把 $4x^2$ 看成 $(2x)^2$，$9$ 看成 $3^2$，套用 $a^2 - b^2 = (a-b)(a+b)$。',
    explanation: '$4x^2 - 9 = (2x)^2 - 3^2 = (2x - 3)(2x + 3)$，选 B。',
    calculusLink: '消除 $\\frac{0}{0}$ 型极限零因子与有理函数裂项积分的基础。',
  },
  {
    id: 'w-m-3',
    stage: 'middle',
    category: '十字相乘与二次方程',
    title: '十字相乘法解一元二次方程',
    stem: '一元二次方程 $x^2 - 5x + 6 = 0$ 的两个根是（ ）。',
    options: [
      { label: 'A', text: '$x_1 = -2,\\ x_2 = -3$' },
      { label: 'B', text: '$x_1 = 2,\\ x_2 = 3$' },
      { label: 'C', text: '$x_1 = 1,\\ x_2 = 6$' },
      { label: 'D', text: '$x_1 = -1,\\ x_2 = 6$' },
    ],
    answer: 'B',
    hint: '找两个数：乘积等于常数项 $+6$，相加等于一次项系数 $-5$，即 $-2$ 和 $-3$！',
    explanation: '因式分解为 $(x - 2)(x - 3) = 0$，令每个括号为 0 得 $x_1 = 2,\\ x_2 = 3$，选 B。',
    calculusLink: 'Module 5 解二阶常系数微分方程的特征方程 $r^2 + pr + q = 0$ 直接就是这个！',
  },
  {
    id: 'w-m-4',
    stage: 'middle',
    category: '提取公因式',
    title: '含公共括号的因式分解',
    stem: '化简并因式分解 $x^2 - 3x = 0$，方程的解为（ ）。',
    options: [
      { label: 'A', text: '只有 $x = 3$' },
      { label: 'B', text: '$x = 0$ 或 $x = 3$' },
      { label: 'C', text: '$x = 0$ 或 $x = -3$' },
      { label: 'D', text: '只有 $x = 0$' },
    ],
    answer: 'B',
    hint: '**绝对不要**两边直接同除以 $x$！那样会把 $x = 0$ 这个根直接弄丢！正确做法是提公因式 $x$。',
    explanation: '提取公因式 $x$ 得 $x(x - 3) = 0$，所以 $x = 0$ 或 $x = 3$，选 B。',
    calculusLink: '求极值驻点 $f\'(x)=0$ 时两边乱除 $x$ 丢掉 $x=0$ 是考场经典丢分点！',
  },
  {
    id: 'w-m-5',
    stage: 'middle',
    category: '负指数幂',
    title: '负指数 = 取倒数！',
    stem: '把分式 $\\frac{1}{x^3}$ 写成幂函数 $x^k$ 的形式，结果是（ ）。',
    options: [
      { label: 'A', text: '$-x^3$' },
      { label: 'B', text: '$x^{-3}$' },
      { label: 'C', text: '$x^{\\frac{1}{3}}$' },
      { label: 'D', text: '$-3x$' },
    ],
    answer: 'B',
    hint: '负指数规则：$a^{-n} = \\frac{1}{a^n}$（负号在指数上表示“搬到分母”，不是数字本身变负！）。',
    explanation: '$\\frac{1}{x^3} = x^{-3}$，选 B。记住写成 $x^{-3}$ 后，求导直接套 $(x^\\alpha)\'=\\alpha x^{\\alpha-1} = -3x^{-4}$！',
    calculusLink: '求导与不定积分前，把 $\\frac{1}{x^n}$ 写成 $x^{-n}$ 是一步秒杀的前提。',
  },
  {
    id: 'w-m-6',
    stage: 'middle',
    category: '分数指数幂',
    title: '根号写成幂函数（求导积分起手式）',
    stem: '当 $x > 0$ 时，把 $\\frac{1}{\\sqrt{x}}$ 写成 $x^k$ 的形式，结果是（ ）。',
    options: [
      { label: 'A', text: '$x^{\\frac{1}{2}}$' },
      { label: 'B', text: '$x^{-\\frac{1}{2}}$' },
      { label: 'C', text: '$x^{-2}$' },
      { label: 'D', text: '$-x^{\\frac{1}{2}}$' },
    ],
    answer: 'B',
    hint: '分两步：先写 $\\sqrt{x} = x^{\\frac{1}{2}}$，再因为在分母上所以指数加负号！',
    explanation: '$\\sqrt{x} = x^{1/2}$，放进分母取倒数得 $\\frac{1}{\\sqrt{x}} = x^{-\\frac{1}{2}}$，选 B。',
    calculusLink: '算 $\\int \\frac{1}{\\sqrt{x}}dx$ 或判断反常积分 $p$-积分时，一眼读出指数 $-\\frac{1}{2}$！',
  },
  {
    id: 'w-m-7',
    stage: 'middle',
    category: '幂的运算律',
    title: '同底数幂相乘与幂的乘方',
    stem: '化简 $x^2 \\cdot (x^3)^2$，结果是（ ）。',
    options: [
      { label: 'A', text: '$x^7$' },
      { label: 'B', text: '$x^8$' },
      { label: 'C', text: '$x^{12}$' },
      { label: 'D', text: '$x^{10}$' },
    ],
    answer: 'B',
    hint: '两句口诀别混：① 括号外再乘方，指数**相乘** $(x^3)^2 = x^6$；② 同底相乘，指数**相加** $x^2\\cdot x^6$！',
    explanation: '先算 $(x^3)^2 = x^{3\\times 2} = x^6$，再算 $x^2 \\cdot x^6 = x^{2+6} = x^8$，选 B。',
    calculusLink: '泰勒展开多项式相乘与定积分求体积 $(x^2)^2 = x^4$ 必用。',
  },
  {
    id: 'w-m-8',
    stage: 'middle',
    category: '不等式变号',
    title: '不等式两边同除负数必须调头！',
    stem: '不等式 $-2x > 6$ 的解集是（ ）。',
    options: [
      { label: 'A', text: '$x > -3$' },
      { label: 'B', text: '$x < -3$' },
      { label: 'C', text: '$x > 3$' },
      { label: 'D', text: '$x < 3$' },
    ],
    answer: 'B',
    hint: '不等式两边同时乘以或除以一个**负数**（这里是 $-2$），不等号方向必须翻转（$>$ 变 $<$）！',
    explanation: '两边同除以 $-2$ 并把 $>$ 翻转为 $<$，得 $x < \\frac{6}{-2} = -3$，选 B。可以代 $x=-4$ 检验：$-2\\times(-4)=8>6$ 成立！',
    calculusLink: '求单调区间 $f\'(x)>0$ 与凹凸区间 $f\'\'(x)<0$ 时极易忘变号！',
  },
  {
    id: 'w-m-9',
    stage: 'middle',
    category: '二元一次方程组',
    title: '消元法解二元一次方程组',
    stem: '方程组 $\\begin{cases} x + y = 5 \\\\ x - y = 1 \\end{cases}$ 的解是（ ）。',
    options: [
      { label: 'A', text: '$x = 2,\\ y = 3$' },
      { label: 'B', text: '$x = 3,\\ y = 2$' },
      { label: 'C', text: '$x = 4,\\ y = 1$' },
      { label: 'D', text: '$x = 1,\\ y = 4$' },
    ],
    answer: 'B',
    hint: '观察两式里 $+y$ 和 $-y$ 刚好相反，把**两个方程左右两边直接相加**瞬间消掉 $y$！',
    explanation: '两式相加：$(x+y)+(x-y) = 5+1 \\implies 2x = 6 \\implies x = 3$；代回第一式得 $y = 5 - 3 = 2$，选 B。',
    calculusLink: '多元函数求驻点 $\\begin{cases} f_x\'=0 \\\\ f_y\'=0 \\end{cases}$ 和微分方程定常数 $C_1, C_2$ 都要解这种方程组！',
  },
  {
    id: 'w-m-10',
    stage: 'middle',
    category: '二次方程求根公式',
    title: '用判别式 Δ 判断实根个数',
    stem: '关于一元二次方程 $r^2 + 2r + 5 = 0$，下列说法正确的是（ ）。',
    options: [
      { label: 'A', text: '有两个不相等的实根' },
      { label: 'B', text: '有两个相等的实根' },
      { label: 'C', text: '没有实根（有一对共轭复根）' },
      { label: 'D', text: '有一个实根 $r = -5$' },
    ],
    answer: 'C',
    hint: '计算判别式 $\\Delta = b^2 - 4ac$：这里 $a=1, b=2, c=5$。',
    explanation: '$\\Delta = 2^2 - 4\\times 1\\times 5 = 4 - 20 = -16 < 0$，所以没有实根（在高数微分方程中会写成复根 $-1\\pm 2i$），选 C。',
    calculusLink: '判断二阶常系数微分方程特征根属于三类通解中的哪一类，靠的就是 $\\Delta$！',
  },
  {
    id: 'w-m-11',
    stage: 'middle',
    category: '根式化简',
    title: '二次根式化简与同类根式合并',
    stem: '化简 $\\sqrt{12} + \\sqrt{3} =$（ ）。',
    options: [
      { label: 'A', text: '$\\sqrt{15}$' },
      { label: 'B', text: '$3\\sqrt{3}$' },
      { label: 'C', text: '$4\\sqrt{3}$' },
      { label: 'D', text: '$2\\sqrt{6}$' },
    ],
    answer: 'B',
    hint: '根号相加**不能**把里面的数直接加起来！先把 $\\sqrt{12} = \\sqrt{4\\times 3} = 2\\sqrt{3}$ 化简。',
    explanation: '$\\sqrt{12} = 2\\sqrt{3}$，因此 $2\\sqrt{3} + 1\\sqrt{3} = 3\\sqrt{3}$，选 B。',
    calculusLink: '定积分几何应用算面积/弧长经常需要化简带根号的最终结果。',
  },
  {
    id: 'w-m-12',
    stage: 'middle',
    category: '分母有理化',
    title: '乘共轭去分母根号',
    stem: '将 $\\frac{1}{\\sqrt{3} - \\sqrt{2}}$ 分母有理化，结果等于（ ）。',
    options: [
      { label: 'A', text: '$\\sqrt{3} - \\sqrt{2}$' },
      { label: 'B', text: '$\\sqrt{3} + \\sqrt{2}$' },
      { label: 'C', text: '$\\frac{\\sqrt{3}+\\sqrt{2}}{5}$' },
      { label: 'D', text: '$1$' },
    ],
    answer: 'B',
    hint: '分子分母同时乘以 $\\sqrt{3} + \\sqrt{2}$，分母用平方差公式 $(\\sqrt{3})^2 - (\\sqrt{2})^2 = 3 - 2 = 1$！',
    explanation: '$\\frac{1\\cdot(\\sqrt{3}+\\sqrt{2})}{(\\sqrt{3}-\\sqrt{2})(\\sqrt{3}+\\sqrt{2})} = \\frac{\\sqrt{3}+\\sqrt{2}}{3-2} = \\sqrt{3}+\\sqrt{2}$，选 B。',
    calculusLink: 'Module 1 算 $\\lim_{x\\to\\infty}(\\sqrt{x^2+x}-x)$ 的核心第一招就是乘共轭有理化！',
  },
  {
    id: 'w-m-13',
    stage: 'middle',
    category: '分式约分',
    title: '先因式分解再约分',
    stem: '当 $x \\ne 2$ 时，化简分式 $\\frac{x^2 - 4}{x - 2} =$（ ）。',
    options: [
      { label: 'A', text: '$x - 2$' },
      { label: 'B', text: '$x + 2$' },
      { label: 'C', text: '$x^2 + 2$' },
      { label: 'D', text: '$2$' },
    ],
    answer: 'B',
    hint: '分子 $x^2 - 4$ 用平方差拆成 $(x-2)(x+2)$，再约掉公共因式 $(x-2)$。',
    explanation: '$\\frac{x^2-4}{x-2} = \\frac{(x-2)(x+2)}{x-2} = x + 2$，选 B。',
    calculusLink: '求 $0/0$ 型极限 $\\lim_{x\\to 2}\\frac{x^2-4}{x-2}=4$ 和判可去间断点的标准第一步！',
  },
  {
    id: 'w-m-14',
    stage: 'middle',
    category: '整式乘法',
    title: '多项式乘法逐项相乘',
    stem: '展开 $(x + 2)(x - 5)$，结果是（ ）。',
    options: [
      { label: 'A', text: '$x^2 - 3x - 10$' },
      { label: 'B', text: '$x^2 + 3x - 10$' },
      { label: 'C', text: '$x^2 - 7x - 10$' },
      { label: 'D', text: '$x^2 - 10$' },
    ],
    answer: 'A',
    hint: '逐项相乘：$x\\cdot x + x\\cdot(-5) + 2\\cdot x + 2\\cdot(-5)$，再合并同类项 $-5x + 2x$。',
    explanation: '$(x+2)(x-5) = x^2 - 5x + 2x - 10 = x^2 - 3x - 10$，选 A。',
    calculusLink: '求多项式导数、不定积分和泰勒多项式相乘时必须稳准狠。',
  },

  // ===================== 高中衔接急救（14 题） =====================
  {
    id: 'w-h-1',
    stage: 'high',
    category: '二次函数配方',
    title: '配方法找二次函数顶点与最小值',
    stem: '将 $y = x^2 - 4x + 5$ 配方成 $(x - h)^2 + k$ 的形式，正确的是（ ）。',
    options: [
      { label: 'A', text: '$(x - 2)^2 + 1$' },
      { label: 'B', text: '$(x - 2)^2 + 5$' },
      { label: 'C', text: '$(x - 4)^2 + 1$' },
      { label: 'D', text: '$(x + 2)^2 + 1$' },
    ],
    answer: 'A',
    hint: '配方口诀：“加一次项系数一半的平方，再减去它”：$-4$ 的一半是 $-2$，平方是 $4$，即 $(x^2 - 4x + 4) + 1$！',
    explanation: '$x^2 - 4x + 5 = (x^2 - 4x + 4) + (5 - 4) = (x - 2)^2 + 1$，由此一眼看出最小值为 1，选 A。',
    calculusLink: '求 $\\int \\frac{1}{x^2-4x+5}dx = \\arctan(x-2)+C$ 的唯一关键变形就是配方！',
  },
  {
    id: 'w-h-2',
    stage: 'high',
    category: '直线点斜式',
    title: '已知一点与斜率写直线方程',
    stem: '过点 $(1, 2)$ 且斜率 $k = 3$ 的直线方程是（ ）。',
    options: [
      { label: 'A', text: '$y = 3x + 2$' },
      { label: 'B', text: '$y = 3x - 1$' },
      { label: 'C', text: '$y = 3x + 1$' },
      { label: 'D', text: '$y = 2x + 3$' },
    ],
    answer: 'B',
    hint: '套点斜式方程：$y - y_0 = k(x - x_0)$，代入 $x_0=1, y_0=2, k=3$ 整理即可！',
    explanation: '$y - 2 = 3(x - 1) \\implies y = 3x - 3 + 2 = 3x - 1$，选 B。',
    calculusLink: 'Module 2 求曲线在某点的**切线方程**，算出导数 $k=f\'(x_0)$ 后直接套的就是点斜式！',
  },
  {
    id: 'w-h-3',
    stage: 'high',
    category: '对数特殊值',
    title: '自然对数最必背的两个数值',
    stem: '计算 $\\ln 1 + \\ln e + \\ln(e^3) =$（ ）。',
    options: [
      { label: 'A', text: '$5$' },
      { label: 'B', text: '$4$' },
      { label: 'C', text: '$3$' },
      { label: 'D', text: '$1 + e + e^3$' },
    ],
    answer: 'B',
    hint: '牢记三个铁律：$\\ln 1 = 0$，$\\ln e = 1$，$\\ln(e^k) = k$！',
    explanation: '$\\ln 1 = 0$，$\\ln e = 1$，$\\ln(e^3) = 3$，相加得 $0 + 1 + 3 = 4$，选 B。',
    calculusLink: '定积分算完 $[\\ln x]_1^e = \\ln e - \\ln 1 = 1$ 几乎每套卷都会出现！',
  },
  {
    id: 'w-h-4',
    stage: 'high',
    category: '对数运算律',
    title: '对数化乘除为加减（别搞反！）',
    stem: '当 $a>0, b>0$ 时，下列对数变形中**正确**的是（ ）。',
    options: [
      { label: 'A', text: '$\\ln(a + b) = \\ln a + \\ln b$' },
      { label: 'B', text: '$\\ln(a \\cdot b) = \\ln a + \\ln b$' },
      { label: 'C', text: '$\\frac{\\ln a}{\\ln b} = \\ln a - \\ln b$' },
      { label: 'D', text: '$(\\ln a)^2 = 2\\ln a$' },
    ],
    answer: 'B',
    hint: '只有真数里面是**相乘/相除/乘方**才能拆：$\\ln(ab)=\\ln a+\\ln b$，$\\ln(\\frac{a}{b})=\\ln a-\\ln b$，$\\ln(a^2)=2\\ln a$！',
    explanation: 'A 把真数相加错拆了；C 把对数相除混成了 $\\ln(a/b)$；D 把整体的平方混成了 $\\ln(a^2)$。只有 B 正确！',
    calculusLink: '对数求导法、一阶线性微分方程化简 $e^{\\ln x}$ 全部依赖这三条运算律。',
  },
  {
    id: 'w-h-5',
    stage: 'high',
    category: '指对数互逆',
    title: 'e 与 ln 互为反函数直接抵消',
    stem: '当 $x > 0$ 时，化简 $e^{2\\ln x} =$（ ）。',
    options: [
      { label: 'A', text: '$2x$' },
      { label: 'B', text: '$x^2$' },
      { label: 'C', text: '$e^2 + x$' },
      { label: 'D', text: '$2e^x$' },
    ],
    answer: 'B',
    hint: '先把系数 2 放回 $\\ln$ 里面变成指数：$2\\ln x = \\ln(x^2)$，再用 $e^{\\ln A} = A$ 直接抵消！',
    explanation: '$e^{2\\ln x} = e^{\\ln(x^2)} = x^2$，选 B。（千万别写成 $2x$！）',
    calculusLink: '解一阶线性微分方程算积分因子 $e^{\\int \\frac{2}{x}dx} = e^{2\\ln x} = x^2$ 直接救命！',
  },
  {
    id: 'w-h-6',
    stage: 'high',
    category: '弧度制换算',
    title: '角度与弧度的快速对应',
    stem: '高数中一律使用弧度制，那么 $60^\\circ$ 与 $90^\\circ$ 对应的弧度分别是（ ）。',
    options: [
      { label: 'A', text: '$\\frac{\\pi}{6}$ 与 $\\frac{\\pi}{2}$' },
      { label: 'B', text: '$\\frac{\\pi}{3}$ 与 $\\frac{\\pi}{2}$' },
      { label: 'C', text: '$\\frac{\\pi}{4}$ 与 $\\pi$' },
      { label: 'D', text: '$\\frac{\\pi}{3}$ 与 $\\pi$' },
    ],
    answer: 'B',
    hint: '死记一个基准就行：$\\pi = 180^\\circ$！然后除以 3 得 $60^\\circ=\\frac{\\pi}{3}$，除以 2 得 $90^\\circ=\\frac{\\pi}{2}$。',
    explanation: '$180^\\circ = \\pi \\implies 60^\\circ = \\frac{180^\\circ}{3} = \\frac{\\pi}{3}$，$90^\\circ = \\frac{180^\\circ}{2} = \\frac{\\pi}{2}$，选 B。',
    calculusLink: '定积分上下限、极坐标角度范围 $[0, \\frac{\\pi}{2}]$ 全用弧度制。',
  },
  {
    id: 'w-h-7',
    stage: 'high',
    category: '特殊角三角值',
    title: '高频特殊角正弦与余弦值',
    stem: '计算 $\\sin\\frac{\\pi}{6} + \\cos\\frac{\\pi}{3} =$（ ）。',
    options: [
      { label: 'A', text: '$\\frac{\\sqrt{3}}{2}$' },
      { label: 'B', text: '$1$' },
      { label: 'C', text: '$\\sqrt{3}$' },
      { label: 'D', text: '$\\frac{1}{2}$' },
    ],
    answer: 'B',
    hint: '$\\frac{\\pi}{6}=30^\\circ$，$\\frac{\\pi}{3}=60^\\circ$；记住 $\\sin 30^\\circ = \\frac{1}{2}$ 且 $\\cos 60^\\circ = \\frac{1}{2}$！',
    explanation: '$\\sin\\frac{\\pi}{6} = \\frac{1}{2}$，$\\cos\\frac{\\pi}{3} = \\frac{1}{2}$，相加得 $\\frac{1}{2} + \\frac{1}{2} = 1$，选 B。',
    calculusLink: '三角换元定积分回代上下限时，算错一个特殊角值整题归零！',
  },
  {
    id: 'w-h-8',
    stage: 'high',
    category: '边界角三角值',
    title: '0、π/2、π 处的三角函数值',
    stem: '计算 $\\cos 0 - \\cos\\pi + \\sin\\frac{\\pi}{2} =$（ ）。',
    options: [
      { label: 'A', text: '$1$' },
      { label: 'B', text: '$3$' },
      { label: 'C', text: '$2$' },
      { label: 'D', text: '$0$' },
    ],
    answer: 'B',
    hint: '分别记住三个边界值：$\\cos 0 = 1$，$\\cos\\pi = -1$，$\\sin\\frac{\\pi}{2} = 1$！注意减去 $-1$ 变 $+1$！',
    explanation: '$\\cos 0 = 1$，$\\cos\\pi = -1$，$\\sin\\frac{\\pi}{2} = 1$，代入得 $1 - (-1) + 1 = 3$，选 B。',
    calculusLink: '算 $\\int_0^\\pi \\sin x\\,dx = [-\\cos x]_0^\\pi = -(-1) - (-1) = 2$ 时天天用到！',
  },
  {
    id: 'w-h-9',
    stage: 'high',
    category: '三角平方关系',
    title: '正弦余弦平方和与正切定义',
    stem: '化简 $\\sin^2 x + \\cos^2 x + \\cos x\\cdot\\tan x$，结果等于（ ）。',
    options: [
      { label: 'A', text: '$1 + \\sin x$' },
      { label: 'B', text: '$1 + \\cos x$' },
      { label: 'C', text: '$2 + \\sin x$' },
      { label: 'D', text: '$\\sin x$' },
    ],
    answer: 'A',
    hint: '牢记 $\\sin^2 x + \\cos^2 x = 1$，以及 $\\tan x = \\frac{\\sin x}{\\cos x}$！',
    explanation: '$\\sin^2 x + \\cos^2 x = 1$，且 $\\cos x \\cdot \\frac{\\sin x}{\\cos x} = \\sin x$，故原式 $= 1 + \\sin x$，选 A。',
    calculusLink: '化简三角极限和三角积分的第一步通常就是把 $\\tan x$ 切回 $\\frac{\\sin x}{\\cos x}$。',
  },
  {
    id: 'w-h-10',
    stage: 'high',
    category: '三角奇偶性',
    title: '负角公式（奇函数与偶函数）',
    stem: '下列三角函数化简中**正确**的是（ ）。',
    options: [
      { label: 'A', text: '$\\sin(-x) = \\sin x$' },
      { label: 'B', text: '$\\cos(-x) = -\\cos x$' },
      { label: 'C', text: '$\\cos(-x) = \\cos x$' },
      { label: 'D', text: '$\\tan(-x) = \\tan x$' },
    ],
    answer: 'C',
    hint: '记住：只有 **$\\cos x$ 是偶函数**（能“吃掉”负号），$\\sin x$ 和 $\\tan x$ 都是奇函数（负号必须吐到前面）！',
    explanation: '$\\sin(-x) = -\\sin x$，$\\tan(-x) = -\\tan x$，只有 $\\cos(-x) = \\cos x$，选 C。',
    calculusLink: '对称区间定积分判奇偶、微分方程特解验证时必须滚瓜烂熟。',
  },
  {
    id: 'w-h-11',
    stage: 'high',
    category: '二倍角公式',
    title: '正弦二倍角公式',
    stem: '表达式 $2\\sin x\\cos x$ 等于（ ）。',
    options: [
      { label: 'A', text: '$\\sin(2x)$' },
      { label: 'B', text: '$\\cos(2x)$' },
      { label: 'C', text: '$\\sin^2 x$' },
      { label: 'D', text: '$2\\sin(2x)$' },
    ],
    answer: 'A',
    hint: '正弦二倍角公式：$\\sin 2x = 2\\sin x\\cos x$（反向用还能把 $\\sin x\\cos x$ 写成 $\\frac{1}{2}\\sin 2x$）。',
    explanation: '直接对应正弦二倍角公式 $\\sin 2x = 2\\sin x\\cos x$，选 A。',
    calculusLink: '求 $\\int \\sin x\\cos x\\,dx$ 或二重积分极坐标化简经常直接套用！',
  },
  {
    id: 'w-h-12',
    stage: 'high',
    category: '函数定义域',
    title: '求根号与对数的定义域',
    stem: '函数 $f(x) = \\ln(x - 1)$ 的定义域是（ ）。',
    options: [
      { label: 'A', text: '$x \\ge 1$' },
      { label: 'B', text: '$x > 1$' },
      { label: 'C', text: '$x > 0$' },
      { label: 'D', text: '$x \\ne 1$' },
    ],
    answer: 'B',
    hint: '对数 $\\ln(\\square)$ 里的真数必须**严格大于 0**（不能等于 0，因为 $\\ln 0$ 无意义！）。',
    explanation: '令真数 $x - 1 > 0$，解得 $x > 1$，选 B。',
    calculusLink: '找函数单调区间、求渐近线与间断点前，第一步永远是先看定义域！',
  },
  {
    id: 'w-h-13',
    stage: 'high',
    category: '圆的方程',
    title: '一眼认出圆心与半径',
    stem: '方程 $x^2 + y^2 = 9$ 在平面直角坐标系中表示（ ）。',
    options: [
      { label: 'A', text: '圆心在原点、半径为 $9$ 的圆' },
      { label: 'B', text: '圆心在原点、半径为 $3$ 的圆' },
      { label: 'C', text: '圆心在 $(3,3)$ 的圆' },
      { label: 'D', text: '一条抛物线' },
    ],
    answer: 'B',
    hint: '圆的标准方程是 $x^2 + y^2 = R^2$，右边是**半径的平方**，所以要开根号！',
    explanation: '$R^2 = 9 \\implies R = \\sqrt{9} = 3$，因此是以原点 $(0,0)$ 为圆心、半径为 $3$ 的圆，选 B。',
    calculusLink: '二重积分极坐标定 $r$ 的上限（$0 \\le r \\le R$）时，把 $R^2$ 错当成 $R$ 是最高频失误！',
  },
  {
    id: 'w-h-14',
    stage: 'high',
    category: '指数运算律',
    title: '零次幂与分数次幂',
    stem: '计算 $e^0 + 4^{\\frac{1}{2}} + 8^{\\frac{1}{3}} =$（ ）。',
    options: [
      { label: 'A', text: '$4$' },
      { label: 'B', text: '$5$' },
      { label: 'C', text: '$6$' },
      { label: 'D', text: '$3$' },
    ],
    answer: 'B',
    hint: '记住三条：任何非零数的 0 次方等于 **1**（$e^0=1$）；$4^{1/2}=\\sqrt{4}=2$；$8^{1/3}=\\sqrt[3]{8}=2$！',
    explanation: '$e^0 = 1$，$4^{1/2} = 2$，$8^{1/3} = 2$，相加得 $1 + 2 + 2 = 5$，选 B。',
    calculusLink: '定积分代下限 $x=0$ 时，无数人会把 $e^0$ 误算成 $0$！记住 $e^0 = 1$！',
  },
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
      // 异分母分数加减
      const dens = [2, 3, 4, 5, 6];
      const d1 = dens[randInt(0, 2)];
      const d2 = dens[randInt(2, 4)];
      const n1 = randInt(1, d1 - 1);
      const n2 = randInt(1, d2 - 1);
      const isAdd = Math.random() > 0.4;
      const num = isAdd ? n1 * d2 + n2 * d1 : n1 * d2 - n2 * d1;
      const den = d1 * d2;
      const correct = `$${formatFrac(num, den)}$`;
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
        hint: `先通分成公分母 ${den}：$${formatFrac(n1, d1)} = \\frac{${n1 * d2}}{${den}}$，再对分子做${isAdd ? '加法' : '减法'}并约分。`,
        explanation: `通分得 $\\frac{${n1 * d2}}{${den}} ${op} \\frac{${n2 * d1}}{${den}} = \\frac{${num}}{${den}} = ${formatFrac(num, den)}$。`,
        calculusLink: '定积分算上下限差值每天必练的手感！',
      };
    }

    if (kind === 1) {
      // 去括号变号：a - (b - c)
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
        hint: '括号前面是减号，去掉括号后里面两项都要变号：$-b + c$！',
        explanation: `去括号变号得 $${a} - ${b} + ${c} = ${val}$。`,
        calculusLink: '牛顿-莱布尼茨公式 $F(b) - F(a)$ 防止符号算反。',
      };
    }

    if (kind === 2) {
      // 分数除法：(n1/d1) ÷ (n2/d2)
      const n1 = randInt(1, 5);
      const d1 = randInt(2, 6);
      const n2 = randInt(2, 6);
      const d2 = randInt(2, 7);
      const correct = `$${formatFrac(n1 * d2, d1 * n2)}$`;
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
        explanation: `$${formatFrac(n1, d1)} \\times ${formatFrac(d2, n2)} = \\frac{${n1 * d2}}{${d1 * n2}} = ${formatFrac(n1 * d2, d1 * n2)}$。`,
        calculusLink: '幂函数积分除以新指数时高频使用。',
      };
    }

    // 乘方负号陷阱：-a^2 + (-b)^2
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
      hint: `$-${a}^2 = -(${a}\\times ${a}) = -${a * a}$，而 $(-${b})^2 = +${b * b}$！`,
      explanation: `$-${a}^2 + (-${b})^2 = -${a * a} + ${b * b} = ${val}$。`,
      calculusLink: '多项式代值计算防符号失误。',
    };
  }

  if (stage === 'middle') {
    const kind = randInt(0, 3);
    if (kind === 0) {
      // 十字相乘解二次方程 (x - r1)(x - r2) = 0
      const r1 = randInt(-4, 5);
      let r2 = randInt(-4, 5);
      if (r2 === r1) r2 = r1 + 1;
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
      return {
        id: uid,
        stage,
        category: '随机热身 · 十字相乘',
        title: '快速解一元二次方程',
        stem: `方程 $x^2 ${bStr} ${cStr} = 0$ 的两个根是（ ）。`,
        options,
        answer,
        hint: `找两个数乘积为 $${c}$、相加为 $${b}$；或用韦达定理 $x_1+x_2 = ${-b},\\ x_1 x_2 = ${c}$ 验证！`,
        explanation: `因式分解得 $(x ${r1 >= 0 ? `- ${r1}` : `+ ${-r1}`})(x ${r2 >= 0 ? `- ${r2}` : `+ ${-r2}`}) = 0$，解得 $x_1=${s1},\\ x_2=${s2}$。`,
        calculusLink: '二阶常系数微分方程求特征根几乎每次必解！',
      };
    }

    if (kind === 1) {
      // 完全平方展开 (x ± a)^2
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
        calculusLink: '积分展开与圆域方程展开必用。',
      };
    }

    if (kind === 2) {
      // 负指数 / 分数指数幂：1 / sqrt[n](x^m)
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
        explanation: `$${expr} = x^{${expStr}}$。化为幂函数后直接套求导/积分公式即可！`,
        calculusLink: '幂函数求导与不定积分的第一步变形。',
      };
    }

    // 不等式乘负数变号：-a*x > b*a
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
      explanation: `两边同除以 $-${a}$ 并变号得 $x ${flipped} \\frac{${rhs}}{-${a}} = ${ansNum}$。`,
      calculusLink: '解 $f\'(x)>0$ 找单调区间时防符号翻车。',
    };
  }

  // ===================== 高中随机热身 =====================
  const kind = randInt(0, 2);
  if (kind === 0) {
    // 特殊角三角函数值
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
      hint: `先把弧度换成角度：对应 $${pick.deg}$，再回忆直角三角形边长比！`,
      explanation: `对应角度 $${pick.deg}$，熟记结果 $${pick.expr} = ${pick.ans}$。`,
      calculusLink: '定积分三角换元与极坐标积分上下限代值必用！',
    };
  }

  if (kind === 1) {
    // 对数化简 ln(e^a) + ln(e^b) 或 e^(k ln x)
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
      explanation: `$\\ln(e^{${a}}) = ${a}$，$\\ln(e^{${b}}) = ${b}$，$\\ln 1 = 0$，相加得 $${val}$。`,
      calculusLink: '定积分结果化简与指数极限计算必备。',
    };
  }

  // 二次函数配方求最小值：y = x^2 - 2hx + (h^2 + k)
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
    hint: `取一次项系数 $-${2 * h}$ 的一半 $-${h}$，补上 $(-${h})^2 = ${h * h}$，剩余常数项为 $${c} - ${h * h} = ${k}$！`,
    explanation: `$x^2 - ${2 * h}x ${cStr} = (x^2 - ${2 * h}x + ${h * h}) ${kStr} = (x - ${h})^2 ${kStr}$。`,
    calculusLink: '不定积分分母含二次多项式时，配方化为 $\\arctan$ 型必用！',
  };
}
