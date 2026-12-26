// Independent check of the IS-2.c failure, outside the contract harness: the published
// use-image 1.1.4 package, real timers, no Strict Mode. happy-dom fires load
// synchronously for data URLs; the only stand-in is decode(), which takes longer for the
// first image, as a browser's does for a larger image.
//
//   (cd experiments/async-races/verify && npm ci)
//   npx vitest run --root experiments/async-races/verify --environment happy-dom
import { act, createElement } from "react";
import { createRoot } from "react-dom/client";
import { expect, test } from "vitest";
import useImage from "use-image";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const A = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABAQMAAAAl21bKAAAAA1BMVEX/AAAZ4gk3AAAACklEQVQI12NgAAAAAgAB4iG8MwAAAABJRU5ErkJggg=="; // 1×1
const B = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAIAAAABAQMAAADO7O3JAAAAA1BMVEUAAP+KeNJXAAAACklEQVQI12NgAAAAAgAB4iG8MwAAAABJRU5ErkJggg=="; // 2×1
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

test("an earlier image that finishes decoding last replaces the current one for good", async () => {
  HTMLImageElement.prototype.decode = function (this: HTMLImageElement) {
    return sleep(this.src === A ? 200 : 10);
  };
  const seen: string[] = [];
  function Logo({ url }: { url: string }) {
    const [image, status] = useImage(url);
    seen.push(`${url === A ? "A" : "B"}: ${status} ${image ? `${image.naturalWidth}×${image.naturalHeight}` : "-"}`);
    return null;
  }
  const root = createRoot(document.createElement("div"));
  await act(async () => root.render(createElement(Logo, { url: A })));
  await act(async () => root.render(createElement(Logo, { url: B })));
  await act(async () => sleep(100)); // B has decoded
  const afterB = seen.at(-1);
  await act(async () => sleep(300)); // A has decoded too
  await act(async () => root.unmount());
  console.log(`renders: ${seen.join(", ")}`);
  // Rendering B, the hook first shows B's 2×1 image, then ends on A's 1×1 image, reported as loaded.
  expect(afterB).toBe("B: loaded 2×1");
  expect(seen.at(-1)).toBe("B: loaded 1×1");
});
