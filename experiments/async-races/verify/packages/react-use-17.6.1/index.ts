// react-use 17.6.1 useAsync, unmodified. It returns { loading, error, value }; the adapter renames them.
import { useAsync } from "react-use";

export const useAsyncResult = (load: () => Promise<unknown>, deps: readonly unknown[]) => {
  const state = useAsync(load, [...deps]);
  if (state.loading) return { status: "pending" as const };
  return state.error ? { status: "error" as const, error: state.error } : { status: "success" as const, value: state.value };
};
