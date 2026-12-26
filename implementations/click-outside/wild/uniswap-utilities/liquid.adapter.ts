// Adapter for Uniswap/interface's shared useOnClickOutside (packages/utilities/src/react/hooks.ts). It only changes argument shape: an options object with the defaults (mousedown, bubble phase, no ignored nodes).
import type { RefObject } from "react";
import { useOnClickOutside as local } from "./src/hooks.ts";

export const useOnClickOutside = (ref: RefObject<Element | null>, handler: () => void): void =>
  local({ node: ref as RefObject<HTMLElement | null>, handler });
