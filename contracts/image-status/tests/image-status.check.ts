// Checks for the imageStatus contract. Expected values come from SPEC.md.

import { useLayoutEffect } from "react";
import { createElement, defineContract, implementation, type Trace } from "../../../harness/index.ts";

type Status = "loading" | "loaded" | "failed";
type UseImageStatus = (src: string) => Status;
const useImageStatus = implementation<UseImageStatus>("useImageStatus");
const check = defineContract("image-status");

const url = (name: string) => `https://img.test/${name}`;
const short = (src: string) => src.replace("https://img.test/", "");

interface ImageState {
  src?: string;
  settled?: "load" | "error";
  decodes: Array<() => void>;
}

/**
 * A fake image loader. Each `src` an image receives is a request; nothing loads until
 * the check fires `load` or `error` for a URL, on every image whose `src` is still that
 * URL. `decode()` resolves once the image has loaded, unless the check holds it.
 */
function fakeImages() {
  const probe = document.createElement("img");
  let proto: object | null = Object.getPrototypeOf(probe);
  while (proto && !Object.getOwnPropertyDescriptor(proto, "src")) proto = Object.getPrototypeOf(proto);
  if (!proto) throw new Error("HTMLImageElement has no src property to replace");
  const owner = proto as HTMLImageElement;
  const names = ["src", "complete", "naturalWidth", "naturalHeight", "decode", "removeAttribute"] as const;
  const originals = new Map(names.map((n) => [n, Object.getOwnPropertyDescriptor(owner, n)]));
  const removeAttribute = Element.prototype.removeAttribute;
  const states = new Map<HTMLImageElement, ImageState>();
  const requests: string[] = [];
  const held = new Set<string>();
  const state = (img: HTMLImageElement) => {
    let s = states.get(img);
    if (!s) states.set(img, (s = { decodes: [] }));
    return s;
  };
  const define = (name: string, descriptor: PropertyDescriptor) =>
    Object.defineProperty(owner, name, { configurable: true, ...descriptor });

  return {
    install() {
      define("src", {
        get(this: HTMLImageElement) {
          return state(this).src ?? "";
        },
        set(this: HTMLImageElement, value: string) {
          const s = state(this);
          s.src = String(value);
          s.settled = undefined;
          requests.push(s.src);
        },
      });
      define("complete", {
        get(this: HTMLImageElement) {
          const s = state(this);
          return !s.src || s.settled !== undefined;
        },
      });
      const natural = {
        get(this: HTMLImageElement) {
          return state(this).settled === "load" ? 64 : 0;
        },
      };
      define("naturalWidth", natural);
      define("naturalHeight", natural);
      define("decode", {
        writable: true,
        value(this: HTMLImageElement) {
          const s = state(this);
          return new Promise<void>((resolve, reject) => {
            const finish = () => (s.settled === "load" ? resolve() : reject(new Error("EncodingError")));
            if (s.settled !== undefined && !(s.src && held.has(s.src))) finish();
            else s.decodes.push(finish);
          });
        },
      });
      define("removeAttribute", {
        writable: true,
        value(this: HTMLImageElement, name: string) {
          if (name.toLowerCase() === "src") state(this).src = undefined;
          return removeAttribute.call(this, name);
        },
      });
      return () => {
        for (const [name, descriptor] of originals) {
          if (descriptor) Object.defineProperty(owner, name, descriptor);
          else delete (owner as unknown as Record<string, unknown>)[name];
        }
      };
    },
    /** Fires `load` or `error` on every image whose src is still `src`. */
    settle(src: string, kind: "load" | "error") {
      for (const [img, s] of states) {
        if (s.src !== src || s.settled !== undefined) continue;
        s.settled = kind;
        img.dispatchEvent(new Event(kind));
        if (!held.has(src)) for (const finish of s.decodes.splice(0)) finish();
      }
    },
    holdDecode(src: string) {
      held.add(src);
    },
    releaseDecode(src: string) {
      held.delete(src);
      for (const [, s] of states) if (s.settled !== undefined) for (const finish of s.decodes.splice(0)) finish();
    },
    requests: (src: string) => requests.filter((r) => r === src).length,
  };
}

type Images = ReturnType<typeof fakeImages>;

// Records the status each commit reports, as "<src>: <status>", skipping repeats.
function Host({ src, note, t }: { src: string; note: string; t: Trace }) {
  const status = useImageStatus(src);
  useLayoutEffect(() => {
    const text = `${short(src)}: ${status}`;
    if (t.of("status").at(-1) !== text) t.record("status", text);
  });
  void note;
  return null;
}

const host = (t: Trace, name: string, note = "") => () => createElement(Host, { src: url(name), note, t });
const describe = (name: string, note = "") => `<Host src="${name}"${note ? ` note="${note}"` : ""}>`;

function withImages(body: (t: Trace, images: Images) => Promise<void>) {
  return async (t: Trace) => {
    const images = fakeImages();
    const restore = images.install();
    try {
      await body(t, images);
    } finally {
      restore();
    }
  };
}

