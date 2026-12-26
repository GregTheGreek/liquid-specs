// react-async-hook 4.0.0 useAsync, unmodified. Its params are the deps; the adapter renames its status.
import { useAsync } from "react-async-hook";

export const useAsyncResult = (load: () => Promise<unknown>, deps: readonly unknown[]) => {
  const state = useAsync(() => load(), [...deps]);
  if (state.status === "success") return { status: "success" as const, value: state.result };
  if (state.status === "error") return { status: "error" as const, error: state.error };
  return { status: "pending" as const };
};
