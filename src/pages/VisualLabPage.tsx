import React, { useMemo, useState, useTransition } from 'react';
import type { Data, Layout, Shape } from 'plotly.js';
import {
  Activity,
  Box,
  GitCommitHorizontal,
  Layers,
  SlidersHorizontal,
  TrendingUp,
} from 'lucide-react';
import { PlotlyChart } from '../components/PlotlyChart';
import { useUiMode } from '../contexts/UiModeContext';
import { FormulaBlock, MathText } from '../components/MathText';

type ExperimentId = 'derivative' | 'riemann' | 'taylor' | 'extrema' | 'transform' | 'surface3d';

const EXPERIMENTS: { id: ExperimentId; title: string; short: string; module: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { id: 'derivative', title: '导数与切线逼近', short: '导数切线', module: 'Module 2', icon: TrendingUp },
  { id: 'riemann', title: '定积分黎曼和', short: '黎曼和', module: 'Module 3', icon: Layers },
  { id: 'taylor', title: '泰勒展开逼近', short: '泰勒逼近', module: 'Module 1', icon: Activity },
  { id: 'extrema', title: '极值与拐点三图联动', short: '极值拐点', module: 'Module 2', icon: GitCommitHorizontal },
  { id: 'transform', title: '初等函数变换与反函数', short: '函数变换', module: 'Module 0', icon: SlidersHorizontal },
  { id: 'surface3d', title: '3D 曲面偏导与二重积分', short: '3D 偏导', module: 'Module 4', icon: Box },
];

function linspace(start: number, end: number, count: number): number[] {
  const arr: number[] = [];
  const step = (end - start) / (count - 1);
  for (let i = 0; i < count; i++) arr.push(start + i * step);
  return arr;
}

function factorial(n: number): number {
  let r = 1;
  for (let i = 2; i <= n; i++) r *= i;
  return r;
}

