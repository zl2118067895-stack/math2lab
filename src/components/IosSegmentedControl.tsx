import React, { useEffect, useState, useTransition } from 'react';
import { triggerHaptic } from './IosToast';

export interface SegmentedOption<T extends string> {
  value: T;
  label: string;
  badge?: number;
  badgeDanger?: boolean;
  icon?: React.ReactNode;
}

interface IosSegmentedControlProps<T extends string> {
  options: SegmentedOption<T>[];
  value: T;
  onChange: (next: T) => void;
  className?: string;
  size?: 'sm' | 'md';
}

export function IosSegmentedControl<T extends string>({
  options,
  value,
  onChange,
  className = '',
  size = 'md',
}: IosSegmentedControlProps<T>) {
  // Optimistic visual state lets the GPU sliding thumb move on Frame 1 (<4ms)
  // while startTransition keeps heavy tab content from blocking the slide!
  const [visualValue, setVisualValue] = useState<T>(value);
  const [, startTransition] = useTransition();

  useEffect(() => {
    setVisualValue(value);
  }, [value]);

  const activeIdx = Math.max(
    0,
    options.findIndex((o) => o.value === visualValue)
  );
  const count = Math.max(1, options.length);

  return (
    <div
      role="tablist"
      className={`relative grid p-[3px] rounded-[12px] bg-black/[0.06] dark:bg-white/[0.12] select-none ${className}`}
      style={{ gridTemplateColumns: `repeat(${count}, minmax(0, 1fr))` }}
    >
      {/* Real GPU-composited Sliding iOS Spring Thumb */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute top-[3px] bottom-[3px] left-[3px] rounded-[9px] bg-white dark:bg-[#3a3a3c] shadow-[0_1px_3px_rgba(0,0,0,0.12),0_1px_1px_rgba(0,0,0,0.04)] dark:shadow-[0_1px_4px_rgba(0,0,0,0.4)] transition-transform duration-250 ease-[cubic-bezier(0.25,1.15,0.4,1)] will-change-transform"
        style={{
          width: `calc((100% - 6px) / ${count})`,
          transform: `translate3d(${activeIdx * 100}%, 0, 0)`,
        }}
      />

      {options.map((opt) => {
        const active = opt.value === visualValue;
        return (
          <button
            key={opt.value}
            role="tab"
            aria-selected={active}
            type="button"
            onClick={() => {
              if (opt.value !== visualValue) {
                triggerHaptic(8);
                setVisualValue(opt.value);
                startTransition(() => {
                  onChange(opt.value);
                });
              }
            }}
            className={`relative z-10 flex items-center justify-center gap-1 rounded-[9px] font-medium whitespace-nowrap transition-colors duration-150 active:scale-[0.96] ${
              size === 'sm' ? 'py-1 px-2 text-[11px]' : 'py-2 px-2 text-[12px] sm:text-[13px]'
            } ${
              active
                ? 'text-[#1c1c1e] dark:text-white'
                : 'text-[#636366] dark:text-[#aeaeb2] hover:text-[#1c1c1e] dark:hover:text-white'
            }`}
          >
            {opt.icon}
            <span className="truncate">{opt.label}</span>
            {typeof opt.badge === 'number' && opt.badge > 0 && (
              <span
                className={`text-[10px] min-w-[16px] px-1 rounded-full font-semibold ${
                  opt.badgeDanger
                    ? 'bg-[#ff3b30] text-white'
                    : 'bg-black/[0.08] dark:bg-white/[0.15] text-[#636366] dark:text-[#d1d1d6]'
                }`}
              >
                {opt.badge}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}