const loads = (t: Trace, images: Images, name: string) =>
  t.act(`${name} loads`, async () => {
    images.settle(url(name), "load");
    await Promise.resolve();
  });

const fails = (t: Trace, images: Images, name: string) =>
  t.act(`${name} fails`, async () => {
    images.settle(url(name), "error");
    await Promise.resolve();
  });

const last = (t: Trace) => t.of("status").slice(-1);
const since = (t: Trace, mark: number) => t.of("status").slice(mark);

check(
  "IS-1.a",
  "loading until the image loads, then loaded",
  withImages(async (t, images) => {
    const mounted = await t.mount(describe("a.png"), host(t, "a.png"));
    t.expect("last committed status before the load", ["a.png: loading"], last(t));
    await loads(t, images, "a.png");
    t.expect("last committed status", ["a.png: loaded"], last(t));
    await mounted.unmount();
  }),
);

check(
  "IS-1.b",
  "loading until the image fails, then failed",
  withImages(async (t, images) => {
    const mounted = await t.mount(describe("a.png"), host(t, "a.png"));
    t.expect("last committed status before the error", ["a.png: loading"], last(t));
    await fails(t, images, "a.png");
    t.expect("last committed status", ["a.png: failed"], last(t));
    await mounted.unmount();
  }),
);

check(
  "IS-2.a",
  "an old image that fails after the new one loaded does not change the status",
  withImages(async (t, images) => {
    const mounted = await t.mount(describe("a.png"), host(t, "a.png"));
    await mounted.rerender(describe("b.png"), host(t, "b.png"));
    await loads(t, images, "b.png");
    const mark = t.of("status").length;
    t.expect("last committed status after b.png loads", ["b.png: loaded"], last(t));
    await fails(t, images, "a.png");
    t.expect("commits after a.png fails", [], since(t, mark));
    await mounted.unmount();
  }),
);

check(
  "IS-2.b",
  "an old image that loads while the new one is pending does not change the status",
  withImages(async (t, images) => {
    const mounted = await t.mount(describe("a.png"), host(t, "a.png"));
    await mounted.rerender(describe("b.png"), host(t, "b.png"));
    await loads(t, images, "a.png");
    t.expect("last committed status after a.png loads", ["b.png: loading"], last(t));
    await fails(t, images, "b.png");
    t.expect("last committed status after b.png fails", ["b.png: failed"], last(t));
    await mounted.unmount();
  }),
);

check(
  "IS-2.c",
  "an old image whose decode finishes after the src changed does not change the status",
  withImages(async (t, images) => {
    images.holdDecode(url("a.png"));
    t.step("a.png's decode() will not finish until released");
    const mounted = await t.mount(describe("a.png"), host(t, "a.png"));
    await loads(t, images, "a.png");
    await mounted.rerender(describe("b.png"), host(t, "b.png"));
    t.expect("last committed status after the src change", ["b.png: loading"], last(t));
    await t.act("a.png's decode() finishes", async () => {
      images.releaseDecode(url("a.png"));
      await Promise.resolve();
    });
    t.expect("last committed status after a.png's decode finishes", ["b.png: loading"], last(t));
    await loads(t, images, "b.png");
    t.expect("last committed status after b.png loads", ["b.png: loaded"], last(t));
    await mounted.unmount();
  }),
);

check(
  "IS-3.a",
  "a new src is loading once its render settles, even after the old one loaded",
  withImages(async (t, images) => {
    const mounted = await t.mount(describe("a.png"), host(t, "a.png"));
    await loads(t, images, "a.png");
    await mounted.rerender(describe("b.png"), host(t, "b.png"));
    t.expect("last committed status after the src change", ["b.png: loading"], last(t));
    await loads(t, images, "b.png");
    t.expect("last committed status after b.png loads", ["b.png: loaded"], last(t));
    await mounted.unmount();
  }),
);

check(
  "IS-3.b",
  "a new src is loading once its render settles, even after the old one failed",
  withImages(async (t, images) => {
    const mounted = await t.mount(describe("a.png"), host(t, "a.png"));
    await fails(t, images, "a.png");
    await mounted.rerender(describe("b.png"), host(t, "b.png"));
    t.expect("last committed status after the src change", ["b.png: loading"], last(t));
    await loads(t, images, "b.png");
    t.expect("last committed status after b.png loads", ["b.png: loaded"], last(t));
    await mounted.unmount();
  }),
);

check(
  "IS-4.a",
  "rerendering with the same src keeps the status and requests nothing",
  withImages(async (t, images) => {
    const mounted = await t.mount(describe("a.png"), host(t, "a.png"));
    await loads(t, images, "a.png");
    const before = images.requests(url("a.png"));
    await mounted.rerender(describe("a.png", "x"), host(t, "a.png", "x"));
    t.expect("last committed status", ["a.png: loaded"], last(t));
    t.expect("new requests for a.png", ["0"], [String(images.requests(url("a.png")) - before)]);
    await mounted.unmount();
  }),
);
