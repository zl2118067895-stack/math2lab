import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Eraser,
  Grid,
  Maximize2,
  Minimize2,
  PenLine,
  Trash2,
  Undo2,
  X,
} from 'lucide-react';
import { showIosToast, triggerHaptic } from './IosToast';

interface ScratchpadDrawerProps {
  open: boolean;
  onClose: () => void;
}

type PenColorKey = 'ink' | 'blue' | 'red';

interface StrokePoint {
  x: number;
  y: number;
}

interface Stroke {
  points: StrokePoint[];
  color: PenColorKey;
  width: number;
  isEraser: boolean;
}

const PEN_OPTIONS: { key: PenColorKey; label: string; dotClass: string }[] = [
  { key: 'ink', label: '墨水', dotClass: 'bg-[#1f1f1d] dark:bg-[#f3f2ee]' },
  { key: 'blue', label: '蓝笔', dotClass: 'bg-blue-600' },
  { key: 'red', label: '红笔', dotClass: 'bg-rose-600' },
];

function resolveStrokeColor(key: PenColorKey): string {
  const isDark = document.documentElement.classList.contains('dark');
  if (key === 'blue') return isDark ? '#60a5fa' : '#2563eb';
  if (key === 'red') return isDark ? '#fb7185' : '#e11d48';
  return isDark ? '#f3f2ee' : '#1f1f1d';
}

