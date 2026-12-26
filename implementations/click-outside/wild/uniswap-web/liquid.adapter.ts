// Adapter for Uniswap/interface (apps/web/src/hooks/useOnClickOutside.ts). It only changes argument shape: an options object with no ignored nodes.
import type { RefObject } from "react";
import { useOnClickOutside as local } from "./src/useOnClickOutside.ts";

export const useOnClickOutside = (ref: RefObject<Element | null>, handler: () => void): void =>
  local({ node: ref as RefObject<HTMLElement | null>, handler });
