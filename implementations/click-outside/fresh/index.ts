// Written from contracts/click-outside/SPEC.md alone. Listens to pointerdown, which a
// browser sends once for a mouse press and once for a tap, and reads the ref and the
// handler at press time.
import { useEffect, useLayoutEffect, useRef, type RefObject } from "react";

export function useOnClickOutside(ref: RefObject<Element | null>, handler: () => void): void {
  const latest = useRef(handler);
  useLayoutEffect(() => {
    latest.current = handler;
  });

  useEffect(() => {
    const listener = (event: Event) => {
      const element = ref.current;
      if (!element || !(event.target instanceof Node) || element.contains(event.target)) return;
      latest.current();
    };
    document.addEventListener("pointerdown", listener, true);
    return () => document.removeEventListener("pointerdown", listener, true);
  }, [ref]);
}
