// A plausible broken implementation: subscribes once per ref and keeps the handler from
// the render that subscribed, so a handler committed later is never called.
import { useEffect, type RefObject } from "react";

export function useOnClickOutside(ref: RefObject<Element | null>, handler: () => void): void {
  useEffect(() => {
    const listener = (event: MouseEvent) => {
      if (ref.current && !ref.current.contains(event.target as Node)) handler();
    };
    document.addEventListener("mousedown", listener);
    return () => document.removeEventListener("mousedown", listener);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ref]);
}
