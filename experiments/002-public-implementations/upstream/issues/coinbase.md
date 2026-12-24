## Description

`mergeRefs` in `@coinbase/cds-common/utils/mergeRefs` (also re-exported as `useMergeRefs` from `@coinbase/cds-common/hooks/useMergeRefs`) calls each callback ref but drops what it returns, and the merged ref returns nothing itself. In React 19 a callback ref may return a cleanup function, which React calls on detach instead of calling the ref with `null`. When a consumer passes such a ref to a CDS component that merges refs, React sees no cleanup from the merged ref and calls it with `null`. The consumer's callback then receives `null` and its cleanup never runs, so anything it set up (an observer, a listener) is never torn down.

Components that forward a consumer's ref through it include `Link`, `TextInput`, `Select`, `Popover` and `Tabs` in `@coinbase/cds-web`. I reproduced it with `Link` and `TextInput`.

#650 made `useMergeRefs` stable across renders but did not change how it handles returned cleanups.

## Steps to reproduce

`@coinbase/cds-web` and `@coinbase/cds-common` 9.34.0, React 19.1.2:

```tsx
import { flushSync } from "react-dom";
import { createRoot } from "react-dom/client";
import { Link } from "@coinbase/cds-web/typography/Link";
import { ThemeProvider } from "@coinbase/cds-web/system/ThemeProvider";
import { defaultTheme } from "@coinbase/cds-web/themes/defaultTheme";

const log: string[] = [];
const consumerRef = (node: HTMLAnchorElement | null) => {
  if (node === null) {
    log.push("ref(null)");
    return;
  }
  log.push("ref(<a>)");
  return () => log.push("cleanup()");
};

const root = createRoot(document.createElement("div"));
flushSync(() =>
  root.render(
    <ThemeProvider theme={defaultTheme} activeColorScheme="light">
      <Link href="#" ref={consumerRef}>Docs</Link>
    </ThemeProvider>,
  ),
);
flushSync(() => root.unmount());
console.log(log);
// Link:                 ["ref(<a>)", "ref(null)"]
// <a ref={consumerRef}>: ["ref(<a>)", "cleanup()"]
```

`TextInput` gives `["ref(<input>)", "ref(null)"]` the same way. Reproduced in Vitest with happy-dom; the ref lifecycle comes from React, not the DOM.

## Expected

The same behaviour as passing the ref straight to the element: on unmount the returned cleanup runs once, and the callback is not called with `null`.

## Possible fix

Since the peer range still includes React 18, which logs "Unexpected return value from a callback ref" when a ref callback returns a function, the merged ref should return a cleanup only when at least one entry returned one (as Radix's `composeRefs` does):

```ts
export const mergeRefs = <T = unknown>(...refs: OptionalRef<T>[]): React.RefCallback<T> => {
  return (value) => {
    let hasCleanup = false;
    const cleanups = refs.map((ref) => {
      if (typeof ref === 'function') {
        const cleanup = ref(value);
        if (typeof cleanup === 'function') hasCleanup = true;
        return cleanup;
      }
      if (ref != null) (ref as { current: T | null }).current = value;
    });
    if (hasCleanup) {
      return () => {
        cleanups.forEach((cleanup, i) => {
          const ref = refs[i];
          if (typeof cleanup === 'function') cleanup();
          else if (typeof ref === 'function') ref(null);
          else if (ref != null) (ref as { current: T | null }).current = null;
        });
      };
    }
  };
};
```

`useMergeRefs` would need to return the merged callback's result too (`return mergeRefs(...refs)(value)`).
