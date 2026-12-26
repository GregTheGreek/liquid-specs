// Written from contracts/is-mounted/SPEC.md alone.
import { useEffect, useState } from "react";

export function useIsMounted(): boolean {
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  return mounted;
}
