// Shared test harness for Liquid Specs contracts that check React code.
//
// A contract's tests call `defineContract(id)` and then `check(checkId, title, body)`.
// The body drives React through `t.mount` and records what the implementation did
// through probes. `t.expect` compares one observable sequence at a time. When any
// comparison fails, the check throws one report naming the rule, the input
// sequence, the expected result and the observed result.

import { test } from "vitest";
import { StrictMode, act, createElement, version, type ReactElement, type RefCallback, type RefObject } from "react";
import { createRoot, hydrateRoot, type Root } from "react-dom/client";
import * as implementationModule from "liquid:implementation";

export { createElement };

/** One thing an implementation did, attributed to the probe it touched. */
export interface TraceEvent {
  subject: string;
  text: string;
}

interface Expectation {
  label: string;
  expected: readonly string[];
  observed: readonly string[];
}

export interface Mounted {
  rerender(description: string, render: () => ReactElement): Promise<void>;
  unmount(): Promise<void>;
}

/** Formats a ref value the way reports show it: `<div#target>`, `null`. */
export function describeValue(value: unknown): string {
  if (value === null) return "null";
  if (value === undefined) return "undefined";
  if (typeof Element !== "undefined" && value instanceof Element) {
    return `<${value.tagName.toLowerCase()}${value.id ? `#${value.id}` : ""}>`;
  }
  return typeof value;
}

export class Trace {
  readonly steps: string[] = [];
  readonly events: TraceEvent[] = [];
  /** The react-dom/client entry points this check used, for the report's environment line. */
  readonly roots = new Set<"createRoot" | "hydrateRoot">();
  private readonly expectations: Expectation[] = [];

  /** Adds a line to the input sequence shown in a failure report. */
  step(description: string): void {
    this.steps.push(description);
  }

  record(subject: string, text: string): void {
    this.events.push({ subject, text });
  }

  /** Every recorded event, as report lines. */
  log(): string[] {
    return this.events.map((event) => event.text);
  }

  /** The events recorded by one probe, in order. */
  of(subject: string): string[] {
    return this.events.filter((event) => event.subject === subject).map((event) => event.text);
  }

  expect(label: string, expected: readonly string[], observed: readonly string[]): void {
    this.expectations.push({ label, expected, observed: [...observed] });
  }

  /** Shorthand for comparing everything one probe saw. */
  expectProbe(subject: string, expected: readonly string[]): void {
    this.expect(subject, expected, this.of(subject));
  }

  failures(): Expectation[] {
    return this.expectations.filter(
      (e) => e.expected.length !== e.observed.length || e.expected.some((line, i) => line !== e.observed[i]),
    );
  }

  /** An object ref whose assignments are recorded as `name.current = <value>`. */
  objectRef(name: string): RefObject<Element | null> {
    let current: Element | null = null;
    const record = (text: string) => this.record(name, text);
    return {
      get current() {
        return current;
      },
      set current(value: Element | null) {
        current = value;
        record(`${name}.current = ${describeValue(value)}`);
      },
    };
  }

  /** A React 19 callback ref that returns a cleanup function for every non-null value. */
  cleanupCallback(name: string): RefCallback<Element> {
    return (value) => {
      this.record(name, `${name}(${describeValue(value)})`);
      if (value === null) return;
      return () => this.record(name, `${name} cleanup()`);
    };
  }

  /** A callback ref written before React 19: it returns nothing and expects `null` on detach. */
  legacyCallback(name: string): RefCallback<Element> {
    return (value) => {
      this.record(name, `${name}(${describeValue(value)})`);
    };
  }

  /**
   * Runs `action` inside React's act() and adds `description` to the input sequence.
   * Use it for anything that happens to a mounted tree: calling a returned function,
   * advancing fake timers, dispatching a browser event.
   */
  async act<R>(description: string, action: () => R | Promise<R>): Promise<R> {
    this.step(description);
    let result!: R;
    await act(async () => {
      result = await action();
    });
    return result;
  }

  /**
   * Renders `render()` inside <StrictMode> in a fresh react-dom client root.
   * Fails as an environment error, never a pass, when React does not double-invoke
   * ref callbacks on mount, because every expected sequence assumes it does.
   */
  async mount(description: string, render: () => ReactElement): Promise<Mounted> {
    this.step(`mount in <StrictMode>: ${description}`);
    return this.#start("createRoot", render, "");
  }

  /**
   * Hydrates `serverMarkup`, the HTML a server render of `render()` would produce,
   * with hydrateRoot inside <StrictMode>. Each recoverable error React reports, such
   * as a hydration mismatch, is recorded under the probe "hydration" as
   * `hydration error: <first line>`, so a check expects `t.expectProbe("hydration", [])`.
   */
  async hydrate(description: string, serverMarkup: string, render: () => ReactElement): Promise<Mounted> {
    this.step(`the server markup is ${serverMarkup}`);
    this.step(`hydrate in <StrictMode>: ${description}`);
    return this.#start("hydrateRoot", render, serverMarkup);
  }

