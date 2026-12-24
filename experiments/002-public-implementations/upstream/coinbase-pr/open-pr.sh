set -e
gh repo fork coinbase/cds --clone --default-branch-only -- --depth 50
cd cds
git switch -c fix/merge-refs-react-19-cleanups
git apply <<'PATCH'
diff --git a/.nx/version-plans/merge-refs-react-19-cleanups.md b/.nx/version-plans/merge-refs-react-19-cleanups.md
new file mode 100644
index 00000000..da797d07
--- /dev/null
+++ b/.nx/version-plans/merge-refs-react-19-cleanups.md
@@ -0,0 +1,5 @@
+---
+common: patch
+---
+
+Fix: `mergeRefs` and `useMergeRefs` now forward cleanup functions returned by React 19 callback refs, so a consumer's ref cleanup runs on unmount instead of the ref receiving `null`.
diff --git a/packages/common/src/utils/__tests__/mergeRefs.test.tsx b/packages/common/src/utils/__tests__/mergeRefs.test.tsx
index efdd60a7..7da894e0 100644
--- a/packages/common/src/utils/__tests__/mergeRefs.test.tsx
+++ b/packages/common/src/utils/__tests__/mergeRefs.test.tsx
@@ -1,5 +1,5 @@
 import React, { createRef, useRef } from 'react';
-import { renderHook } from '@testing-library/react';
+import { render, renderHook } from '@testing-library/react';
 
 import { mergeReactElementRef, mergeRefs, useMergeRefs } from '../mergeRefs';
 
@@ -50,6 +50,32 @@ describe('mergeRefs module', () => {
       merged(true);
       expect(obj.current).toBe(true);
     });
+
+    it('runs a returned ref cleanup on unmount and still releases the other refs', () => {
+      const log: string[] = [];
+      const obj: React.MutableRefObject<HTMLDivElement | null> = { current: null };
+      const withCleanup: React.RefCallback<HTMLDivElement> = (node) => {
+        log.push(node ? 'withCleanup(node)' : 'withCleanup(null)');
+        return () => {
+          log.push('withCleanup cleanup');
+        };
+      };
+      const withoutCleanup: React.RefCallback<HTMLDivElement> = (node) => {
+        log.push(node ? 'withoutCleanup(node)' : 'withoutCleanup(null)');
+      };
+
+      const { unmount } = render(<div ref={mergeRefs(obj, withCleanup, withoutCleanup)} />);
+      expect(obj.current).toBeInstanceOf(HTMLDivElement);
+      unmount();
+
+      expect(log).toEqual([
+        'withCleanup(node)',
+        'withoutCleanup(node)',
+        'withCleanup cleanup',
+        'withoutCleanup(null)',
+      ]);
+      expect(obj.current).toBeNull();
+    });
   });
 
   describe('useMergeRefs', () => {
diff --git a/packages/common/src/utils/mergeRefs.ts b/packages/common/src/utils/mergeRefs.ts
index 293fc6ff..5ef3c0a6 100644
--- a/packages/common/src/utils/mergeRefs.ts
+++ b/packages/common/src/utils/mergeRefs.ts
@@ -27,16 +27,32 @@ function getReactElementRef<T = unknown>(element: React.ReactElement): React.Ref
  * - Supports callback refs and object refs.
  * - Ignores `null`/`undefined` refs.
  * - Intentionally does not support legacy string refs.
+ * - Forwards React 19 ref cleanups: if any callback ref returns a cleanup function, the merged
+ *   ref returns one too, which runs that cleanup and releases every other ref. React then skips
+ *   the `null` call, so without this a returned cleanup would never run. When no ref returns a
+ *   cleanup, the merged ref returns nothing, which keeps React 18 from warning.
  */
 export const mergeRefs = <T = unknown>(...refs: OptionalRef<T>[]): React.RefCallback<T> => {
   return (value) => {
-    refs.forEach((ref) => {
+    let hasCleanup = false;
+    const cleanups = refs.map((ref) => {
       if (typeof ref === 'function') {
-        ref(value);
-      } else if (ref != null) {
-        (ref as { current: T | null }).current = value;
+        const cleanup = ref(value);
+        if (typeof cleanup === 'function') hasCleanup = true;
+        return cleanup;
       }
+      if (ref != null) (ref as { current: T | null }).current = value;
+      return undefined;
     });
+    if (!hasCleanup) return undefined;
+    return () => {
+      cleanups.forEach((cleanup, index) => {
+        const ref = refs[index];
+        if (typeof cleanup === 'function') cleanup();
+        else if (typeof ref === 'function') ref(null);
+        else if (ref != null) (ref as { current: T | null }).current = null;
+      });
+    };
   };
 };
 
@@ -74,9 +90,7 @@ export const useMergeRefs = <T = unknown>(...refs: OptionalRef<T>[]): React.RefC
    * loop ending in `Maximum update depth exceeded`.
    */
   return useCallback(
-    (value) => {
-      mergeRefs(...refs)(value);
-    },
+    (value) => mergeRefs(...refs)(value),
     // The deps are the individual refs, not the rest-parameter array.
     // eslint-disable-next-line react-hooks/exhaustive-deps
     refs,
PATCH
git add -A
git commit -S -m "fix(common): forward React 19 ref cleanups in mergeRefs"
git push -u origin HEAD
gh pr create --repo coinbase/cds --base master --title "fix(common): forward React 19 ref cleanups in mergeRefs" --body-file - <<'BODY'
## What changed? Why?

- `mergeRefs` (and `useMergeRefs`, which wraps it) now forward cleanup functions returned by React 19 callback refs. If any callback ref returns a cleanup, the merged ref returns one that runs it and releases the other refs. If none does, it returns nothing, as before, so React 18 still sees no return value.
- `useMergeRefs` now returns the merged callback's result instead of discarding it.
- Added a unit test that renders a real element with an object ref, a callback ref that returns a cleanup and one that doesn't, and checks all three after unmount.
- Added a patch version plan for `common`.

### Root cause (required for bugfixes)

In React 19 a callback ref may return a cleanup function, which React calls on detach instead of calling the ref with `null`. `mergeRefs` called each callback ref but dropped what it returned, and returned nothing itself. React therefore called the merged ref with `null`, so a consumer's callback got `null` and its cleanup never ran. Anything it set up (an observer, a listener) was never torn down.

This reaches consumers through every component that merges a forwarded ref, including `Link`, `TextInput`, `Select`, `Popover` and `Tabs`. With `@coinbase/cds-web` 9.34.0 and React 19.1.2, a cleanup-returning ref on `<Link>` logs `["attach", "null"]`; on a plain `<a>` it logs `["attach", "cleanup"]`. #650 made `useMergeRefs` stable across renders but did not change this.

## UI changes

None.

## Testing

### How has it been tested?

- [x] Unit tests
- [ ] Interaction tests
- [ ] Pseudo State tests
- [ ] Manual - Web
- [ ] Manual - Android (Emulator / Device)
- [ ] Manual - iOS (Emulator / Device)

### Testing instructions

`yarn nx run common:test --testNamePattern=mergeRefs`. The new test fails on `master` and passes with this change; the existing mergeRefs tests are unchanged and pass. I also patched the built `mergeRefs.js` into an installed `@coinbase/cds-web` 9.34.0 and confirmed `Link` and `TextInput` now run a consumer ref's cleanup on unmount.
BODY
