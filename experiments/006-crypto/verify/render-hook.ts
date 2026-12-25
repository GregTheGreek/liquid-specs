// The one testing-library call Uniswap's own useInterval tests use, without the dependency.
import { act, createElement } from "react";
import { createRoot } from "react-dom/client";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

export function renderHook(hook: () => void): void {
  function Probe() {
    hook();
    return null;
  }
  act(() => createRoot(document.createElement("div")).render(createElement(Probe)));
}
