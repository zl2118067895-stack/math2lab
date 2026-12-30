import { useCallback } from 'react';
import { useLocation, useNavigate, type NavigateOptions, type To } from 'react-router-dom';

export type IosNavDir = 'tab-right' | 'tab-left' | 'push' | 'pop' | 'none';

const PRIMARY_ORDER: Record<string, number> = {
  '/': 0,
  '/videos': 1,
  '/formulas': 2,
  '/practice': 3,
  '/visual-lab': 4,
};

const SECONDARY_ORDER: Record<string, number> = {
  '/import': 0,
  '/settings': 1,
};

// Remember each primary tab's scroll offset like native iOS UITabBarController
const tabScrollMemory = new Map<string, number>();

// Track whether the next navigation was explicitly deep-linked with query params
let pendingForceTopPath: string | null = null;

export function normalizeRoutePath(to: string): string {
  const withoutHash = to.split('#')[0] ?? '/';
  const withoutQuery = withoutHash.split('?')[0] ?? '/';
  if (withoutQuery === '' || withoutQuery === '/') return '/';
  return withoutQuery.endsWith('/') ? withoutQuery.slice(0, -1) : withoutQuery;
}

export function isPrimaryRoute(pathname: string): boolean {
  return Object.prototype.hasOwnProperty.call(PRIMARY_ORDER, normalizeRoutePath(pathname));
}

export function resolveIosNavDir(fromPath: string, toPath: string): IosNavDir {
  const from = normalizeRoutePath(fromPath);
  const to = normalizeRoutePath(toPath);
  if (from === to) return 'none';

  const fromPrimary = PRIMARY_ORDER[from];
  const toPrimary = PRIMARY_ORDER[to];
  if (typeof fromPrimary === 'number' && typeof toPrimary === 'number') {
    return toPrimary > fromPrimary ? 'tab-right' : 'tab-left';
  }

  const fromSecondary = SECONDARY_ORDER[from];
  const toSecondary = SECONDARY_ORDER[to];
  if (typeof fromPrimary === 'number' && typeof toSecondary === 'number') {
    return 'push';
  }
  if (typeof fromSecondary === 'number' && typeof toPrimary === 'number') {
    return 'pop';
  }
  if (typeof fromSecondary === 'number' && typeof toSecondary === 'number') {
    return toSecondary > fromSecondary ? 'tab-right' : 'tab-left';
  }

  return 'tab-right';
}

export function saveTabScroll(pathname: string, scrollY: number): void {
  const norm = normalizeRoutePath(pathname);
  if (isPrimaryRoute(norm)) {
    tabScrollMemory.set(norm, scrollY);
  }
}

export function resetTabScroll(pathname: string): void {
  tabScrollMemory.set(normalizeRoutePath(pathname), 0);
}

export function consumeTargetScrollY(pathname: string, search: string): number {
  const norm = normalizeRoutePath(pathname);
  if (pendingForceTopPath === norm) {
    pendingForceTopPath = null;
    return 0;
  }
  if (!isPrimaryRoute(norm)) return 0;
  if (search.length > 0) return 0;
  return tabScrollMemory.get(norm) ?? 0;
}

export function applyScrollInstant(top: number): void {
  try {
    window.scrollTo({ top, left: 0, behavior: 'instant' as ScrollBehavior });
  } catch {
    window.scrollTo(0, top);
  }
}

export function useIosNavigate() {
  const navigate = useNavigate();
  const location = useLocation();

  return useCallback(
    (to: To, options?: NavigateOptions) => {
      if (typeof to === 'string') {
        const currentPath = normalizeRoutePath(location.pathname);
        const targetPath = normalizeRoutePath(to);

        // Save current primary tab scroll position before switching away
        if (currentPath !== targetPath && isPrimaryRoute(currentPath)) {
          tabScrollMemory.set(currentPath, window.scrollY);
        }

        if (to.includes('?') || !isPrimaryRoute(targetPath)) {
          pendingForceTopPath = targetPath;
        } else {
          pendingForceTopPath = null;
        }
      }

      navigate(to, options);
    },
    [location.pathname, navigate]
  );
}
