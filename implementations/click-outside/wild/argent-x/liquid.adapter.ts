// Adapter for argentlabs/argent-x (packages/extension/src/ui/services/useOnClickOutside.ts). It only narrows the ref type; the arguments are the same.
import type { RefObject } from "react";
import { useOnClickOutside as local } from "./src/useOnClickOutside.ts";

export const useOnClickOutside = (ref: RefObject<Element | null>, handler: () => void): void =>
  local(ref as RefObject<HTMLElement>, handler);
