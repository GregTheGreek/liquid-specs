// Adapter for aave/interface (src/hooks/compliance/useLocalStorageState.ts, a copy of use-local-storage-state). It only changes the argument shape and drops the third tuple entry.
import { useLocalStorageState } from "./src/useLocalStorageState.ts";

export const useLocalStorage = <T,>(key: string, initialValue: T) => {
  const [value, setValue] = useLocalStorageState<T>(key, { defaultValue: initialValue });
  return [value, setValue] as const;
};
