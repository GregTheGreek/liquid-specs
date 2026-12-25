// Adapter for cowprotocol/cowswap (libs/common-hooks/src/useLocalStorageState.ts). It only changes the name; delayMs stays at its default of 0.
import { useLocalStorageState } from "./src/useLocalStorageState.ts";

export const useLocalStorage = <T,>(key: string, initialValue: T) => useLocalStorageState<T>(key, initialValue as any);
