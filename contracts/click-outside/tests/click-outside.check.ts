// Checks for the click-outside contract. Expected values come from SPEC.md.

import { Fragment, useRef, type RefObject } from "react";
import { createElement, defineContract, implementation, type Mounted, type Trace } from "../../../harness/index.ts";

type UseOnClickOutside = (ref: RefObject<Element | null>, handler: () => void) => void;
const useOnClickOutside = implementation<UseOnClickOutside>("useOnClickOutside");
const check = defineContract("click-outside");

/** Numbers the presses, so each call records the press it happened during. */
interface Presses {
  count: number;
}

interface HostProps {
  /** Names the render's handler. */
  label: string;
  /** Whether `#menu` (with `#menu-item` inside) is rendered. */
  menu: boolean;
  /** Whether `<div id="other">` is rendered beside `#menu`. */
  other: boolean;
  /** Which element `ref` is attached to. */
  refOn: "menu" | "other";
  t: Trace;
  presses: Presses;
}

// Passes a new inline handler on every render, as components usually do.
function Host({ label, menu, other, refOn, t, presses }: HostProps) {
  const ref = useRef<HTMLDivElement | null>(null);
  useOnClickOutside(ref, () => {
    t.record("calls", `handler ${label} during press ${presses.count}`);
  });
  return createElement(
    Fragment,
    null,
    menu
      ? createElement("div", { id: "menu", key: "menu", ref: refOn === "menu" ? ref : undefined }, createElement("span", { id: "menu-item" }))
      : null,
    other ? createElement("div", { id: "other", key: "other", ref: refOn === "other" ? ref : undefined }) : null,
  );
}

type Props = Omit<HostProps, "t" | "presses">;
const initial: Props = { label: "A", menu: true, other: false, refOn: "menu" };

const describe = (p: Props) =>
  `<Host handler=${p.label}>` +
  (p.menu ? `<div id="menu"${p.refOn === "menu" ? " ref" : ""}><span id="menu-item"/></div>` : "") +
  (p.other ? `<div id="other"${p.refOn === "other" ? " ref" : ""}/>` : "");

interface Scene {
  mount(props: Props): Promise<void>;
  rerender(props: Props): Promise<void>;
  unmount(): Promise<void>;
  press(kind: "mouse" | "tap", id: string): Promise<void>;
}

// What a browser dispatches for one mouse-button press or one tap (SPEC.md, "Public operation").
function pressEvents(kind: "mouse" | "tap"): Event[] {
  const init = { bubbles: true, cancelable: true, composed: true };
  const pointer = (type: string) =>
    new PointerEvent(type, { ...init, pointerType: kind === "mouse" ? "mouse" : "touch", isPrimary: true, button: 0, buttons: type === "pointerdown" ? 1 : 0 });
  const mouse = (type: string) => new MouseEvent(type, { ...init, button: 0, buttons: type === "mousedown" ? 1 : 0 });
  const touch = (type: string) => new TouchEvent(type, init);
  if (kind === "mouse") {
    return [pointer("pointerdown"), mouse("mousedown"), pointer("pointerup"), mouse("mouseup"), mouse("click")];
  }
  return [pointer("pointerdown"), touch("touchstart"), pointer("pointerup"), touch("touchend"), mouse("mousedown"), mouse("mouseup"), mouse("click")];
}

/**
 * Runs a check body with `<span id="page">` outside React standing for the rest of the page.
 * Cleans up the page and any root still mounted, so a failing check leaves nothing behind.
 */
