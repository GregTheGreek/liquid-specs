// Written from contracts/debounce/SPEC.md: trailing edge only, last call's arguments
// and `this`, cancel() that discards the pending call.
export function debounce<T, A extends unknown[]>(fn: (this: T, ...args: A) => void, wait: number) {
  let timer: ReturnType<typeof setTimeout> | undefined;
  function debounced(this: T, ...args: A): void {
    clearTimeout(timer);
    timer = setTimeout(() => {
      timer = undefined;
      fn.apply(this, args);
    }, wait);
  }
  debounced.cancel = (): void => {
    clearTimeout(timer);
    timer = undefined;
  };
  return debounced;
}