  async #start(kind: "createRoot" | "hydrateRoot", render: () => ReactElement, serverMarkup: string): Promise<Mounted> {
    this.roots.add(kind);
    const container = document.createElement("div");
    document.body.append(container);
    let sentinelCalls = 0;
    const sentinel: RefCallback<HTMLElement> = () => {
      sentinelCalls++;
    };
    const tree = (element: ReactElement) =>
      createElement(StrictMode, null, element, createElement("i", { ref: sentinel, key: "liquid-sentinel" }));
    let root!: Root;
    if (kind === "createRoot") {
      root = createRoot(container);
      await act(async () => root.render(tree(render())));
    } else {
      // The sentinel is part of the tree, so the server markup includes it too.
      container.innerHTML = `${serverMarkup}<i></i>`;
      const onRecoverableError = (error: unknown) =>
        this.record("hydration", `hydration error: ${String((error as Error)?.message ?? error).split("\n")[0]}`);
      await act(async () => {
        root = hydrateRoot(container, tree(render()), { onRecoverableError });
      });
    }
    if (sentinelCalls !== 3) {
      throw new EnvironmentError(
        `Strict Mode did not double-invoke ref callbacks on mount (sentinel saw ${sentinelCalls} calls, expected 3). ` +
          "Run the checks with a development build of React 19.",
      );
    }
    return {
      rerender: async (rerenderDescription, next) => {
        this.step(`rerender: ${rerenderDescription}`);
        await act(async () => root.render(tree(next())));
      },
      unmount: async () => {
        this.step("unmount the root");
        await act(async () => root.unmount());
        container.remove();
      },
    };
  }
}

export class EnvironmentError extends Error {
  name = "EnvironmentError";
}

export class ContractFailure extends Error {
  name = "ContractFailure";
}

/** The environment line printed in every report, naming the root entry points the check used. */
export function environment(roots: ReadonlySet<string> = new Set(["createRoot"])): string {
  const agent = typeof navigator === "undefined" ? "" : navigator.userAgent;
  const dom = /jsdom/i.test(agent) ? "jsdom" : /happydom/i.test(agent) ? "happy-dom" : "unknown";
  return `React ${version}, react-dom/client ${[...roots].join(" and ") || "createRoot"}, <StrictMode>, development build, ${dom} DOM in Node ${process.versions.node}`;
}

function report(contract: string, checkId: string, title: string, trace: Trace, failed: Expectation[], thrown?: unknown): string {
  const rule = checkId.split(".")[0];
  const lines = [
    `Contract ${contract}, rule ${rule}, check ${checkId}: ${title}`,
    `Environment: ${environment(trace.roots)}`,
    "",
    "Input sequence:",
    ...trace.steps.map((step, i) => `  ${i + 1}. ${step}`),
  ];
  if (thrown !== undefined) {
    const describe = (e: unknown) => (e instanceof Error ? `${e.name}: ${e.message}` : String(e));
    const inner = thrown instanceof AggregateError ? thrown.errors.map((e) => `    ${describe(e)}`) : [];
    lines.push("", "The implementation threw:", `  ${describe(thrown)}`, ...inner);
  }
  for (const f of failed) {
    lines.push(
      "",
      `Mismatch in ${f.label}:`,
      `  expected: ${f.expected.length ? f.expected.join(", ") : "(nothing)"}`,
      `  observed: ${f.observed.length ? f.observed.join(", ") : "(nothing)"}`,
    );
  }
  lines.push("", "Full observed log:", ...trace.log().map((line, i) => `  ${i + 1}. ${line}`));
  return lines.join("\n");
}

/**
 * Returns the implementation under test. The verifier points `liquid:implementation`
 * at the local file or adapter named in the tracking record. LIQUID_EXPORT overrides
 * the export name when the local code uses its own name and has no adapter.
 */
export function implementation<T>(contractExportName: string): T {
  const name = process.env.LIQUID_EXPORT || contractExportName;
  const value = (implementationModule as Record<string, unknown>)[name];
  if (value === undefined) {
    throw new EnvironmentError(`The implementation module has no export named "${name}".`);
  }
  return value as T;
}

export function defineContract(contract: string) {
  if (!version.startsWith("19.")) {
    throw new EnvironmentError(`This harness supports React 19 only; found React ${version}.`);
  }
  if (typeof act !== "function") {
    throw new EnvironmentError("React's act() is missing, which means a production build. Run the checks with a development build.");
  }
  return function check(checkId: string, title: string, body: (t: Trace) => Promise<void>): void {
    test(`${checkId} ${title}`, async () => {
      const trace = new Trace();
      try {
        await body(trace);
      } catch (error) {
        if (error instanceof EnvironmentError) throw error;
        throw new ContractFailure(report(contract, checkId, title, trace, trace.failures(), error));
      }
      const failed = trace.failures();
      if (failed.length > 0) throw new ContractFailure(report(contract, checkId, title, trace, failed));
    });
  };
}
