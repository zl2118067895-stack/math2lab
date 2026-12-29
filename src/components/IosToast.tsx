import React, { useEffect, useState } from 'react';
import {
  Bookmark,
  Check,
  Info,
  Sparkles,
  Timer,
  XCircle,
} from 'lucide-react';

export type IosToastTone = 'success' | 'info' | 'bookmark' | 'error' | 'timer' | 'sparkle';

interface ToastPayload {
  id: number;
  text: string;
  tone: IosToastTone;
}

type Listener = (payload: ToastPayload) => void;
const listeners = new Set<Listener>();
let seq = 0;

export function triggerHaptic(ms = 10): void {
  try {
    if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
      navigator.vibrate(ms);
    }
  } catch {
    // Ignore unsupported devices
  }
}

export function showIosToast(text: string, tone: IosToastTone = 'success'): void {
  triggerHaptic(tone === 'error' ? 18 : 10);
  const payload: ToastPayload = { id: ++seq, text, tone };
  listeners.forEach((fn) => fn(payload));
}

export const IosToastHost: React.FC = () => {
  const [toast, setToast] = useState<ToastPayload | null>(null);
  const [leaving, setLeaving] = useState(false);

  useEffect(() => {
    let hideTimer: ReturnType<typeof setTimeout> | null = null;
    let clearTimer: ReturnType<typeof setTimeout> | null = null;

    const onToast: Listener = (payload) => {
      if (hideTimer) clearTimeout(hideTimer);
      if (clearTimer) clearTimeout(clearTimer);
      setLeaving(false);
      setToast(payload);
      hideTimer = setTimeout(() => {
        setLeaving(true);
        clearTimer = setTimeout(() => {
          setToast(null);
          setLeaving(false);
        }, 200);
      }, 1750);
    };

    listeners.add(onToast);
    return () => {
      listeners.delete(onToast);
      if (hideTimer) clearTimeout(hideTimer);
      if (clearTimer) clearTimeout(clearTimer);
    };
  }, []);

  if (!toast) return null;

  const renderIcon = () => {
    switch (toast.tone) {
      case 'success':
        return (
          <span className="w-5 h-5 rounded-full bg-[#34c759] text-white flex items-center justify-center shrink-0">
            <Check className="w-3 h-3" strokeWidth={3} />
          </span>
        );
      case 'bookmark':
        return (
          <span className="w-5 h-5 rounded-full bg-[#007aff] text-white flex items-center justify-center shrink-0">
            <Bookmark className="w-3 h-3" />
          </span>
        );
      case 'error':
        return (
          <span className="w-5 h-5 rounded-full bg-[#ff3b30] text-white flex items-center justify-center shrink-0">
            <XCircle className="w-3.5 h-3.5" />
          </span>
        );
      case 'timer':
        return (
          <span className="w-5 h-5 rounded-full bg-[#ff9500] text-white flex items-center justify-center shrink-0">
            <Timer className="w-3 h-3" />
          </span>
        );
      case 'sparkle':
        return (
          <span className="w-5 h-5 rounded-full bg-[#5856d6] text-white flex items-center justify-center shrink-0">
            <Sparkles className="w-3 h-3" />
          </span>
        );
      default:
        return (
          <span className="w-5 h-5 rounded-full bg-[#8e8e93] text-white flex items-center justify-center shrink-0">
            <Info className="w-3 h-3" />
          </span>
        );
    }
  };

  return (
    <div
      aria-live="polite"
      className="pointer-events-none fixed top-3 lg:top-4 inset-x-0 z-[60] flex justify-center px-4 pt-safe"
    >
      <div
        key={toast.id}
        className={`ios-toast-in inline-flex items-center gap-2 pl-2 pr-3.5 py-1.5 rounded-full bg-[#1c1c1e]/92 dark:bg-[#2c2c2e]/95 text-white text-[13px] font-medium shadow-[0_8px_28px_rgba(0,0,0,0.22)] backdrop-blur-xl border border-white/10 transition-all duration-200 max-w-[90vw] ${
          leaving ? 'opacity-0 -translate-y-2 scale-95' : 'opacity-100 translate-y-0 scale-100'
        }`}
      >
        {renderIcon()}
        <span className="truncate">{toast.text}</span>
      </div>
    </div>
  );
};
