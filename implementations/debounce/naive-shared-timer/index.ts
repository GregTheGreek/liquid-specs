// Broken on purpose: the timer lives at module level, so every debounced function shares
// it and a call to one replaces a pending call to another. Expected to fail DE-5 only.
let timer: ReturnType<typeof setTimeout> | undefined;
export function debounce(fn: (...args: any[]) => void, wait: number) {
  function debounced(this: unknown, ...args: unknown[]) {
    clearTimeout(timer);
    timer = setTimeout(() => fn.apply(this, args), wait);
  }
  debounced.cancel = () => clearTimeout(timer);
  return debounced;
}
