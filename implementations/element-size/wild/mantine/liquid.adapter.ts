// Adapter for @mantine/hooks useElementSize: { ref, width, height } to [ref, size].
import { useElementSize as local } from "./src/use-resize-observer.ts";

export const useElementSize = () => {
  const { ref, width, height } = local();
  return [ref, { width, height }] as const;
};
