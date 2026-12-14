"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { errorMessage } from "@/utils/errors";

export interface AsyncState<T> {
  data: T | undefined;
  /** Client time (ms) when `data` arrived; used for live counters. */
  fetchedAt: number;
  error: string | null;
  loading: boolean;
  reload: () => Promise<void>;
  setData: (updater: (prev: T | undefined) => T | undefined) => void;
}

/**
 * Loads data when `key` changes; ignores stale responses. `reload` refetches
 * without clearing current data (no flicker).
 */
export function useAsync<T>(fn: () => Promise<T>, key: string): AsyncState<T> {
  const [data, setDataState] = useState<T | undefined>(undefined);
  const [error, setError] = useState<string | null>(null);
  const [fetchedAt, setFetchedAt] = useState(0);
  const [loadedKey, setLoadedKey] = useState<string | null>(null);
  const fnRef = useRef(fn);
  const seq = useRef(0);

  useEffect(() => {
    fnRef.current = fn;
  });

  const run = useCallback(async (k: string) => {
    const id = ++seq.current;
    try {
      const result = await fnRef.current();
      if (id !== seq.current) return;
      setDataState(result);
      setFetchedAt(Date.now());
      setError(null);
    } catch (err) {
      if (id !== seq.current) return;
      setError(errorMessage(err));
    } finally {
      if (id === seq.current) setLoadedKey(k);
    }
  }, []);

  useEffect(() => {
    void run(key);
  }, [key, run]);

  const reload = useCallback(() => run(key), [key, run]);
  const setData = useCallback((updater: (prev: T | undefined) => T | undefined) => setDataState(updater), []);

  return { data, fetchedAt, error, loading: loadedKey !== key, reload, setData };
}
