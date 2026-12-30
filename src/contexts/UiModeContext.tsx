import React, { createContext, useCallback, useContext, useState } from 'react';
import { getSettingSync, setSetting } from '../db/database';
import { showIosToast } from '../components/IosToast';

interface UiModeContextValue {
  /** True = Pure Focus Learning Mode (hides non-essential stats/widgets/management UI) */
  focusMode: boolean;
  setFocusMode: (next: boolean, silent?: boolean) => void;
  toggleFocusMode: () => void;
}

const UiModeContext = createContext<UiModeContextValue | null>(null);

export const UiModeProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  // Default ON so users land directly in a clean, distraction-free study workspace
  const [focusMode, setFocusModeState] = useState<boolean>(() =>
    getSettingSync<boolean>('focusMode', true)
  );

  const setFocusMode = useCallback((next: boolean, silent = false) => {
    setFocusModeState(next);
    void setSetting<boolean>('focusMode', next);
    if (!silent) {
      showIosToast(
        next ? '已开启纯净学习模式' : '已展开全部工具与统计',
        next ? 'success' : 'info'
      );
    }
  }, []);

  const toggleFocusMode = useCallback(() => {
    setFocusModeState((prev) => {
      const next = !prev;
      void setSetting<boolean>('focusMode', next);
      showIosToast(
        next ? '已开启纯净学习模式' : '已展开全部工具与统计',
        next ? 'success' : 'info'
      );
      return next;
    });
  }, []);

  return (
    <UiModeContext.Provider value={{ focusMode, setFocusMode, toggleFocusMode }}>
      {children}
    </UiModeContext.Provider>
  );
};

export function useUiMode(): UiModeContextValue {
  const ctx = useContext(UiModeContext);
  if (!ctx) {
    throw new Error('useUiMode must be used within UiModeProvider');
  }
  return ctx;
}