function scenario(body: (t: Trace, scene: Scene) => Promise<void>) {
  return async (t: Trace) => {
    const page = document.createElement("span");
    page.id = "page";
    document.body.append(page);
    const presses: Presses = { count: 0 };
    let mounted: Mounted | undefined;
    const render = (p: Props) => () => createElement(Host, { ...p, t, presses });
    const scene: Scene = {
      async mount(p) {
        mounted = await t.mount(describe(p), render(p));
      },
      async rerender(p) {
        await mounted!.rerender(describe(p), render(p));
      },
      async unmount() {
        const m = mounted;
        mounted = undefined;
        await m!.unmount();
      },
      async press(kind, id) {
        presses.count++;
        await t.act(`press ${presses.count}: a ${kind === "mouse" ? "mouse press" : "tap"} on #${id}`, () => {
          const target = document.getElementById(id);
          if (!target) throw new Error(`#${id} is not in the document`);
          for (const event of pressEvents(kind)) target.dispatchEvent(event);
        });
      },
    };
    try {
      await body(t, scene);
      if (mounted) await scene.unmount();
    } finally {
      if (mounted) await mounted.unmount().catch(() => {});
      page.remove();
    }
  };
}

check(
  "OC-1.a",
  "each mouse press outside calls the handler once",
  scenario(async (t, scene) => {
    await scene.mount(initial);
    await scene.press("mouse", "page");
    await scene.press("mouse", "page");
    t.expectProbe("calls", ["handler A during press 1", "handler A during press 2"]);
  }),
);

check(
  "OC-1.b",
  "a tap outside calls the handler once",
  scenario(async (t, scene) => {
    await scene.mount(initial);
    await scene.press("tap", "page");
    t.expectProbe("calls", ["handler A during press 1"]);
  }),
);

check(
  "OC-2.a",
  "mouse presses on the element and its descendant do not call the handler",
  scenario(async (t, scene) => {
    await scene.mount(initial);
    await scene.press("mouse", "menu");
    await scene.press("mouse", "menu-item");
    t.expectProbe("calls", []);
  }),
);

check(
  "OC-2.b",
  "a tap on a descendant does not call the handler",
  scenario(async (t, scene) => {
    await scene.mount(initial);
    await scene.press("tap", "menu-item");
    t.expectProbe("calls", []);
  }),
);

check(
  "OC-3.a",
  "a press after a new handler commits calls the new handler",
  scenario(async (t, scene) => {
    await scene.mount(initial);
    await scene.rerender({ ...initial, label: "B" });
    await scene.press("mouse", "page");
    t.expectProbe("calls", ["handler B during press 1"]);
  }),
);

check(
  "OC-4.a",
  "presses after unmount do not call the handler",
  scenario(async (t, scene) => {
    await scene.mount(initial);
    await scene.press("mouse", "page");
    await scene.unmount();
    await scene.press("mouse", "page");
    await scene.press("tap", "page");
    t.expectProbe("calls", ["handler A during press 1"]);
  }),
);

check(
  "OC-5.a",
  "a press is judged against the element the ref holds after it moves",
  scenario(async (t, scene) => {
    const both = { ...initial, other: true };
    await scene.mount(both);
    await scene.rerender({ ...both, refOn: "other" });
    await scene.press("mouse", "menu");
    await scene.press("mouse", "other");
    t.expectProbe("calls", ["handler A during press 1"]);
  }),
);

check(
  "OC-5.b",
  "a press is judged against an element attached after mount",
  scenario(async (t, scene) => {
    await scene.mount({ ...initial, menu: false });
    await scene.rerender(initial);
    await scene.press("mouse", "menu-item");
    await scene.press("mouse", "page");
    t.expectProbe("calls", ["handler A during press 2"]);
  }),
);

check(
  "OC-6.a",
  "presses before any element is attached do not call the handler",
  scenario(async (t, scene) => {
    await scene.mount({ ...initial, menu: false });
    await scene.press("mouse", "page");
    await scene.press("tap", "page");
    t.expectProbe("calls", []);
  }),
);

check(
  "OC-6.b",
  "presses after the element is removed do not call the handler",
  scenario(async (t, scene) => {
    await scene.mount(initial);
    await scene.rerender({ ...initial, menu: false });
    await scene.press("mouse", "page");
    await scene.press("tap", "page");
    t.expectProbe("calls", []);
  }),
);
