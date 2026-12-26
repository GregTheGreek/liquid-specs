// Adapter for MetaMask/metamask-extension (ui/hooks/useClickOutside.ts). It only changes argument shape: an options object, active = true.
import type { RefObject } from "react";
import { useOnClickOutside as local } from "./src/useClickOutside.ts";

export const useOnClickOutside = (ref: RefObject<Element | null>, handler: () => void): void =>
  local({ containerRef: ref as RefObject<HTMLDivElement>, onClickOutside: handler, active: true });
