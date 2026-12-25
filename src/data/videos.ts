import type { VideoLesson } from '../types';

const SONGHAO_BVID = 'BV1Eb411u7Fw';
const THREE_BLUE_BVID = 'BV1ob411y7L9';

function biliLesson(params: {
  id: string;
  moduleId: VideoLesson['moduleId'];
  topicId?: string;
  title: string;
  teacher: string;
  styleTag: VideoLesson['styleTag'];
  bvid: string;
  page: number;
  focusTip: string;
}): VideoLesson {
  return {
    ...params,
    externalUrl: `https://www.bilibili.com/video/${params.bvid}/?p=${params.page}`,
  };
}

/**
 * 精选零基础中文高数视频小课（严格对齐考研数二大纲，自动跳过空间解析几何、三重积分、曲线曲面积分与无穷级数）
 * - 主讲：宋浩老师《高等数学》（BV1Eb411u7Fw，零基础最温和细致的中文经典课）
 * - 辅助动画：3Blue1Brown 官方中文字幕《微积分的本质》（BV1ob411y7L9，建立核心几何直觉）
 */
export const CURATED_VIDEOS: VideoLesson[] = [
  // ================= Module 0：前置基础急救包 =================
  biliLesson({
    id: 'v-m0-1',
    moduleId: 'm0',
    topicId: 'm0-t1',
    title: '0.1 函数的概念与定义域回顾',
    teacher: '宋浩老师',
    styleTag: '零基础精讲',
    bvid: SONGHAO_BVID,
    page: 4,
    focusTip: '重点补牢函数定义域的 4 个常见限制（分母非零、偶次根号非负、对数真数大于零、反正弦定义域）。',
  }),
  biliLesson({
    id: 'v-m0-2',
    moduleId: 'm0',
    topicId: 'm0-t1',
    title: '0.2 函数的单调性、奇偶性与周期性',
    teacher: '宋浩老师',
    styleTag: '零基础精讲',
    bvid: SONGHAO_BVID,
    page: 5,
    focusTip: '奇偶性在后面“对称区间定积分秒杀”里天天要用，这节务必把奇×奇、奇×偶规律听透。',
  }),
  biliLesson({
    id: 'v-m0-3',
    moduleId: 'm0',
    topicId: 'm0-t2',
    title: '0.3 反函数、复合函数与基本初等函数（含反三角）',
    teacher: '宋浩老师',
    styleTag: '零基础精讲',
    bvid: SONGHAO_BVID,
    page: 6,
    focusTip: '零基础最易忘的是反三角函数 $\\arcsin x, \\arctan x$ 的定义域与值域，看完立刻配合本页「动态实验」画一遍！',
  }),
  biliLesson({
    id: 'v-m0-4',
    moduleId: 'm0',
    topicId: 'm0-t1',
    title: '0.4 导学动画：微积分的本质是什么？（官方中文）',
    teacher: '3Blue1Brown',
    styleTag: '动画直觉',
    bvid: THREE_BLUE_BVID,
    page: 1,
    focusTip: '17 分钟可视化神作！零基础先别怕公式，看懂圆面积怎么“切条求和”，一下就明白高数到底在学啥。',
  }),

  // ================= Module 1：函数、极限与连续 =================
  biliLesson({
    id: 'v-m1-1',
    moduleId: 'm1',
    topicId: 'm1-t1',
    title: '1.1 函数的极限概念与左右极限',
    teacher: '宋浩老师',
    styleTag: '零基础精讲',
    bvid: SONGHAO_BVID,
    page: 10,
    focusTip: '重点记住极限存在的充要条件：左极限 $=$ 右极限，分段函数与 $e^{1/x}$ 必分左右！',
  }),
  biliLesson({
    id: 'v-m1-2',
    moduleId: 'm1',
    topicId: 'm1-t1',
    title: '1.2 夹逼准则与两个重要极限',
    teacher: '宋浩老师',
    styleTag: '零基础精讲',
    bvid: SONGHAO_BVID,
    page: 13,
    focusTip: '吃透 $\\lim_{x\\to 0}\\frac{\\sin x}{x}=1$ 和 $1^\\infty$ 型重要极限的凑形套路。',
  }),
  biliLesson({
    id: 'v-m1-3',
    moduleId: 'm1',
    topicId: 'm1-t2',
    title: '1.3 无穷小的比较与等价无穷小替换',
    teacher: '宋浩老师',
    styleTag: '零基础精讲',
    bvid: SONGHAO_BVID,
    page: 14,
    focusTip: '听完马上去「公式实验室 -> 易混对比卡片」看清“乘除可替、加减抵消禁用”的边界！',
  }),
  biliLesson({
    id: 'v-m1-4',
    moduleId: 'm1',
    topicId: 'm1-t3',
    title: '1.4 洛必达法则求 0/0 与 ∞/∞ 极限',
    teacher: '宋浩老师',
    styleTag: '零基础精讲',
    bvid: SONGHAO_BVID,
    page: 39,
    focusTip: '牢记“先化简、提非零因子，再洛必达”，以及什么时候不能用洛必达的反例。',
  }),
  biliLesson({
    id: 'v-m1-5',
    moduleId: 'm1',
    topicId: 'm1-t4',
    title: '1.5 泰勒公式精讲（数二高频前 8 展开）',
    teacher: '宋浩老师',
    styleTag: '零基础精讲',
    bvid: SONGHAO_BVID,
    page: 40,
    focusTip: '数二拿高分的核心武器！看完配合「动态实验 -> 泰勒展开逼近」拖动阶数滑块加深印象。',
  }),
  biliLesson({
    id: 'v-m1-6',
    moduleId: 'm1',
    topicId: 'm1-t4',
    title: '1.6 动画直觉：为什么多项式能逼近 sin x 和 e^x？',
    teacher: '3Blue1Brown',
    styleTag: '动画直觉',
    bvid: THREE_BLUE_BVID,
    page: 11,
    focusTip: '看不懂泰勒系数为什么是 $\\frac{f^{(n)}(0)}{n!}$？看这节动画一遍就彻底通透！',
  }),
  biliLesson({
    id: 'v-m1-7',
    moduleId: 'm1',
    topicId: 'm1-t5',
    title: '1.7 函数的连续性与四类间断点判定',
    teacher: '宋浩老师',
    styleTag: '零基础精讲',
    bvid: SONGHAO_BVID,
    page: 15,
    focusTip: '数二小题送分点：先找无定义/分段点，再算左右极限区分可去、跳跃、无穷、振荡。',
  }),

  // ================= Module 2：一元函数微分学 =================
  biliLesson({
    id: 'v-m2-1',
    moduleId: 'm2',
    topicId: 'm2-t1',
    title: '2.1 动画直觉：导数的悖论与瞬时变化率',
    teacher: '3Blue1Brown',
    styleTag: '动画直觉',
    bvid: THREE_BLUE_BVID,
    page: 2,
    focusTip: '先用动画搞懂“瞬时速度为什么不是 0/0”，再学导数定义事半功倍。',
  }),
  biliLesson({
    id: 'v-m2-2',
    moduleId: 'm2',
    topicId: 'm2-t1',
    title: '2.2 导数的定义与可导条件',
    teacher: '宋浩老师',
    styleTag: '零基础精讲',
    bvid: SONGHAO_BVID,
    page: 18,
    focusTip: '重点练会“用导数定义凑极限”和“分段函数在分段点判可导”。',
  }),
  biliLesson({
    id: 'v-m2-3',
    moduleId: 'm2',
    topicId: 'm2-t2',
    title: '2.3 基本求导公式表与复合函数链式法则',
    teacher: '宋浩老师',
    styleTag: '零基础精讲',
    bvid: SONGHAO_BVID,
    page: 26,
    focusTip: '求导就像“剥洋葱”，由外向内一层层求导再相乘；配合 P28 求导公式表做到闭眼写出。',
  }),
  biliLesson({
    id: 'v-m2-4',
    moduleId: 'm2',
    topicId: 'm2-t2',
    title: '2.4 隐函数求导与对数求导法',
    teacher: '宋浩老师',
    styleTag: '零基础精讲',
    bvid: SONGHAO_BVID,
    page: 30,
    focusTip: '记住 $y$ 是 $x$ 的函数，遇到含 $y$ 项求导必须补乘 $y\'$！',
  }),
  biliLesson({
    id: 'v-m2-5',
    moduleId: 'm2',
    topicId: 'm2-t2',
    title: '2.5 参数方程求一阶与二阶导数',
    teacher: '宋浩老师',
    styleTag: '零基础精讲',
    bvid: SONGHAO_BVID,
    page: 31,
    focusTip: '数二超高频考点：求二阶导 $\\frac{d^2y}{dx^2}$ 时千万记住最后再除以一次 $x\'(t)$！',
  }),
  biliLesson({
    id: 'v-m2-6',
    moduleId: 'm2',
    topicId: 'm2-t3',
    title: '2.6 微分中值定理（罗尔 / 拉格朗日）',
    teacher: '宋浩老师',
    styleTag: '零基础精讲',
    bvid: SONGHAO_BVID,
    page: 37,
    focusTip: '零基础先吃透罗尔定理与拉格朗日中值定理的几何图像和最基础不等式证明。',
  }),
  biliLesson({
    id: 'v-m2-7',
    moduleId: 'm2',
    topicId: 'm2-t4',
    title: '2.7 函数的单调性与极值求法',
    teacher: '宋浩老师',
    styleTag: '零基础精讲',
    bvid: SONGHAO_BVID,
    page: 41,
    focusTip: '单调看 $f\'(x)$ 正负，极值找驻点 + 不可导点（P43 有极值专题例题可连看）。',
  }),
  biliLesson({
    id: 'v-m2-8',
    moduleId: 'm2',
    topicId: 'm2-t5',
    title: '2.8 曲线的凹凸性与拐点',
    teacher: '宋浩老师',
    styleTag: '零基础精讲',
    bvid: SONGHAO_BVID,
    page: 42,
    focusTip: '拐点要求二阶导两侧**变号**！看完马上去「动态实验 -> 极值与拐点联动」拖动探测线对照看。',
  }),

  // ================= Module 3：一元函数积分学 =================
  biliLesson({
    id: 'v-m3-1',
    moduleId: 'm3',
    topicId: 'm3-t2',
    title: '3.1 动画直觉：积分与微积分基本定理',
    teacher: '3Blue1Brown',
    styleTag: '动画直觉',
    bvid: THREE_BLUE_BVID,
    page: 8,
    focusTip: '彻底搞明白“求面积（积分）”为什么刚好是“求斜率（导数）”的逆运算！',
  }),
  biliLesson({
    id: 'v-m3-2',
    moduleId: 'm3',
    topicId: 'm3-t1',
    title: '3.2 不定积分的定义与基本积分表',
    teacher: '宋浩老师',
    styleTag: '零基础精讲',
    bvid: SONGHAO_BVID,
    page: 46,
    focusTip: '记住别漏积分常数 $+C$，并把 P47 基本积分表配合本站「遮挡记忆卡」背滚瓜烂熟。',
  }),
  biliLesson({
    id: 'v-m3-3',
    moduleId: 'm3',
    topicId: 'm3-t1',
    title: '3.3 第一类换元积分法（凑微分法）',
    teacher: '宋浩老师',
    styleTag: '零基础精讲',
    bvid: SONGHAO_BVID,
    page: 50,
    focusTip: '整个积分计算的地基！边看边暂停拿纸笔手算宋老师黑板上的每一道凑微分。',
  }),
  biliLesson({
    id: 'v-m3-4',
    moduleId: 'm3',
    topicId: 'm3-t1',
    title: '3.4 第二类换元积分法（三角 / 根式换元）',
    teacher: '宋浩老师',
    styleTag: '零基础精讲',
    bvid: SONGHAO_BVID,
    page: 51,
    focusTip: '重点记三大去根号模板：$\\sqrt{a^2-x^2}\\to a\\sin t$，$\\sqrt{a^2+x^2}\\to a\\tan t$。',
  }),
  biliLesson({
    id: 'v-m3-5',
    moduleId: 'm3',
    topicId: 'm3-t1',
    title: '3.5 分部积分法（“反对幂指三”实战）',
    teacher: '宋浩老师',
    styleTag: '零基础精讲',
    bvid: SONGHAO_BVID,
    page: 52,
    focusTip: '熟练掌握 $\\int x e^x dx$、$\\int \\ln x\\,dx$、$\\int e^x\\sin x\\,dx$ 三大母题！',
  }),
  biliLesson({
    id: 'v-m3-6',
    moduleId: 'm3',
    topicId: 'm3-t2',
    title: '3.6 定积分概念、变限积分与牛顿-莱布尼茨公式',
    teacher: '宋浩老师',
    styleTag: '零基础精讲',
    bvid: SONGHAO_BVID,
    page: 55,
    focusTip: '数二高频压轴衔接点：变限积分求导 + 洛必达法则，注意被积函数含 $x$ 时要先换元！',
  }),
  biliLesson({
    id: 'v-m3-7',
    moduleId: 'm3',
    topicId: 'm3-t4',
    title: '3.7 反常积分（无穷区间与瑕积分敛散性）',
    teacher: '宋浩老师',
    styleTag: '零基础精讲',
    bvid: SONGHAO_BVID,
    page: 58,
    focusTip: '记住 $p$-积分口诀：无穷区间 $p>1$ 收敛，瑕积分（P59）$p<1$ 收敛。',
  }),
  biliLesson({
    id: 'v-m3-8',
    moduleId: 'm3',
    topicId: 'm3-t5',
    title: '3.8 定积分几何应用：平面面积与旋转体体积',
    teacher: '宋浩老师',
    styleTag: '零基础精讲',
    bvid: SONGHAO_BVID,
    page: 66,
    focusTip: '数二解答题常客！先画草图定交点，区分绕 $x$ 轴圆盘法（P62 面积 + P66 旋转体体积）。',
  }),

  // ================= Module 4：多元函数微积分学（自动跳过非数二空间几何/三重/线面积分） =================
  biliLesson({
    id: 'v-m4-1',
    moduleId: 'm4',
    topicId: 'm4-t1',
    title: '4.1 偏导数概念与计算',
    teacher: '宋浩老师',
    styleTag: '零基础精讲',
    bvid: SONGHAO_BVID,
    page: 97,
    focusTip: '已自动帮你跳过 P77~P93 空间解析几何（数二不考）！求 $\\frac{\\partial z}{\\partial x}$ 时把 $y$ 当常数即可。',
  }),
  biliLesson({
    id: 'v-m4-2',
    moduleId: 'm4',
    topicId: 'm4-t1',
    title: '4.2 全微分与可微判定',
    teacher: '宋浩老师',
    styleTag: '零基础精讲',
    bvid: SONGHAO_BVID,
    page: 98,
    focusTip: '务必搞清“偏导连续 ⇒ 可微 ⇒ 连续且偏导存在”的单向推理链。',
  }),
  biliLesson({
    id: 'v-m4-3',
    moduleId: 'm4',
    topicId: 'm4-t2',
    title: '4.3 多元复合函数求导（链式法则与树状图）',
    teacher: '宋浩老师',
    styleTag: '零基础精讲',
    bvid: SONGHAO_BVID,
    page: 99,
    focusTip: '抽象函数二阶偏导是数二大题常客，统一用 $f_1\', f_2\'$ 记号，画树状图不漏项（可顺带看 P100 例题）。',
  }),
  biliLesson({
    id: 'v-m4-4',
    moduleId: 'm4',
    topicId: 'm4-t2',
    title: '4.4 多元隐函数求偏导',
    teacher: '宋浩老师',
    styleTag: '零基础精讲',
    bvid: SONGHAO_BVID,
    page: 101,
    focusTip: '牢记公式法 $\\frac{\\partial z}{\\partial x}=-\\frac{F_x\'}{F_z\'}$ 前面的负号，或用全微分不变性两边直接微分。',
  }),
  biliLesson({
    id: 'v-m4-5',
    moduleId: 'm4',
    topicId: 'm4-t3',
    title: '4.5 多元函数的极值（AC-B² 与拉格朗日乘数法）',
    teacher: '宋浩老师',
    styleTag: '零基础精讲',
    bvid: SONGHAO_BVID,
    page: 108,
    focusTip: '无条件极值套 $AC-B^2$，条件极值套拉格朗日乘数法，步骤非常固定！',
  }),
  biliLesson({
    id: 'v-m4-6',
    moduleId: 'm4',
    topicId: 'm4-t4',
    title: '4.6 二重积分直角坐标计算与交换积分次序',
    teacher: '宋浩老师',
    styleTag: '零基础精讲',
    bvid: SONGHAO_BVID,
    page: 114,
    focusTip: '数二每年必考大题！学会画积分区域并套口诀“后积先定限，限内画条线”。',
  }),
  biliLesson({
    id: 'v-m4-7',
    moduleId: 'm4',
    topicId: 'm4-t4',
    title: '4.7 极坐标下二重积分计算（圆域神器）',
    teacher: '宋浩老师',
    styleTag: '零基础精讲',
    bvid: SONGHAO_BVID,
    page: 117,
    focusTip: '若极坐标忘了先看 P115 急救；面积微元 $dxdy = r\\,drd\\theta$ 千万别漏写 $r$！',
  }),

  // ================= Module 5：常微分方程 =================
  biliLesson({
    id: 'v-m5-1',
    moduleId: 'm5',
    topicId: 'm5-t1',
    title: '5.1 可分离变量的微分方程',
    teacher: '宋浩老师',
    styleTag: '零基础精讲',
    bvid: SONGHAO_BVID,
    page: 70,
    focusTip: '微分方程最友好的入门：把 $y$ 放一边、$x$ 放另一边，两边直接积分。',
  }),
  biliLesson({
    id: 'v-m5-2',
    moduleId: 'm5',
    topicId: 'm5-t1',
    title: '5.2 齐次微分方程（u = y/x 换元法）',
    teacher: '宋浩老师',
    styleTag: '零基础精讲',
    bvid: SONGHAO_BVID,
    page: 71,
    focusTip: '记住固定起手式：令 $u=y/x \\implies y=ux,\\ y\'=u+xu\'$，立刻化为可分离变量！',
  }),
  biliLesson({
    id: 'v-m5-3',
    moduleId: 'm5',
    topicId: 'm5-t2',
    title: '5.3 一阶线性微分方程通解公式',
    teacher: '宋浩老师',
    styleTag: '零基础精讲',
    bvid: SONGHAO_BVID,
    page: 72,
    focusTip: '套公式前第一步永远是把 $y\'$ 系数化为 $1$，口诀“外负内正，内积加 C”。',
  }),
  biliLesson({
    id: 'v-m5-4',
    moduleId: 'm5',
    topicId: 'm5-t3',
    title: '5.4 二阶常系数齐次线性微分方程',
    teacher: '宋浩老师',
    styleTag: '零基础精讲',
    bvid: SONGHAO_BVID,
    page: 75,
    focusTip: '解一元二次特征方程，三种根（两实根/重根/复根）直接套模板，稳拿满分！',
  }),
  biliLesson({
    id: 'v-m5-5',
    moduleId: 'm5',
    topicId: 'm5-t4',
    title: '5.5 二阶常系数非齐次线性微分方程',
    teacher: '宋浩老师',
    styleTag: '零基础精讲',
    bvid: SONGHAO_BVID,
    page: 76,
    focusTip: '重点听清设特解时 $x^k$ 的重根碰撞判定，看完去「公式实验室 -> 易混对比」巩固一遍！',
  }),
];

/**
 * Parse user-pasted Bilibili URL/BV ID, YouTube URL, or direct MP4 URL
 */
export function parseVideoInput(raw: string): {
  bvid?: string;
  page?: number;
  youtubeId?: string;
  externalUrl: string;
} {
  const trimmed = raw.trim();
  const bvMatch = trimmed.match(/BV[0-9A-Za-z]{10}/);
  const pMatch = trimmed.match(/[?&]p=(\d+)/i);
  if (bvMatch) {
    const bvid = bvMatch[0];
    const page = pMatch ? Math.max(1, Number(pMatch[1])) : 1;
    return {
      bvid,
      page,
      externalUrl: `https://www.bilibili.com/video/${bvid}/?p=${page}`,
    };
  }
  const ytMatch = trimmed.match(
    /(?:youtube\.com\/(?:watch\?v=|embed\/|shorts\/)|youtu\.be\/)([0-9A-Za-z_-]{11})/
  );
  if (ytMatch) {
    const youtubeId = ytMatch[1];
    return {
      youtubeId,
      externalUrl: `https://www.youtube.com/watch?v=${youtubeId}`,
    };
  }
  const url = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
  return { externalUrl: url };
}