export const VisualLabPage: React.FC = () => {
  const { focusMode } = useUiMode();
  const [activeExp, setActiveExp] = useState<ExperimentId>('derivative');
  const [visualExp, setVisualExp] = useState<ExperimentId>('derivative');
  const [, startTransition] = useTransition();

  const handleSelectExp = (id: ExperimentId) => {
    setVisualExp(id);
    startTransition(() => {
      setActiveExp(id);
    });
  };

  // 1. Derivative state
  const [derivFn, setDerivFn] = useState<'x2' | 'cubic' | 'sin' | 'exp'>('x2');
  const [x0, setX0] = useState(1.0);
  const [dx, setDx] = useState(1.2);

  // 2. Riemann state
  const [riemFn, setRiemFn] = useState<'x2' | 'sin' | 'exp' | 'semicircle'>('x2');
  const [riemN, setRiemN] = useState(8);
  const [riemMethod, setRiemMethod] = useState<'left' | 'mid' | 'right'>('mid');

  // 3. Taylor state
  const [taylorFn, setTaylorFn] = useState<'sin' | 'exp' | 'cos' | 'ln1x'>('sin');
  const [taylorN, setTaylorN] = useState(3);

  // 4. Extrema & Inflection state
  const [extFn, setExtFn] = useState<'cubic' | 'quartic' | 'gauss'>('cubic');
  const [probeX, setProbeX] = useState(0.0);

  // 5. Elementary transform state
  const [baseFn, setBaseFn] = useState<'sin' | 'quad' | 'exp' | 'ln' | 'arctan'>('sin');
  const [ampA, setAmpA] = useState(1.0);
  const [freqW, setFreqW] = useState(1.0);
  const [shiftPhi, setShiftPhi] = useState(0.0);
  const [shiftK, setShiftK] = useState(0.0);
  const [showInverse, setShowInverse] = useState(false);

  // 6. 3D surface state
  const [surfFn, setSurfFn] = useState<'paraboloid' | 'saddle' | 'gaussian' | 'wave'>('saddle');
  const [sliceX, setSliceX] = useState(0.5);
  const [sliceY, setSliceY] = useState(-0.4);

  // ==================== EXP 1: DERIVATIVE ====================
  const derivativeModel = useMemo(() => {
    if (activeExp !== 'derivative') return null;
    const defs = {
      x2: { label: 'f(x) = x^2', f: (x: number) => x * x, df: (x: number) => 2 * x, range: [-3, 3] as [number, number] },
      cubic: { label: 'f(x) = \\frac{1}{3}x^3 - x', f: (x: number) => (x * x * x) / 3 - x, df: (x: number) => x * x - 1, range: [-3, 3] as [number, number] },
      sin: { label: 'f(x) = \\sin x', f: Math.sin, df: Math.cos, range: [-4, 4] as [number, number] },
      exp: { label: 'f(x) = e^{0.5x}', f: (x: number) => Math.exp(0.5 * x), df: (x: number) => 0.5 * Math.exp(0.5 * x), range: [-3, 3] as [number, number] },
    };
    const cur = defs[derivFn];
    const safeDx = Math.abs(dx) < 0.02 ? (dx >= 0 ? 0.02 : -0.02) : dx;
    const xs = linspace(cur.range[0], cur.range[1], 220);
    const ys = xs.map(cur.f);

    const y0 = cur.f(x0);
    const x1 = x0 + safeDx;
    const y1 = cur.f(x1);
    const secantSlope = (y1 - y0) / safeDx;
    const trueSlope = cur.df(x0);

    const lineXs = [cur.range[0], cur.range[1]];
    const secantYs = lineXs.map((x) => y0 + secantSlope * (x - x0));
    const tangentYs = lineXs.map((x) => y0 + trueSlope * (x - x0));

    const data: Data[] = [
      { x: xs, y: ys, type: 'scatter', mode: 'lines', name: '原函数 f(x)', line: { color: '#3b82f6', width: 2.5 } },
      { x: lineXs, y: tangentYs, type: 'scatter', mode: 'lines', name: '切线 (精确导数)', line: { color: '#10b981', width: 2 } },
      { x: lineXs, y: secantYs, type: 'scatter', mode: 'lines', name: '割线 (平均变化率)', line: { color: '#f59e0b', width: 2, dash: 'dash' } },
      { x: [x0, x1, x1], y: [y0, y0, y1], type: 'scatter', mode: 'lines', name: 'Δx / Δy 增量', line: { color: '#94a3b8', width: 1.5, dash: 'dot' } },
      { x: [x0, x1], y: [y0, y1], type: 'scatter', mode: 'markers', name: 'P(x₀) 与 Q(x₀+Δx)', marker: { size: [10, 9], color: ['#10b981', '#f59e0b'] } },
    ];

    const yMin = Math.min(...ys) - 1;
    const yMax = Math.max(...ys) + 1;
    const layout: Partial<Layout> = {
      xaxis: { range: cur.range, title: { text: 'x' } },
      yaxis: { range: [yMin, yMax], title: { text: 'y' } },
    };
    return { cur, safeDx, y0, secantSlope, trueSlope, data, layout };
  }, [activeExp, derivFn, x0, dx]);

  // ==================== EXP 2: RIEMANN SUM ====================
  const riemannModel = useMemo(() => {
    if (activeExp !== 'riemann') return null;
    const defs = {
      x2: { label: 'f(x) = x^2', a: 0, b: 2, f: (x: number) => x * x, exact: 8 / 3 },
      sin: { label: 'f(x) = \\sin x + 1.2', a: 0, b: Math.PI, f: (x: number) => Math.sin(x) + 1.2, exact: 2 + 1.2 * Math.PI },
      exp: { label: 'f(x) = e^{0.5x}', a: 0, b: 2, f: (x: number) => Math.exp(0.5 * x), exact: 2 * (Math.E - 1) },
      semicircle: { label: 'f(x) = \\sqrt{4 - x^2}', a: -2, b: 2, f: (x: number) => Math.sqrt(Math.max(0, 4 - x * x)), exact: 2 * Math.PI },
    };
    const cur = defs[riemFn];
    const xs = linspace(cur.a, cur.b, 200);
    const ys = xs.map(cur.f);
    const width = (cur.b - cur.a) / riemN;

    let sum = 0;
    const shapes: Partial<Shape>[] = [];
    const sampleX: number[] = [];
    const sampleY: number[] = [];

    for (let i = 0; i < riemN; i++) {
      const left = cur.a + i * width;
      const right = left + width;
      const sample =
        riemMethod === 'left' ? left : riemMethod === 'right' ? right : (left + right) / 2;
      const h = cur.f(sample);
      sum += h * width;
      sampleX.push(sample);
      sampleY.push(h);
      shapes.push({
        type: 'rect',
        x0: left,
        x1: right,
        y0: 0,
        y1: h,
        fillcolor: 'rgba(59, 130, 246, 0.24)',
        line: { color: 'rgba(37, 99, 235, 0.72)', width: riemN > 45 ? 0.6 : 1.2 },
      });
    }

    const data: Data[] = [
      { x: xs, y: ys, type: 'scatter', mode: 'lines', name: '被积函数 f(x)', line: { color: '#ef4444', width: 2.5 } },
      {
        x: sampleX,
        y: sampleY,
        type: 'scatter',
        mode: 'markers',
        name: '矩形取样高点',
        marker: { size: riemN > 40 ? 3 : 5, color: '#2563eb' },
      },
    ];

    const layout: Partial<Layout> = {
      shapes,
      xaxis: { range: [cur.a - 0.15, cur.b + 0.15], title: { text: 'x' } },
      yaxis: { range: [0, Math.max(...ys) * 1.15], title: { text: 'y' } },
    };

    return { cur, sum, error: Math.abs(sum - cur.exact), data, layout };
  }, [activeExp, riemFn, riemN, riemMethod]);

  // ==================== EXP 3: TAYLOR APPROXIMATION ====================
  const taylorModel = useMemo(() => {
    if (activeExp !== 'taylor') return null;
    const evalTaylor = (fn: typeof taylorFn, x: number, order: number) => {
      let s = 0;
      if (fn === 'exp') {
        for (let k = 0; k <= order; k++) s += Math.pow(x, k) / factorial(k);
      } else if (fn === 'sin') {
        for (let k = 0; k <= order; k++) {
          if (k % 2 === 1) {
            const sign = ((k - 1) / 2) % 2 === 0 ? 1 : -1;
            s += sign * (Math.pow(x, k) / factorial(k));
          }
        }
      } else if (fn === 'cos') {
        for (let k = 0; k <= order; k++) {
          if (k % 2 === 0) {
            const sign = (k / 2) % 2 === 0 ? 1 : -1;
            s += sign * (Math.pow(x, k) / factorial(k));
          }
        }
      } else {
        for (let k = 1; k <= order; k++) {
          const sign = (k - 1) % 2 === 0 ? 1 : -1;
          s += sign * (Math.pow(x, k) / k);
        }
      }
      return s;
    };

    const buildLatex = (fn: typeof taylorFn, order: number): string => {
      const terms: string[] = [];
      if (fn === 'exp') {
        for (let k = 0; k <= order; k++) {
          if (k === 0) terms.push('1');
          else if (k === 1) terms.push('+ x');
          else terms.push(`+ \\frac{x^{${k}}}{${k}!}`);
        }
      } else if (fn === 'sin') {
        for (let k = 1; k <= order; k += 2) {
          const sign = ((k - 1) / 2) % 2 === 0 ? (terms.length ? '+ ' : '') : '- ';
          terms.push(k === 1 ? `${sign}x` : `${sign}\\frac{x^{${k}}}{${k}!}`);
        }
      } else if (fn === 'cos') {
        for (let k = 0; k <= order; k += 2) {
          const sign = (k / 2) % 2 === 0 ? (terms.length ? '+ ' : '') : '- ';
          terms.push(k === 0 ? '1' : `${sign}\\frac{x^{${k}}}{${k}!}`);
        }
      } else {
        for (let k = 1; k <= order; k++) {
          const sign = (k - 1) % 2 === 0 ? (terms.length ? '+ ' : '') : '- ';
          terms.push(k === 1 ? `${sign}x` : `${sign}\\frac{x^{${k}}}{${k}}`);
        }
      }
      return `P_{${order}}(x) = ${terms.join(' ') || '0'}`;
    };

    const meta = {
      sin: { label: '\\sin x', f: Math.sin, range: [-5, 5] as [number, number], yRange: [-2.4, 2.4] as [number, number] },
      exp: { label: 'e^x', f: Math.exp, range: [-3, 3] as [number, number], yRange: [-2, 12] as [number, number] },
      cos: { label: '\\cos x', f: Math.cos, range: [-5, 5] as [number, number], yRange: [-2.4, 2.4] as [number, number] },
      ln1x: { label: '\\ln(1+x)', f: (x: number) => Math.log(1 + x), range: [-0.92, 2.2] as [number, number], yRange: [-3, 2] as [number, number] },
    }[taylorFn];

    const xs = linspace(meta.range[0], meta.range[1], 240);
    const trueYs = xs.map(meta.f);
    const polyYs = xs.map((x) => evalTaylor(taylorFn, x, taylorN));

    // Max error on [-0.8, 0.8]
    const probeXs = linspace(-0.8, 0.8, 80);
    const maxErr = Math.max(...probeXs.map((x) => Math.abs(meta.f(x) - evalTaylor(taylorFn, x, taylorN))));

    const data: Data[] = [
      { x: xs, y: trueYs, type: 'scatter', mode: 'lines', name: '原函数 f(x)', line: { color: '#3b82f6', width: 2.5 } },
      { x: xs, y: polyYs, type: 'scatter', mode: 'lines', name: `泰勒多项式 P_${taylorN}(x)`, line: { color: '#ef4444', width: 2.2, dash: 'dash' } },
    ];

    const layout: Partial<Layout> = {
      xaxis: { range: meta.range, title: { text: 'x' } },
      yaxis: { range: meta.yRange, title: { text: 'y' } },
    };

    return { meta, latex: buildLatex(taylorFn, taylorN), maxErr, data, layout };
  }, [activeExp, taylorFn, taylorN]);

  // ==================== EXP 4: EXTREMA & INFLECTION (3 LINKED PLOTS) ====================
  const extremaModel = useMemo(() => {
    if (activeExp !== 'extrema') return null;
    const defs = {
      cubic: {
        label: 'f(x) = x^3 - 3x',
        f: (x: number) => x ** 3 - 3 * x,
        df: (x: number) => 3 * x * x - 3,
        ddf: (x: number) => 6 * x,
        range: [-2.6, 2.6] as [number, number],
        extremaX: [-1, 1],
        inflectionX: [0],
      },
      quartic: {
        label: 'f(x) = \\frac{1}{4}x^4 - \\frac{1}{2}x^2',
        f: (x: number) => 0.25 * x ** 4 - 0.5 * x ** 2,
        df: (x: number) => x ** 3 - x,
        ddf: (x: number) => 3 * x ** 2 - 1,
        range: [-2.2, 2.2] as [number, number],
        extremaX: [-1, 0, 1],
        inflectionX: [-1 / Math.sqrt(3), 1 / Math.sqrt(3)],
      },
      gauss: {
        label: 'f(x) = x e^{-x^2/2}',
        f: (x: number) => x * Math.exp((-x * x) / 2),
        df: (x: number) => (1 - x * x) * Math.exp((-x * x) / 2),
        ddf: (x: number) => x * (x * x - 3) * Math.exp((-x * x) / 2),
        range: [-3, 3] as [number, number],
        extremaX: [-1, 1],
        inflectionX: [-Math.sqrt(3), 0, Math.sqrt(3)],
      },
    };
    const cur = defs[extFn];
    const xs = linspace(cur.range[0], cur.range[1], 220);
    const y0 = xs.map(cur.f);
    const y1 = xs.map(cur.df);
    const y2 = xs.map(cur.ddf);

    const p0 = cur.f(probeX);
    const p1 = cur.df(probeX);
    const p2 = cur.ddf(probeX);

    const data: Data[] = [
      // Subplot 1: f(x)
      { x: xs, y: y0, type: 'scatter', mode: 'lines', name: 'f(x) 原函数', line: { color: '#3b82f6', width: 2.3 }, xaxis: 'x', yaxis: 'y' },
      { x: cur.extremaX, y: cur.extremaX.map(cur.f), type: 'scatter', mode: 'markers', name: '极值点 (f\'=0)', marker: { color: '#10b981', size: 8, symbol: 'diamond' }, xaxis: 'x', yaxis: 'y' },
      { x: cur.inflectionX, y: cur.inflectionX.map(cur.f), type: 'scatter', mode: 'markers', name: '拐点 (f\'\'=0变号)', marker: { color: '#f59e0b', size: 8, symbol: 'square' }, xaxis: 'x', yaxis: 'y' },
      { x: [probeX], y: [p0], type: 'scatter', mode: 'markers', showlegend: false, marker: { color: '#ef4444', size: 9 }, xaxis: 'x', yaxis: 'y' },

      // Subplot 2: f'(x)
      { x: xs, y: y1, type: 'scatter', mode: 'lines', name: 'f\'(x) 一阶导', line: { color: '#10b981', width: 2 }, xaxis: 'x2', yaxis: 'y2' },
      { x: [probeX], y: [p1], type: 'scatter', mode: 'markers', showlegend: false, marker: { color: '#ef4444', size: 8 }, xaxis: 'x2', yaxis: 'y2' },

      // Subplot 3: f''(x)
      { x: xs, y: y2, type: 'scatter', mode: 'lines', name: 'f\'\'(x) 二阶导', line: { color: '#f59e0b', width: 2 }, xaxis: 'x3', yaxis: 'y3' },
      { x: [probeX], y: [p2], type: 'scatter', mode: 'markers', showlegend: false, marker: { color: '#ef4444', size: 8 }, xaxis: 'x3', yaxis: 'y3' },
    ];

    const shapes: Partial<Shape>[] = [
      { type: 'line', x0: probeX, x1: probeX, y0: 0, y1: 1, xref: 'x', yref: 'paper', line: { color: 'rgba(239,68,68,0.65)', width: 1.5, dash: 'dot' } },
    ];

    const layout: Partial<Layout> = {
      shapes,
      margin: { t: 16, r: 16, b: 78, l: 46 },
      xaxis: { domain: [0, 1], range: cur.range, anchor: 'y', showticklabels: false },
      yaxis: { domain: [0.69, 1], title: { text: 'f(x)' } },
      xaxis2: { domain: [0, 1], range: cur.range, anchor: 'y2', showticklabels: false },
      yaxis2: { domain: [0.35, 0.64], title: { text: "f'(x)" } },
      xaxis3: { domain: [0, 1], range: cur.range, anchor: 'y3', title: { text: 'x' } },
      yaxis3: { domain: [0, 0.29], title: { text: "f''(x)" } },
    };

    return { cur, p0, p1, p2, data, layout };
  }, [activeExp, extFn, probeX]);

  // ==================== EXP 5: ELEMENTARY FUNCTION TRANSFORM & INVERSE ====================
  const transformModel = useMemo(() => {
    if (activeExp !== 'transform') return null;
    const defs = {
      sin: { label: '\\sin x', f: Math.sin, dom: [-5, 5] as [number, number], invDom: [-Math.PI / 2, Math.PI / 2] as [number, number] },
      quad: { label: 'x^2', f: (x: number) => x * x, dom: [-4, 4] as [number, number], invDom: [0, 3] as [number, number] },
      exp: { label: 'e^x', f: Math.exp, dom: [-3.5, 2.5] as [number, number], invDom: [-3, 2] as [number, number] },
      ln: { label: '\\ln x', f: Math.log, dom: [0.06, 6] as [number, number], invDom: [0.08, 5] as [number, number] },
      arctan: { label: '\\arctan x', f: Math.atan, dom: [-5, 5] as [number, number], invDom: [-5, 5] as [number, number] },
    };
    const cur = defs[baseFn];
    const xs = linspace(cur.dom[0], cur.dom[1], 240);
    const baseYs = xs.map(cur.f);

    const transXs: number[] = [];
    const transYs: number[] = [];
    const scanXs = linspace(-5.5, 5.5, 320);
    for (const x of scanXs) {
      const inner = freqW * (x - shiftPhi);
      if (baseFn === 'ln' && inner <= 0.03) continue;
      const y = ampA * cur.f(inner) + shiftK;
      if (Number.isFinite(y) && Math.abs(y) <= 15) {
        transXs.push(x);
        transYs.push(y);
      }
    }

    const data: Data[] = [
      { x: xs, y: baseYs, type: 'scatter', mode: 'lines', name: '基础母函数 f(x)', line: { color: '#94a3b8', width: 1.8, dash: 'dot' } },
      { x: transXs, y: transYs, type: 'scatter', mode: 'lines', name: '变换后 y = Af(ω(x-φ))+k', line: { color: '#3b82f6', width: 2.6 } },
    ];

    if (showInverse) {
      const invXs = linspace(cur.invDom[0], cur.invDom[1], 140);
      const invOrigY = invXs.map(cur.f);
      data.push(
        { x: [-6, 6], y: [-6, 6], type: 'scatter', mode: 'lines', name: '对称轴 y = x', line: { color: '#f59e0b', width: 1.4, dash: 'dash' } },
        { x: invOrigY, y: invXs, type: 'scatter', mode: 'lines', name: '反函数（关于 y=x 对称）', line: { color: '#10b981', width: 2.3 } }
      );
    }

    const layout: Partial<Layout> = {
      xaxis: { range: [-5.5, 5.5], title: { text: 'x' }, scaleanchor: showInverse ? 'y' : undefined },
      yaxis: { range: [-5.5, 5.5], title: { text: 'y' } },
    };

    return { cur, data, layout };
  }, [activeExp, baseFn, ampA, freqW, shiftPhi, shiftK, showInverse]);

  // ==================== EXP 6: 3D SURFACE, PARTIAL DERIVATIVES & DOUBLE INTEGRAL ====================
  const surfaceModel = useMemo(() => {
    if (activeExp !== 'surface3d') return null;
    const defs = {
      saddle: {
        label: 'z = x^2 - y^2\\text{（马鞍面）}',
        f: (x: number, y: number) => x * x - y * y,
        fx: (x: number) => 2 * x,
        fy: (_x: number, y: number) => -2 * y,
        exactInt: 0,
      },
      paraboloid: {
        label: 'z = x^2 + y^2\\text{（椭圆抛物面）}',
        f: (x: number, y: number) => x * x + y * y,
        fx: (x: number) => 2 * x,
        fy: (_x: number, y: number) => 2 * y,
        exactInt: (2 * 16) / 3 * 2, // over [-2,2]^2: int_{-2}^2 int_{-2}^2 (x^2+y^2) = 2 * 4 * (16/3) = 128/3
      },
      gaussian: {
        label: 'z = 2e^{-(x^2+y^2)/2}\\text{（二元钟形峰）}',
        f: (x: number, y: number) => 2 * Math.exp(-(x * x + y * y) / 2),
        fx: (x: number, y: number) => -2 * x * Math.exp(-(x * x + y * y) / 2),
        fy: (x: number, y: number) => -2 * y * Math.exp(-(x * x + y * y) / 2),
        exactInt: 11.497,
      },
      wave: {
        label: 'z = \\sin(x)\\cos(y)\\text{（波浪曲面）}',
        f: (x: number, y: number) => Math.sin(x) * Math.cos(y),
        fx: (x: number, y: number) => Math.cos(x) * Math.cos(y),
        fy: (x: number, y: number) => -Math.sin(x) * Math.sin(y),
        exactInt: 0,
      },
    };

    const cur = defs[surfFn];
    const grid = linspace(-2, 2, 29);
    const zMatrix = grid.map((y) => grid.map((x) => cur.f(x, y)));

    // Cross-section curve along y = sliceY (partial x)
    const xLine = linspace(-2, 2, 45);
    const zAlongX = xLine.map((x) => cur.f(x, sliceY));
    const yConst = xLine.map(() => sliceY);

    // Cross-section curve along x = sliceX (partial y)
    const yLine = linspace(-2, 2, 45);
    const zAlongY = yLine.map((y) => cur.f(sliceX, y));
    const xConst = yLine.map(() => sliceX);

    const z0 = cur.f(sliceX, sliceY);
    const dzdx = cur.fx(sliceX, sliceY);
    const dzdy = cur.fy(sliceX, sliceY);

    const data: Data[] = [
      {
        type: 'surface',
        x: grid,
        y: grid,
        z: zMatrix,
        opacity: 0.82,
        colorscale: 'Portland',
        showscale: false,
        name: '曲面 z=f(x,y)',
      },
      {
        type: 'scatter3d',
        mode: 'lines',
        x: xLine,
        y: yConst,
        z: zAlongX,
        name: `固定 y=${sliceY.toFixed(1)}（沿 x 切线）`,
        line: { color: '#ef4444', width: 6 },
      },
      {
        type: 'scatter3d',
        mode: 'lines',
        x: xConst,
        y: yLine,
        z: zAlongY,
        name: `固定 x=${sliceX.toFixed(1)}（沿 y 切线）`,
        line: { color: '#10b981', width: 6 },
      },
      {
        type: 'scatter3d',
        mode: 'markers',
        x: [sliceX],
        y: [sliceY],
        z: [z0],
        name: '交点 (x₀, y₀, z₀)',
        marker: { size: 6, color: '#ffffff', line: { color: '#1e293b', width: 2 } },
      },
    ];

    const layout: Partial<Layout> = {
      margin: { t: 10, r: 10, b: 70, l: 10 },
      scene: {
        camera: { eye: { x: 1.9, y: 1.8, z: 1.35 } },
      },
    };

    const exactVol = surfFn === 'paraboloid' ? 128 / 3 : cur.exactInt;
    return { cur, z0, dzdx, dzdy, exactVol, data, layout };
  }, [activeExp, surfFn, sliceX, sliceY]);

  const activePlot = useMemo(() => {
    if (activeExp === 'derivative' && derivativeModel) {
      return { data: derivativeModel.data, layout: derivativeModel.layout, height: 380 };
    }
    if (activeExp === 'riemann' && riemannModel) {
      return { data: riemannModel.data, layout: riemannModel.layout, height: 380 };
    }
    if (activeExp === 'taylor' && taylorModel) {
      return { data: taylorModel.data, layout: taylorModel.layout, height: 380 };
    }
    if (activeExp === 'extrema' && extremaModel) {
      return { data: extremaModel.data, layout: extremaModel.layout, height: 500 };
    }
    if (activeExp === 'transform' && transformModel) {
      return { data: transformModel.data, layout: transformModel.layout, height: 400 };
    }
    if (activeExp === 'surface3d' && surfaceModel) {
      return { data: surfaceModel.data, layout: surfaceModel.layout, height: 440 };
    }
    return null;
  }, [activeExp, derivativeModel, riemannModel, taylorModel, extremaModel, transformModel, surfaceModel]);

  return (
    <div className="space-y-5">
      {/* iOS Large Title */}
      <section className="space-y-1 px-0.5">
        <h1 className="text-[28px] sm:text-[32px] font-bold tracking-tight text-[#1c1c1e] dark:text-white leading-tight">
          动态实验
        </h1>
        {!focusMode && (
          <p className="text-[13px] text-[#8e8e93]">
            手拖滑块看几何变化 · 5 大 2D 实验 + 3D 曲面偏导
          </p>
        )}
      </section>

      {/* Clean Single-Row iOS Experiment Pill Rail */}
      <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-0.5">
        {EXPERIMENTS.map((exp) => {
          const Icon = exp.icon;
          const active = visualExp === exp.id;
          return (
            <button
              key={exp.id}
              type="button"
              onClick={(e) => {
                e.currentTarget.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' });
                handleSelectExp(exp.id);
              }}
              className={`ios-btn shrink-0 inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full text-[13px] font-medium transition-colors duration-100 ${
                active
                  ? 'bg-[#007aff] dark:bg-[#0a84ff] text-white shadow-xs'
                  : 'bg-white dark:bg-[#1c1c1e] text-[#3a3a3c] dark:text-[#d1d1d6]'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              <span>{exp.short}</span>
            </button>
          );
        })}
      </div>

      {/* Unified Experiment Card — reuses persistent Plotly instance across all 2D experiments (zero purge lag!) */}
      <div className="ios-card p-4 sm:p-6 space-y-5">
      {/* ================= 1. DERIVATIVE & TANGENT ================= */}
      {activeExp === 'derivative' && derivativeModel && (
        <div className="space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-base sm:text-lg font-bold text-[#1f1f1d] dark:text-white">
                实验 1：导数与切线（割线逼近切线）
              </h2>
              <p className="text-xs text-[#787774] dark:text-[#9b9a97]">
                拖动步长 Δx 向 0 靠近，观察黄色虚线（割线）如何与绿色实线（切线）重合。
              </p>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {(
                [
                  ['x2', 'x²'],
                  ['cubic', '⅓x³ - x'],
                  ['sin', 'sin x'],
                  ['exp', 'e^(0.5x)'],
                ] as const
              ).map(([id, label]) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => setDerivFn(id)}
                  className={`px-2.5 py-1 rounded-md text-xs font-medium ${
                    derivFn === id
                      ? 'bg-[#007aff] dark:bg-[#0a84ff] text-white rounded-full'
                      : 'bg-[#f2f2f7] dark:bg-[#2c2c2e] text-[#3a3a3c] dark:text-[#d1d1d6] rounded-full'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 bg-[#f2f2f7] dark:bg-[#2c2c2e] p-4 rounded-2xl">
            <label className="space-y-1.5 block">
              <div className="flex justify-between text-xs font-medium">
                <span>切点位置 x₀</span>
                <span className="font-mono text-blue-600 dark:text-blue-400">{x0.toFixed(2)}</span>
              </div>
              <input
                type="range"
                min={-2.2}
                max={2.2}
                step={0.05}
                value={x0}
                onChange={(e) => setX0(Number(e.target.value))}
                className="w-full"
              />
            </label>

            <label className="space-y-1.5 block">
              <div className="flex justify-between text-xs font-medium">
                <span>增量步长 Δx（拖向 0 观察极限）</span>
                <span className="font-mono text-amber-600 dark:text-amber-400">
                  {derivativeModel.safeDx.toFixed(2)}
                </span>
              </div>
              <input
                type="range"
                min={-1.8}
                max={1.8}
                step={0.04}
                value={dx}
                onChange={(e) => setDx(Number(e.target.value))}
                className="w-full"
              />
            </label>
          </div>

          <div className="grid grid-cols-3 gap-2.5 text-center">
            <div className="rounded-2xl bg-[#f2f2f7] dark:bg-[#2c2c2e] p-3">
              <div className="text-[11px] text-[#787774]">割线斜率 Δy/Δx</div>
              <div className="text-base sm:text-lg font-bold font-mono text-amber-600 dark:text-amber-400">
                {derivativeModel.secantSlope.toFixed(4)}
              </div>
            </div>
            <div className="rounded-2xl bg-[#f2f2f7] dark:bg-[#2c2c2e] p-3">
              <div className="text-[11px] text-[#787774]">精确导数 f'(x₀)</div>
              <div className="text-base sm:text-lg font-bold font-mono text-emerald-600 dark:text-emerald-400">
                {derivativeModel.trueSlope.toFixed(4)}
              </div>
            </div>
            <div className="rounded-2xl bg-[#f2f2f7] dark:bg-[#2c2c2e] p-3">
              <div className="text-[11px] text-[#787774]">两者误差</div>
              <div className="text-base sm:text-lg font-bold font-mono text-[#1f1f1d] dark:text-white">
                {Math.abs(derivativeModel.secantSlope - derivativeModel.trueSlope).toFixed(4)}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ================= 2. RIEMANN SUM ================= */}
      {activeExp === 'riemann' && riemannModel && (
        <div className="space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-base sm:text-lg font-bold text-[#1f1f1d] dark:text-white">
                实验 2：定积分黎曼和（矩形面积逼近曲边梯形）
              </h2>
              <p className="text-xs text-[#787774] dark:text-[#9b9a97]">
                增大分割份数 n，体会“无限细分、以直代曲、求和取极限”的定积分定义本质。
              </p>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {(
                [
                  ['x2', 'x² [0,2]'],
                  ['sin', 'sin x+1.2 [0,π]'],
                  ['exp', 'e^(0.5x) [0,2]'],
                  ['semicircle', '√(4-x²) 半圆'],
                ] as const
              ).map(([id, label]) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => setRiemFn(id)}
                  className={`px-2.5 py-1 rounded-md text-xs font-medium ${
                    riemFn === id
                      ? 'bg-[#007aff] dark:bg-[#0a84ff] text-white rounded-full'
                      : 'bg-[#f2f2f7] dark:bg-[#2c2c2e] text-[#3a3a3c] dark:text-[#d1d1d6] rounded-full'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 bg-[#f2f2f7] dark:bg-[#2c2c2e] p-4 rounded-2xl">
            <label className="space-y-1.5 block">
              <div className="flex justify-between text-xs font-medium">
                <span>区间等分矩形数 n</span>
                <span className="font-mono text-blue-600 dark:text-blue-400">n = {riemN}</span>
              </div>
              <input
                type="range"
                min={2}
                max={80}
                step={1}
                value={riemN}
                onChange={(e) => setRiemN(Number(e.target.value))}
                className="w-full"
              />
            </label>

            <div className="space-y-1.5">
              <div className="text-xs font-medium">矩形高取样点方式</div>
              <div className="flex gap-1.5">
                {(
                  [
                    ['left', '左端点'],
                    ['mid', '中点（最准）'],
                    ['right', '右端点'],
                  ] as const
                ).map(([m, label]) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => setRiemMethod(m)}
                    className={`flex-1 py-1.5 rounded-lg text-xs font-medium border transition ${
                      riemMethod === m
                        ? 'border-blue-500 bg-blue-50 dark:bg-blue-950/40 text-blue-700 dark:text-blue-300'
                        : 'border-[#e5e4df] dark:border-[#343432] bg-white dark:bg-[#1e1e1c]'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-2.5 text-center">
            <div className="rounded-2xl bg-[#f2f2f7] dark:bg-[#2c2c2e] p-3">
              <div className="text-[11px] text-[#787774]">黎曼矩形和 Sₙ</div>
              <div className="text-base sm:text-lg font-bold font-mono text-blue-600 dark:text-blue-400">
                {riemannModel.sum.toFixed(4)}
              </div>
            </div>
            <div className="rounded-2xl bg-[#f2f2f7] dark:bg-[#2c2c2e] p-3">
              <div className="text-[11px] text-[#787774]">精确积分值</div>
              <div className="text-base sm:text-lg font-bold font-mono text-emerald-600 dark:text-emerald-400">
                {riemannModel.cur.exact.toFixed(4)}
              </div>
            </div>
            <div className="rounded-2xl bg-[#f2f2f7] dark:bg-[#2c2c2e] p-3">
              <div className="text-[11px] text-[#787774]">逼近误差</div>
              <div className="text-base sm:text-lg font-bold font-mono text-[#1f1f1d] dark:text-white">
                {riemannModel.error.toFixed(4)}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ================= 3. TAYLOR EXPANSION ================= */}
      {activeExp === 'taylor' && taylorModel && (
        <div className="space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-base sm:text-lg font-bold text-[#1f1f1d] dark:text-white">
                实验 3：泰勒展开多项式逼近
              </h2>
              <p className="text-xs text-[#787774] dark:text-[#9b9a97]">
                拖动展开阶数 n，亲眼见证多项式如何在 x = 0 附近越来越紧地“贴合”原函数！
              </p>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {(
                [
                  ['sin', 'sin x'],
                  ['exp', 'eˣ'],
                  ['cos', 'cos x'],
                  ['ln1x', 'ln(1+x)'],
                ] as const
              ).map(([id, label]) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => setTaylorFn(id)}
                  className={`px-2.5 py-1 rounded-md text-xs font-medium ${
                    taylorFn === id
                      ? 'bg-[#007aff] dark:bg-[#0a84ff] text-white rounded-full'
                      : 'bg-[#f2f2f7] dark:bg-[#2c2c2e] text-[#3a3a3c] dark:text-[#d1d1d6] rounded-full'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          <div className="bg-[#f2f2f7] dark:bg-[#2c2c2e] p-4 rounded-2xl space-y-3">
            <label className="space-y-1.5 block">
              <div className="flex justify-between text-xs font-medium">
                <span>泰勒展开阶数 n</span>
                <span className="font-mono text-rose-600 dark:text-rose-400">
                  n = {taylorN} 阶（在 [-0.8, 0.8] 最大误差：{taylorModel.maxErr.toExponential(2)}）
                </span>
              </div>
              <input
                type="range"
                min={1}
                max={11}
                step={1}
                value={taylorN}
                onChange={(e) => setTaylorN(Number(e.target.value))}
                className="w-full"
              />
            </label>
            <div className="overflow-x-auto py-1 px-2 rounded-lg bg-white dark:bg-[#191919] border border-[#ecebe7] dark:border-[#30302e]">
              <FormulaBlock latex={taylorModel.latex} displayMode />
            </div>
          </div>
        </div>
      )}

      {/* ================= 4. EXTREMA & INFLECTION ================= */}
      {activeExp === 'extrema' && extremaModel && (
        <div className="space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-base sm:text-lg font-bold text-[#1f1f1d] dark:text-white">
                实验 4：极值与拐点（f / f' / f'' 三图同屏联动）
              </h2>
              <p className="text-xs text-[#787774] dark:text-[#9b9a97]">
                左右拖动红色竖直探测线，同步对照原函数、一阶导（单调/极值）与二阶导（凹凸/拐点）！
              </p>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {(
                [
                  ['cubic', 'x³ - 3x'],
                  ['quartic', '¼x⁴ - ½x²'],
                  ['gauss', 'x·e^(-x²/2)'],
                ] as const
              ).map(([id, label]) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => {
                    setExtFn(id);
                    setProbeX(0);
                  }}
                  className={`px-2.5 py-1 rounded-md text-xs font-medium ${
                    extFn === id
                      ? 'bg-[#007aff] dark:bg-[#0a84ff] text-white rounded-full'
                      : 'bg-[#f2f2f7] dark:bg-[#2c2c2e] text-[#3a3a3c] dark:text-[#d1d1d6] rounded-full'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          <div className="bg-[#f2f2f7] dark:bg-[#2c2c2e] p-4 rounded-2xl space-y-3">
            <label className="space-y-1.5 block">
              <div className="flex justify-between text-xs font-medium">
                <span>竖直联动探测点 x</span>
                <span className="font-mono text-rose-600 dark:text-rose-400">x = {probeX.toFixed(2)}</span>
              </div>
              <input
                type="range"
                min={extremaModel.cur.range[0]}
                max={extremaModel.cur.range[1]}
                step={0.05}
                value={probeX}
                onChange={(e) => setProbeX(Number(e.target.value))}
                className="w-full"
              />
            </label>

            <div className="grid grid-cols-3 gap-2 text-xs text-center">
              <div className="rounded-lg bg-white dark:bg-[#1e1e1c] p-2.5 border border-[#ecebe7] dark:border-[#30302e]">
                <div className="text-[#787774]">f(x) 函数值</div>
                <div className="font-mono font-bold text-blue-600 dark:text-blue-400">
                  {extremaModel.p0.toFixed(2)}
                </div>
              </div>
              <div className="rounded-lg bg-white dark:bg-[#1e1e1c] p-2.5 border border-[#ecebe7] dark:border-[#30302e]">
                <div className="text-[#787774]">f'(x) = {extremaModel.p1.toFixed(2)}</div>
                <div className="font-semibold text-emerald-600 dark:text-emerald-400">
                  {Math.abs(extremaModel.p1) < 0.08
                    ? '驻点（极值候选）'
                    : extremaModel.p1 > 0
                      ? '单调递增 ↗'
                      : '单调递减 ↘'}
                </div>
              </div>
              <div className="rounded-lg bg-white dark:bg-[#1e1e1c] p-2.5 border border-[#ecebe7] dark:border-[#30302e]">
                <div className="text-[#787774]">f''(x) = {extremaModel.p2.toFixed(2)}</div>
                <div className="font-semibold text-amber-600 dark:text-amber-400">
                  {Math.abs(extremaModel.p2) < 0.12
                    ? '拐点附近（变凹/凸）'
                    : extremaModel.p2 > 0
                      ? '向下凹 ∪（笑脸）'
                      : '向上凸 ∩（哭脸）'}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ================= 5. ELEMENTARY TRANSFORMS & INVERSE ================= */}
      {activeExp === 'transform' && transformModel && (
        <div className="space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-base sm:text-lg font-bold text-[#1f1f1d] dark:text-white">
                实验 5：常见初等函数变换与反函数对称（Module 0 急救）
              </h2>
              <p className="text-xs text-[#787774] dark:text-[#9b9a97]">
                自由调节 y = A·f(ω(x - φ)) + k 四个参数，直观理解“左加右减、上加下减、反函数关于 y=x 对称”。
              </p>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {(
                [
                  ['sin', 'sin x'],
                  ['quad', 'x²'],
                  ['exp', 'eˣ'],
                  ['ln', 'ln x'],
                  ['arctan', 'arctan x'],
                ] as const
              ).map(([id, label]) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => setBaseFn(id)}
                  className={`px-2.5 py-1 rounded-md text-xs font-medium ${
                    baseFn === id
                      ? 'bg-[#007aff] dark:bg-[#0a84ff] text-white rounded-full'
                      : 'bg-[#f2f2f7] dark:bg-[#2c2c2e] text-[#3a3a3c] dark:text-[#d1d1d6] rounded-full'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 bg-[#f2f2f7] dark:bg-[#2c2c2e] p-4 rounded-2xl">
            <label className="space-y-1 text-xs">
              <div className="flex justify-between">
                <span>纵向伸缩/翻折 A</span>
                <span className="font-mono text-blue-600 dark:text-blue-400">{ampA.toFixed(1)}</span>
              </div>
              <input type="range" min={-2.5} max={2.5} step={0.1} value={ampA} onChange={(e) => setAmpA(Number(e.target.value))} className="w-full" />
            </label>

            <label className="space-y-1 text-xs">
              <div className="flex justify-between">
                <span>横向压缩 ω</span>
                <span className="font-mono text-blue-600 dark:text-blue-400">{freqW.toFixed(2)}</span>
              </div>
              <input type="range" min={0.25} max={3} step={0.05} value={freqW} onChange={(e) => setFreqW(Number(e.target.value))} className="w-full" />
            </label>

            <label className="space-y-1 text-xs">
              <div className="flex justify-between">
                <span>左右平移 φ</span>
                <span className="font-mono text-blue-600 dark:text-blue-400">{shiftPhi.toFixed(1)}</span>
              </div>
              <input type="range" min={-3} max={3} step={0.1} value={shiftPhi} onChange={(e) => setShiftPhi(Number(e.target.value))} className="w-full" />
            </label>

            <label className="space-y-1 text-xs">
              <div className="flex justify-between">
                <span>上下平移 k</span>
                <span className="font-mono text-blue-600 dark:text-blue-400">{shiftK.toFixed(1)}</span>
              </div>
              <input type="range" min={-3} max={3} step={0.1} value={shiftK} onChange={(e) => setShiftK(Number(e.target.value))} className="w-full" />
            </label>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2">
            <label className="inline-flex items-center gap-2 text-xs font-medium cursor-pointer">
              <input
                type="checkbox"
                checked={showInverse}
                onChange={(e) => setShowInverse(e.target.checked)}
                className="rounded"
              />
              叠加母函数反函数图像与对称轴 y = x
            </label>
            <button
              type="button"
              onClick={() => {
                setAmpA(1);
                setFreqW(1);
                setShiftPhi(0);
                setShiftK(0);
              }}
              className="text-xs px-2.5 py-1 rounded-md border border-[#e5e4df] dark:border-[#343432] hover:bg-[#f7f6f3] dark:hover:bg-[#2a2a28]"
            >
              重置参数
            </button>
          </div>
        </div>
      )}

      {/* ================= 6. 3D SURFACE, PARTIAL DERIVATIVES & DOUBLE INTEGRAL ================= */}
      {activeExp === 'surface3d' && surfaceModel && (
        <div className="space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-base sm:text-lg font-bold text-[#1f1f1d] dark:text-white">
                实验 6：3D 多元曲面、偏导切线与二重积分体积（可拖拽旋转）
              </h2>
              <p className="text-xs text-[#787774] dark:text-[#9b9a97]">
                红线固定 y=y₀（斜率即 ∂z/∂x），绿线固定 x=x₀（斜率即 ∂z/∂y）；曲顶柱体体积即二重积分。
              </p>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {(
                [
                  ['saddle', '马鞍面 x²-y²'],
                  ['paraboloid', '抛物面 x²+y²'],
                  ['gaussian', '高斯峰'],
                  ['wave', '波浪面'],
                ] as const
              ).map(([id, label]) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => setSurfFn(id)}
                  className={`px-2.5 py-1 rounded-md text-xs font-medium ${
                    surfFn === id
                      ? 'bg-[#007aff] dark:bg-[#0a84ff] text-white rounded-full'
                      : 'bg-[#f2f2f7] dark:bg-[#2c2c2e] text-[#3a3a3c] dark:text-[#d1d1d6] rounded-full'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 bg-[#f2f2f7] dark:bg-[#2c2c2e] p-4 rounded-2xl">
            <label className="space-y-1.5 text-xs">
              <div className="flex justify-between font-medium">
                <span>切片坐标 x₀</span>
                <span className="font-mono text-emerald-600 dark:text-emerald-400">x₀ = {sliceX.toFixed(1)}</span>
              </div>
              <input type="range" min={-1.8} max={1.8} step={0.1} value={sliceX} onChange={(e) => setSliceX(Number(e.target.value))} className="w-full" />
            </label>
            <label className="space-y-1.5 text-xs">
              <div className="flex justify-between font-medium">
                <span>切片坐标 y₀</span>
                <span className="font-mono text-rose-600 dark:text-rose-400">y₀ = {sliceY.toFixed(1)}</span>
              </div>
              <input type="range" min={-1.8} max={1.8} step={0.1} value={sliceY} onChange={(e) => setSliceY(Number(e.target.value))} className="w-full" />
            </label>
          </div>

          <div className="grid grid-cols-3 gap-2.5 text-center">
            <div className="rounded-2xl bg-[#f2f2f7] dark:bg-[#2c2c2e] p-3">
              <div className="text-[11px] text-[#787774]">偏导 ∂z/∂x (红线斜率)</div>
              <div className="text-base font-bold font-mono text-rose-600 dark:text-rose-400">
                {surfaceModel.dzdx.toFixed(3)}
              </div>
            </div>
            <div className="rounded-2xl bg-[#f2f2f7] dark:bg-[#2c2c2e] p-3">
              <div className="text-[11px] text-[#787774]">偏导 ∂z/∂y (绿线斜率)</div>
              <div className="text-base font-bold font-mono text-emerald-600 dark:text-emerald-400">
                {surfaceModel.dzdy.toFixed(3)}
              </div>
            </div>
            <div className="rounded-2xl bg-[#f2f2f7] dark:bg-[#2c2c2e] p-3">
              <div className="text-[11px] text-[#787774]">[-2,2]² 上二重积分</div>
              <div className="text-base font-bold font-mono text-blue-600 dark:text-blue-400">
                {surfaceModel.exactVol.toFixed(2)}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Persistent Plot Canvas (reuses 2D Plotly engine across all 5 2D experiments!) */}
      {activePlot && (
        <PlotlyChart
          key={activeExp === 'surface3d' ? 'plot-3d' : 'plot-2d'}
          data={activePlot.data}
          layout={activePlot.layout}
          height={activePlot.height}
        />
      )}

      {/* Contextual Learning Notes */}
      {activeExp === 'derivative' && derivativeModel && (
        <div className="text-xs text-[#5c5a54] dark:text-[#b8b7b2] bg-[#f2f2f7] dark:bg-[#2c2c2e] rounded-2xl p-3.5">
          <MathText
            text={`当前函数 $${derivativeModel.cur.label}$。导数的几何本质就是割线斜率的极限：$f'(x_0) = \\lim_{\\Delta x\\to 0}\\frac{f(x_0+\\Delta x)-f(x_0)}{\\Delta x}$。试着把 $\\Delta x$ 拉到 $\\pm 0.04$ 附近，看误差迅速趋近于 $0$！`}
          />
        </div>
      )}

      {activeExp === 'taylor' && (
        <div className="text-xs text-[#5c5a54] dark:text-[#b8b7b2] bg-[#f2f2f7] dark:bg-[#2c2c2e] rounded-2xl p-3.5">
          <MathText text="注意观察：$\ln(1+x)$ 的泰勒多项式只在 $(-1,1]$ 内贴合原函数，超出 $x>1$ 后会迅速发散——这就是为什么高数泰勒求极限总是在 $x\to 0$ 的局部邻域内进行！" />
        </div>
      )}
      </div>
    </div>
  );
};
