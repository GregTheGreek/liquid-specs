// use-resize-observer 9.1.0 from node_modules (Uniswap's web app pins 9.1.0). It only changes the return shape.
import useResizeObserver from "use-resize-observer";

export const useElementSize = () => {
  const { ref, width, height } = useResizeObserver();
  return [ref, { width, height }] as const;
};
