// Adapter for sushi-labs/sushiswap (packages/hooks/src/use-on-click-outside.ts). It only narrows the ref type; the arguments are the same.
import type { RefObject } from "react";
import { useOnClickOutside as local } from "./src/use-on-click-outside.ts";

export const useOnClickOutside = (ref: RefObject<Element | null>, handler: () => void): void =>
  local(ref as RefObject<HTMLElement>, handler);
