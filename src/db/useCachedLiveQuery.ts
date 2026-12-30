import { useEffect } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';

// In-memory snapshot cache keyed by query name so remounted pages render
// their latest real IndexedDB state synchronously on Frame 0 (zero layout jump).
const queryCache = new Map<string, unknown>();

export function useCachedLiveQuery<T>(
  cacheKey: string,
  querier: () => Promise<T> | T,
  deps: unknown[],
  fallback: T
): T {
  const initial = queryCache.has(cacheKey) ? (queryCache.get(cacheKey) as T) : fallback;
  const result = useLiveQuery(querier, deps, initial);

  useEffect(() => {
    if (result !== undefined) {
      queryCache.set(cacheKey, result);
    }
  }, [cacheKey, result]);

  return result;
}
