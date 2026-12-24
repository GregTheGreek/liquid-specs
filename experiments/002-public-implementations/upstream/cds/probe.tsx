import { act, createElement, type ReactElement, type RefCallback } from "react";
import { createRoot } from "react-dom/client";
(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;

/** A React 19 callback ref that returns a cleanup, the pattern a user would pass. */
export function cleanupRef(log: string[]): RefCallback<Element> {
  return (node) => {
    if (node === null) {
      log.push("ref(null)");
      return;
    }
    log.push(`ref(<${node.tagName.toLowerCase()}>)`);
    return () => log.push("cleanup()");
  };
}

/** Mounts `render(ref)` in a react-dom client root, unmounts it, and returns what the ref saw. */
export async function mountAndUnmount(render: (ref: RefCallback<Element>) => ReactElement): Promise<string[]> {
  const log: string[] = [];
  const container = document.createElement("div");
  document.body.append(container);
  const root = createRoot(container);
  await act(async () => root.render(render(cleanupRef(log))));
  await act(async () => root.unmount());
  container.remove();
  return log;
}

export const plainDiv = (ref: RefCallback<Element>) => createElement("div", { ref });
