// Shared test harness for Liquid Specs contracts that check plain JavaScript:
// no React, and no DOM unless a check file asks Vitest for one.
//
// It keeps the shape of harness/index.ts, the React harness: `defineContract(id)`
// returns `check(checkId, title, body)`, `t.act` records an input step, probes record
// what the implementation did, and a failing check throws one report naming the rule,
// the input sequence, each mismatch and the full observed log. It imports nothing
// from React, so a contract built on it runs where React is not installed.

import { test } from "vitest";
import * as implementationModule from "liquid:implementation";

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

export class Trace {
  readonly steps: string[] = [];
  readonly events: TraceEvent[] = [];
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

  /** Runs `action` and adds `description` to the input sequence: a call, a timer advance. */
  async act<R>(description: string, action: () => R | Promise<R>): Promise<R> {
    this.step(description);
    return await action();
  }
}

export class EnvironmentError extends Error {
  name = "EnvironmentError";
}

export class ContractFailure extends Error {
  name = "ContractFailure";
}

/** The environment line printed in every report. */
export function environment(): string {
  const agent = typeof navigator === "undefined" ? "" : navigator.userAgent;
  const dom =
    typeof document === "undefined" ? "no DOM" : /jsdom/i.test(agent) ? "jsdom DOM" : /happydom/i.test(agent) ? "happy-dom DOM" : "unknown DOM";
  return `Node ${process.versions.node}, ${dom}, no React`;
}

function report(contract: string, checkId: string, title: string, trace: Trace, failed: Expectation[], thrown?: unknown): string {
  const rule = checkId.split(".")[0];
  const lines = [
    `Contract ${contract}, rule ${rule}, check ${checkId}: ${title}`,
    `Environment: ${environment()}`,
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
