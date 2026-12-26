// Adapter for rainbow-me/rainbowkit (packages/rainbowkit/src/hooks/useIsMounted.ts). It returns a getter; every caller calls it during render, so the adapter does too.
import { useIsMounted as local } from "./src/useIsMounted.ts";

export const useIsMounted = (): boolean => local()();
