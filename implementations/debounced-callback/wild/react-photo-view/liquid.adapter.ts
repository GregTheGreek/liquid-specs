// Adapter for MinJieLiu/react-photo-view (packages/react-photo-view/src/hooks/useDebounceCallback.ts). It only changes names and argument shape. It passes wait as { wait }.
import local from "./src/useDebounceCallback.ts";

export const useDebouncedCallback = (fn: any, wait: number): any => local(fn, { wait });
