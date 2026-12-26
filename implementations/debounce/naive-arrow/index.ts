// Broken on purpose: the snippet most often pasted into codebases. The returned arrow
// function drops the caller's `this`. Expected to fail DE-3 only.
export function debounce(fn: (...args: any[]) => void, wait: number) {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const debounced = (...args: unknown[]) => {
    clearTimeout(timer);
    timer = setTimeout(() => fn(...args), wait);
  };
  debounced.cancel = () => clearTimeout(timer);
  return debounced;
}
