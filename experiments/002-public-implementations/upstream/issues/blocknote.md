### What’s broken?

`mergeRefs`, exported from `@blocknote/react`, calls each callback ref but drops what it returns, and the merged ref returns nothing itself. In React 19 a callback ref may return a cleanup function, which React calls on detach instead of calling the ref with `null`. When such a ref goes through `mergeRefs`, React sees no cleanup from the merged ref and calls it with `null`. The original callback then receives `null` and its cleanup never runs, so anything it set up (an observer, a listener) is never torn down.

### What did you expect to happen?

The same behaviour as passing the ref straight to the element: on unmount the returned cleanup runs once, and the callback is not called with `null`.

### Steps to reproduce

```tsx
import { useRef } from "react";
import { flushSync } from "react-dom";
import { createRoot } from "react-dom/client";
import { mergeRefs } from "@blocknote/react";

const log: string[] = [];
const userRef = (node: HTMLDivElement | null) => {
  if (node === null) {
    log.push("ref(null)");
    return;
  }
  log.push("ref(<div>)");
  return () => log.push("cleanup()");
};

function Field() {
  const inner = useRef<HTMLDivElement>(null);
  return <div ref={mergeRefs([inner, userRef])} />;
}

const root = createRoot(document.createElement("div"));
flushSync(() => root.render(<Field />));
flushSync(() => root.unmount());
console.log(log);
// mergeRefs:            ["ref(<div>)", "ref(null)"]
// <div ref={userRef} />: ["ref(<div>)", "cleanup()"]
```

### BlockNote version

0.59.0 (`packages/react/src/util/mergeRefs.ts` is unchanged on `main` at c231f3c)

### Environment

React 19.3.1 and react-dom 19.3.1, client root. Reproduced in Vitest with happy-dom; the ref lifecycle comes from React, not the DOM.

### Additional context

React 18 logs "Unexpected return value from a callback ref" when a ref callback returns a function, so the merged ref should return a cleanup only when at least one entry returned one. Radix's `composeRefs` does exactly that:

```ts
export function mergeRefs<T = any>(refs: Array<React.Ref<T> | undefined | null>): React.RefCallback<T> {
  return (value) => {
    let hasCleanup = false;
    const cleanups = refs.map((ref) => {
      if (typeof ref === "function") {
        const cleanup = ref(value);
        if (typeof cleanup === "function") hasCleanup = true;
        return cleanup;
      }
      if (ref != null) (ref as React.MutableRefObject<T | null>).current = value;
    });
    if (hasCleanup) {
      return () => {
        cleanups.forEach((cleanup, i) => {
          const ref = refs[i];
          if (typeof cleanup === "function") cleanup();
          else if (typeof ref === "function") ref(null);
          else if (ref != null) (ref as React.MutableRefObject<T | null>).current = null;
        });
      };
    }
  };
}
```

`useMergeRefs` picks this up unchanged, since it memoizes `mergeRefs(refs)`.