export const ScratchpadDrawer: React.FC<ScratchpadDrawerProps> = ({ open, onClose }) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const strokesRef = useRef<Stroke[]>([]);
  const activeStrokeRef = useRef<Stroke | null>(null);
  const activePointerIdRef = useRef<number | null>(null);

  const [penColor, setPenColor] = useState<PenColorKey>('ink');
  const [strokeWidth, setStrokeWidth] = useState<number>(2.5);
  const [eraserMode, setEraserMode] = useState<boolean>(false);
  const [showGrid, setShowGrid] = useState<boolean>(true);
  const [expanded, setExpanded] = useState<boolean>(false);
  const [strokeCount, setStrokeCount] = useState<number>(0);

  // Real vertical drag gesture on the iOS top grabber bar (pull down to close, pull up to expand)
  const dragStartYRef = useRef<number | null>(null);
  const [dragOffsetY, setDragOffsetY] = useState<number>(0);
  const [isDraggingSheet, setIsDraggingSheet] = useState<boolean>(false);

  const drawSingleStroke = (ctx: CanvasRenderingContext2D, stroke: Stroke) => {
    if (stroke.points.length === 0) return;
    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    if (stroke.isEraser) {
      ctx.globalCompositeOperation = 'destination-out';
      ctx.strokeStyle = 'rgba(0,0,0,1)';
      ctx.lineWidth = Math.max(18, stroke.width * 6);
    } else {
      ctx.globalCompositeOperation = 'source-over';
      ctx.strokeStyle = resolveStrokeColor(stroke.color);
      ctx.lineWidth = stroke.width;
    }

    const pts = stroke.points;
    ctx.beginPath();
    if (pts.length === 1) {
      ctx.arc(pts[0].x, pts[0].y, ctx.lineWidth / 2, 0, Math.PI * 2);
      ctx.fillStyle = stroke.isEraser ? 'rgba(0,0,0,1)' : resolveStrokeColor(stroke.color);
      ctx.fill();
    } else {
      ctx.moveTo(pts[0].x, pts[0].y);
      for (let i = 1; i < pts.length - 1; i++) {
        const midX = (pts[i].x + pts[i + 1].x) / 2;
        const midY = (pts[i].y + pts[i + 1].y) / 2;
        ctx.quadraticCurveTo(pts[i].x, pts[i].y, midX, midY);
      }
      const last = pts[pts.length - 1];
      ctx.lineTo(last.x, last.y);
      ctx.stroke();
    }
    ctx.restore();
  };

  const redrawAll = useCallback(() => {
    const canvas = canvasRef.current;
    const container = containerRef.current;
    if (!canvas || !container) return;

    const rect = container.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 3);
    const targetW = Math.round(rect.width * dpr);
    const targetH = Math.round(rect.height * dpr);
    if (canvas.width !== targetW || canvas.height !== targetH) {
      canvas.width = targetW;
      canvas.height = targetH;
    }

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, rect.width, rect.height);

    for (const s of strokesRef.current) {
      drawSingleStroke(ctx, s);
    }
    if (activeStrokeRef.current) {
      drawSingleStroke(ctx, activeStrokeRef.current);
    }
  }, []);

  // Re-measure and redraw whenever drawer opens, resizes, or theme flips
  useEffect(() => {
    if (!open) return;
    const raf = requestAnimationFrame(redrawAll);

    const container = containerRef.current;
    let observer: ResizeObserver | null = null;
    if (container && typeof ResizeObserver !== 'undefined') {
      observer = new ResizeObserver(() => redrawAll());
      observer.observe(container);
    }

    const themeObserver = new MutationObserver(() => redrawAll());
    themeObserver.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ['class'],
    });

    return () => {
      cancelAnimationFrame(raf);
      observer?.disconnect();
      themeObserver.disconnect();
    };
  }, [open, expanded, redrawAll]);

  const getLocalPoint = (e: React.PointerEvent<HTMLCanvasElement>): StrokePoint => {
    const rect = e.currentTarget.getBoundingClientRect();
    return {
      x: e.clientX - rect.left,
      y: e.clientY - rect.top,
    };
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (activePointerIdRef.current !== null) return;
    // Ignore right-click mouse button
    if (e.pointerType === 'mouse' && e.button !== 0) return;

    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);
    activePointerIdRef.current = e.pointerId;

    const pt = getLocalPoint(e);
    activeStrokeRef.current = {
      points: [pt],
      color: penColor,
      width: strokeWidth,
      isEraser: eraserMode,
    };
    redrawAll();
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (activePointerIdRef.current !== e.pointerId || !activeStrokeRef.current) return;
    e.preventDefault();
    const pt = getLocalPoint(e);
    const pts = activeStrokeRef.current.points;
    const prev = pts[pts.length - 1];
    // Skip redundant micro-jitter points (< 1.2px)
    if (prev && Math.hypot(pt.x - prev.x, pt.y - prev.y) < 1.2) return;
    pts.push(pt);
    redrawAll();
  };

  const finishStroke = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (activePointerIdRef.current !== e.pointerId) return;
    activePointerIdRef.current = null;
    if (activeStrokeRef.current) {
      strokesRef.current = [...strokesRef.current, activeStrokeRef.current];
      activeStrokeRef.current = null;
      setStrokeCount(strokesRef.current.length);
      redrawAll();
    }
  };

  const handleUndo = () => {
    if (strokesRef.current.length === 0) return;
    triggerHaptic(8);
    strokesRef.current = strokesRef.current.slice(0, -1);
    setStrokeCount(strokesRef.current.length);
    redrawAll();
  };

  const handleClear = () => {
    strokesRef.current = [];
    activeStrokeRef.current = null;
    setStrokeCount(0);
    redrawAll();
    showIosToast('草稿纸已清空', 'info');
  };

  const handleGrabberDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    dragStartYRef.current = e.clientY;
    setIsDraggingSheet(true);
    setDragOffsetY(0);
  };

  const handleGrabberMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (dragStartYRef.current === null) return;
    const dy = e.clientY - dragStartYRef.current;
    // Allow smooth pull-down to dismiss and subtle upward resistance to expand
    setDragOffsetY(Math.max(-64, Math.min(260, dy)));
  };

  const handleGrabberEnd = () => {
    if (dragStartYRef.current === null) return;
    const dy = dragOffsetY;
    dragStartYRef.current = null;
    setIsDraggingSheet(false);
    setDragOffsetY(0);
    if (dy > 64) {
      triggerHaptic(8);
      onClose();
    } else if (dy < -42) {
      triggerHaptic(8);
      setExpanded(true);
    } else if (Math.abs(dy) < 8) {
      triggerHaptic(6);
      setExpanded((v) => !v);
    }
  };

  return (
    <div
      aria-label="随手草稿板"
      aria-hidden={!open}
      className={`fixed inset-x-0 lg:left-60 bottom-0 z-40 ${
        isDraggingSheet ? '' : 'transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]'
      } ${open ? 'pointer-events-auto' : 'translate-y-full pointer-events-none'}`}
      style={open && dragOffsetY !== 0 ? { transform: `translate3d(0, ${dragOffsetY}px, 0)` } : undefined}
    >
      <div className="mx-auto max-w-4xl px-2 sm:px-6">
        <div className="rounded-t-[26px] border border-b-0 border-black/[0.08] dark:border-white/[0.12] ios-sheet-glass shadow-[0_-8px_32px_rgba(0,0,0,0.12)] dark:shadow-[0_-8px_36px_rgba(0,0,0,0.65)] overflow-hidden pb-safe">
          {/* Interactive Native iOS Sheet Grabber (drag down to close, drag up or tap to expand) */}
          <div
            role="button"
            tabIndex={0}
            aria-label="下拉收起、上拉或点击切换草稿纸高度"
            onPointerDown={handleGrabberDown}
            onPointerMove={handleGrabberMove}
            onPointerUp={handleGrabberEnd}
            onPointerCancel={handleGrabberEnd}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                setExpanded((v) => !v);
              }
            }}
            className="pt-2.5 pb-2 flex justify-center cursor-grab active:cursor-grabbing select-none"
            style={{ touchAction: 'none' }}
          >
            <div className="w-10 h-1.5 rounded-full bg-black/18 dark:bg-white/25 transition-colors hover:bg-black/30 dark:hover:bg-white/40" />
          </div>

          {/* Compact iOS Toolbar */}
          <div className="px-3.5 py-2 border-b border-black/[0.06] dark:border-white/[0.08] flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <span className="inline-flex items-center gap-1.5 text-[13px] font-semibold text-[#1c1c1e] dark:text-white">
                <PenLine className="w-3.5 h-3.5 text-[#007aff] dark:text-[#0a84ff]" />
                草稿纸
              </span>

              {/* Pen Colors */}
              <div className="flex items-center gap-1 pl-2 border-l border-black/[0.08] dark:border-white/[0.1]">
                {PEN_OPTIONS.map((p) => {
                  const active = !eraserMode && penColor === p.key;
                  return (
                    <button
                      key={p.key}
                      type="button"
                      onClick={() => {
                        setEraserMode(false);
                        setPenColor(p.key);
                      }}
                      className={`ios-press w-6 h-6 rounded-full flex items-center justify-center transition ${
                        active
                          ? 'ring-2 ring-[#007aff] dark:ring-[#0a84ff] ring-offset-1 dark:ring-offset-[#1c1c1e]'
                          : 'hover:bg-black/[0.05] dark:hover:bg-white/[0.08]'
                      }`}
                      title={p.label}
                      aria-label={p.label}
                    >
                      <span className={`w-3.5 h-3.5 rounded-full ${p.dotClass}`} />
                    </button>
                  );
                })}
              </div>

              {/* Stroke Width Segmented Toggle */}
              <div className="ios-segment">
                {[
                  { w: 2.2, label: '细' },
                  { w: 4.5, label: '粗' },
                ].map((opt) => (
                  <button
                    key={opt.w}
                    type="button"
                    onClick={() => {
                      setEraserMode(false);
                      setStrokeWidth(opt.w);
                    }}
                    className={`ios-segment-item px-2 py-0.5 text-[11px] font-medium ${
                      !eraserMode && strokeWidth === opt.w
                        ? 'ios-segment-active'
                        : 'text-[#8e8e93]'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>

              {/* Eraser */}
              <button
                type="button"
                onClick={() => setEraserMode((v) => !v)}
                className={`ios-press inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-medium transition ${
                  eraserMode
                    ? 'bg-[#007aff] dark:bg-[#0a84ff] text-white'
                    : 'text-[#636366] dark:text-[#aeaeb2] bg-black/[0.05] dark:bg-white/[0.08]'
                }`}
                title="橡皮擦"
                aria-label="橡皮擦"
              >
                <Eraser className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">橡皮</span>
              </button>
            </div>

            {/* Right Controls */}
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => setShowGrid((g) => !g)}
                className={`ios-press p-1.5 rounded-full text-xs transition ${
                  showGrid
                    ? 'bg-[#007aff]/12 text-[#007aff] dark:text-[#0a84ff]'
                    : 'text-[#8e8e93] hover:bg-black/[0.05] dark:hover:bg-white/[0.08]'
                }`}
                title={showGrid ? '隐藏辅助网格' : '显示方格草稿纸'}
                aria-label="切换网格背景"
              >
                <Grid className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={handleUndo}
                disabled={strokeCount === 0}
                className="ios-press p-1.5 rounded-full text-[#636366] dark:text-[#aeaeb2] hover:bg-black/[0.05] dark:hover:bg-white/[0.08] disabled:opacity-30 transition"
                title="撤销上一笔"
                aria-label="撤销上一笔"
              >
                <Undo2 className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={handleClear}
                disabled={strokeCount === 0}
                className="ios-press p-1.5 rounded-full text-[#ff3b30] dark:text-[#ff453a] hover:bg-[#ff3b30]/10 disabled:opacity-30 transition"
                title="清空草稿纸"
                aria-label="清空草稿纸"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => setExpanded((v) => !v)}
                className="ios-press p-1.5 rounded-full text-[#636366] dark:text-[#aeaeb2] hover:bg-black/[0.05] dark:hover:bg-white/[0.08] transition"
                title={expanded ? '恢复半屏（方便对照上方题目）' : '展开大演草区'}
                aria-label="切换草稿板高度"
              >
                {expanded ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
              </button>
              <button
                type="button"
                onClick={onClose}
                className="ios-press ml-1 inline-flex items-center gap-1 px-3 py-1 rounded-full text-xs font-semibold bg-[#007aff] dark:bg-[#0a84ff] text-white"
                title="收起草稿纸（笔迹会保留）"
              >
                <X className="w-3.5 h-3.5" />
                完成
              </button>
            </div>
          </div>

          {/* Drawing Surface */}
          <div
            ref={containerRef}
            className={`relative w-full transition-[height] duration-200 select-none ${
              expanded ? 'h-[62vh] min-h-[340px]' : 'h-[36vh] min-h-[220px] max-h-[320px]'
            } ${showGrid ? 'bg-[length:22px_22px]' : ''}`}
            style={
              showGrid
                ? {
                    backgroundImage:
                      'linear-gradient(to right, rgba(148,163,184,0.16) 1px, transparent 1px), linear-gradient(to bottom, rgba(148,163,184,0.16) 1px, transparent 1px)',
                  }
                : undefined
            }
          >
            {strokeCount === 0 && (
              <div className="pointer-events-none absolute inset-0 flex items-center justify-center px-4 text-center">
                <span className="text-xs text-[#9b9a97] dark:text-[#6f6e6b]">
                  手指或鼠标直接在这里打草稿（收起后笔迹不会丢失，点击左上角可切换颜色与橡皮）
                </span>
              </div>
            )}
            <canvas
              ref={canvasRef}
              onPointerDown={handlePointerDown}
              onPointerMove={handlePointerMove}
              onPointerUp={finishStroke}
              onPointerCancel={finishStroke}
              className="block w-full h-full cursor-crosshair"
              style={{ touchAction: 'none' }}
            />
          </div>
        </div>
      </div>
    </div>
  );
};
