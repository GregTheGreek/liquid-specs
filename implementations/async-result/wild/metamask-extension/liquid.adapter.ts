// Adapter for MetaMask extension useAsyncResult. Its shape already matches; it only drops the extra fields.
import { useAsyncResult as local } from "./src/useAsync.ts";

export const useAsyncResult = (load: () => Promise<unknown>, deps: readonly unknown[]) => {
  const r = local(load, [...deps]);
  return r.status === "success" ? { status: r.status, value: r.value } : r.status === "error" ? { status: r.status, error: r.error } : { status: "pending" as const };
};
