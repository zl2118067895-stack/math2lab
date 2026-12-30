import React, { useEffect, useRef, useState } from 'react';
import Plotly from 'plotly.js-gl3d-dist-min';
import type { Config, Data, Layout } from 'plotly.js';

interface PlotlyChartProps {
  data: Data[];
  layout?: Partial<Layout>;
  height?: number;
  className?: string;
}

export const PlotlyChart: React.FC<PlotlyChartProps> = ({
  data,
  layout,
  height = 380,
  className = '',
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const [isDark, setIsDark] = useState(() =>
    typeof document !== 'undefined' ? document.documentElement.classList.contains('dark') : false
  );

  useEffect(() => {
    const obs = new MutationObserver(() => {
      setIsDark(document.documentElement.classList.contains('dark'));
    });
    obs.observe(document.documentElement, { attributes: true, attributeFilter: ['class'] });
    return () => obs.disconnect();
  }, []);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const textColor = isDark ? '#d4d3ce' : '#37352f';
    const gridColor = isDark ? 'rgba(255,255,255,0.08)' : 'rgba(55,53,47,0.09)';
    const zeroLineColor = isDark ? 'rgba(255,255,255,0.25)' : 'rgba(55,53,47,0.28)';

    const baseAxis = {
      gridcolor: gridColor,
      zerolinecolor: zeroLineColor,
      zerolinewidth: 1.3,
      tickfont: { color: textColor, size: 11 },
      title: { font: { color: textColor, size: 12 } },
    };

    const isCompact = el.clientWidth > 0 && el.clientWidth < 520;
    const is3d = Boolean(layout?.scene);

    const mergedLayout: Partial<Layout> = {
      autosize: true,
      height,
      paper_bgcolor: 'rgba(0,0,0,0)',
      plot_bgcolor: 'rgba(0,0,0,0)',
      font: {
        family: '-apple-system, BlinkMacSystemFont, "PingFang SC", "Microsoft YaHei", sans-serif',
        color: textColor,
        size: isCompact ? 11 : 12,
      },
      margin: is3d
        ? { t: 10, r: 10, b: 64, l: 10 }
        : { t: 18, r: 14, b: 68, l: 42 },
      legend: {
        orientation: 'h',
        y: is3d ? -0.02 : -0.22,
        yanchor: 'top',
        x: 0,
        font: { size: isCompact ? 10 : 11, color: textColor },
        bgcolor: 'rgba(0,0,0,0)',
      },
      ...layout,
      xaxis: { ...baseAxis, ...(layout?.xaxis ?? {}) },
      yaxis: { ...baseAxis, ...(layout?.yaxis ?? {}) },
      ...(layout?.xaxis2 ? { xaxis2: { ...baseAxis, ...layout.xaxis2 } } : {}),
      ...(layout?.yaxis2 ? { yaxis2: { ...baseAxis, ...layout.yaxis2 } } : {}),
      ...(layout?.xaxis3 ? { xaxis3: { ...baseAxis, ...layout.xaxis3 } } : {}),
      ...(layout?.yaxis3 ? { yaxis3: { ...baseAxis, ...layout.yaxis3 } } : {}),
      ...(layout?.scene
        ? {
            scene: {
              ...layout.scene,
              bgcolor: 'rgba(0,0,0,0)',
              xaxis: {
                gridcolor: gridColor,
                zerolinecolor: zeroLineColor,
                tickfont: { color: textColor, size: 10 },
                title: { text: 'x', font: { color: textColor } },
                ...(layout.scene.xaxis ?? {}),
              },
              yaxis: {
                gridcolor: gridColor,
                zerolinecolor: zeroLineColor,
                tickfont: { color: textColor, size: 10 },
                title: { text: 'y', font: { color: textColor } },
                ...(layout.scene.yaxis ?? {}),
              },
              zaxis: {
                gridcolor: gridColor,
                zerolinecolor: zeroLineColor,
                tickfont: { color: textColor, size: 10 },
                title: { text: 'z', font: { color: textColor } },
                ...(layout.scene.zaxis ?? {}),
              },
            },
          }
        : {}),
    };

    const config: Partial<Config> = {
      responsive: true,
      displaylogo: false,
      displayModeBar: isCompact ? false : 'hover',
      modeBarButtonsToRemove: ['lasso2d', 'select2d', 'autoScale2d', 'toImage'],
    };

    const rafId = requestAnimationFrame(() => {
      if (containerRef.current) {
        Plotly.react(containerRef.current, data, mergedLayout, config);
      }
    });
    return () => cancelAnimationFrame(rafId);
  }, [data, layout, height, isDark]);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    let resizeRaf = 0;
    const ro = new ResizeObserver(() => {
      if (resizeRaf) cancelAnimationFrame(resizeRaf);
      resizeRaf = requestAnimationFrame(() => {
        if (el.offsetWidth > 0) {
          Plotly.Plots.resize(el);
        }
      });
    });
    ro.observe(el);
    return () => {
      if (resizeRaf) cancelAnimationFrame(resizeRaf);
      ro.disconnect();
      Plotly.purge(el);
    };
  }, []);

  return (
    <div
      ref={containerRef}
      style={{ height: `${height}px`, minHeight: `${height}px` }}
      className={`w-full overflow-hidden ${className}`}
    />
  );
};
