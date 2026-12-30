import type { ThemeMode } from '../types';

export const LIGHT_THEME_COLOR = '#f2f2f7';
export const DARK_THEME_COLOR = '#141416';

type ThemeListener = (mode: ThemeMode, isDark: boolean) => void;
const listeners = new Set<ThemeListener>();

export function resolveIsDark(mode: ThemeMode): boolean {
  if (mode === 'dark') return true;
  if (mode === 'light') return false;
  return (
    typeof window !== 'undefined' &&
    window.matchMedia('(prefers-color-scheme: dark)').matches
  );
}

/**
 * Updates html.dark, color-scheme, and replaces <meta name="theme-color">
 * so iOS Safari and standalone PWAs immediately repaint the top status bar / chrome.
 */
export function applyThemeToDom(mode: ThemeMode): boolean {
  const isDark = resolveIsDark(mode);
  const root = document.documentElement;
  root.classList.toggle('dark', isDark);
  root.style.colorScheme = isDark ? 'dark' : 'light';

  const color = isDark ? DARK_THEME_COLOR : LIGHT_THEME_COLOR;
  const existing = document.querySelectorAll('meta[name="theme-color"]');
  existing.forEach((node) => node.remove());
  const meta = document.createElement('meta');
  meta.name = 'theme-color';
  meta.id = 'math2lab-theme-color';
  meta.content = color;
  document.head.appendChild(meta);

  listeners.forEach((fn) => fn(mode, isDark));
  return isDark;
}

export function subscribeThemeChange(fn: ThemeListener): () => void {
  listeners.add(fn);
  return () => {
    listeners.delete(fn);
  };
}
