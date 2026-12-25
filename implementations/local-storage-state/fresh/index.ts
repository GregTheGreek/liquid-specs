// Written from contracts/local-storage-state/SPEC.md alone. Keeps the key next to the
// value in state, so a key change is noticed during render and never writes.
import { useCallback, useState } from "react";

function read<T>(key: string, initialValue: T): T {
  const raw = localStorage.getItem(key);
  return raw === null ? initialValue : (JSON.parse(raw) as T);
}

export function useLocalStorage<T>(key: string, initialValue: T): [T, (next: T | ((previous: T) => T)) => void] {
  const [state, setState] = useState(() => ({ key, value: read(key, initialValue) }));
  let current = state;
  if (state.key !== key) {
    current = { key, value: read(key, initialValue) };
    setState(current);
  }
  const set = useCallback(
    (next: T | ((previous: T) => T)) => {
      setState((previous) => {
        const value = typeof next === "function" ? (next as (p: T) => T)(previous.value) : next;
        localStorage.setItem(previous.key, JSON.stringify(value));
        return { key: previous.key, value };
      });
    },
    [],
  );
  return [current.value, set];
}
