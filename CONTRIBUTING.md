# Contributing a contract

A contract describes what callers of a small utility, React or plain JavaScript, can observe and ships the checks that prove it. Teams keep their own source and run the checks against it. This guide covers the layout every contract uses, the shared harness, how releases work and how teams record what they track.

## One directory per contract

```
contracts/<contract-id>/
  SPEC.md        what a caller observes, with stable rule IDs
  CHANGELOG.md   what each release changed
  tests/         checks, named <anything>.check.ts
```

Nothing else goes in the directory. Implementations, including examples, live outside it (here under `implementations/<contract-id>/`; public code under `implementations/<contract-id>/wild/`, fetched by `scripts/fetch-wild.mjs`). The verifier runs only the contract named in a tracking record.

**SPEC.md** starts with a `# camelCaseName` title (the operation's name without `use`, such as `# previousRender`) and a `Release: x.y.z` line, which the verifier prints, and may add a `Requires:` line naming the packages the application must supply, such as `Requires: nothing` for plain JavaScript. Without that line the contract requires `react, react-dom`. Then give the purpose, the public operation and its valid inputs, the rules, what you leave open, examples, supported environments and what the checks cover and miss. When the same utility name means something else in other code, add a "Not this contract" section naming those meanings. Write each rule as something a caller can observe. Leave storage, scheduling and internal structure open unless they are the guarantee.

**Rule IDs** are a short contract prefix and a number, such as `MR-3`. Never reuse or renumber an ID. A retired rule keeps its row and says it is retired.

**Check IDs** are the rule ID plus a letter, such as `MR-3.a`. Every rule needs at least one check. The SPEC lists every check, its rule and its input.

**CHANGELOG.md** has one section per release listing changed obligations, new checks, affected environments and migration notes.

## Writing checks with the harness

`harness/index.ts` is shared by every contract. A check file looks like this:

```ts
import { defineContract, implementation, createElement } from "../../../harness/index.ts"

const mergeRefs = implementation<MergeRefs>("mergeRefs")   // the export under test
const check = defineContract("merge-refs")

check("MR-2.a", "an object ref is cleared on detach", async (t) => {
  const object = t.objectRef("object")                      // probes record what happens to them
  const mounted = await t.mount("<div ref=...>", () => createElement(Target, { entries: [object] }))
  await mounted.unmount()
  t.expectProbe("object", ["object.current = <div#target>", ...])
})
```

- `t.mount` renders in a fresh `react-dom/client` root inside `<StrictMode>` and records the step. It throws an environment error, never a pass, when Strict Mode does not double-invoke refs.
- `t.hydrate(description, serverMarkup, render)` does the same with `hydrateRoot`, starting from `serverMarkup`, the HTML a server render would produce. React's recoverable errors, such as hydration mismatches, are recorded under the probe `hydration`, so a check expects `t.expectProbe("hydration", [])`. Failure reports name the roots a check used.
- Probes (`objectRef`, `cleanupCallback`, `legacyCallback`) record every assignment and call. Add a probe to the harness when a second contract needs it; until then keep contract-specific probes in the contract's tests.
- `t.act(description, action)` runs an action on a mounted tree inside React's `act()` and records it as a step: calling a returned function, advancing fake timers, dispatching an event.
- `t.expect(label, expected, observed)` and `t.expectProbe(name, expected)` compare whole sequences. A failure reports the rule, the input sequence, each mismatch and the full observed log.
- Derive expected values from SPEC.md. Do not copy them from an implementation's output.

A contract with no React imports `harness/plain.ts` instead of `harness/index.ts`. It has the same `defineContract`, `check`, `implementation`, `t.act`, `t.expect`, `t.expectProbe` and report, with no React and no roots; `t.act` just runs the action. `contracts/debounce` is the example.

Show that a plausible broken implementation fails for the intended reason, and that two independently written implementations pass.

## Releases

Each release is a commit. Its revision pins the contract and the harness together.

A team adopts a contract for the behaviour it wanted at the time, and that does not change unless the team decides it should. **Pull coverage updates and conflict fixes; ignore majors.** Neither of the first two can ask for new behaviour: a coverage update only checks rules the team already adopted more closely, and a conflict fix only removes false failures. A major changes what correct code does, so it is a new contract in practice, not an update.

| Change | Version | Teams |
| --- | --- | --- |
| New check for an existing rule, or clearer wording | Minor (1.0.0 → 1.1.0), a **coverage update** | Pull it. Run it against unchanged source; a failure is a defect the old checks missed |
| Check fixed to match SPEC text after a contract conflict | Patch | Pull it. Rerun; a failure that disappears was a false failure |
| SPEC text fixed to match what the checks already observe, after a contract conflict | Patch | Pull it. Nothing changes in outcomes |
| Harness fix that changes no outcome | Patch | Pull it when convenient; nothing to do |
| New rule, or a different outcome for a valid input | Major, an **obligation change** | Ignore it. Adopt it only as a deliberate choice, like a new contract |

Because teams stay on their major, a coverage update or conflict fix for a rule that an older major still has ships on that major's line too.

If the SPEC text and the checks disagree, that is a contract conflict. Report it; a maintainer resolves it before anyone changes application code to satisfy the disputed check.

## Tracking record

A team commits `liquid.json` next to its implementation:

```json
{
  "contract": "merge-refs",
  "release": "1.0.0",
  "source": { "repository": "<contract repository URL>", "directory": ".", "revision": "<full commit SHA>" },
  "implementation": { "file": "src/mergeRefs.ts", "export": "mergeRefs", "adapter": null },
  "environment": { "react": "19.3.1", "dom": "happy-dom 21.0.4", "strictMode": true }
}
```

Paths are relative to the record. Public copies under `wild/` also carry an `origin` block (repository, path, commit, license, stars, patches) and always use a `liquid.adapter.ts`, even a plain re-export, so the downloaded file stays unmodified. `scripts/fetch-wild.mjs [filter]` downloads them; the filter matches any part of the folder path (such as `interval/`), and `implementation.file` must keep the upstream file name. `source.repository` is the contract repository's URL; records in this repository say `local, no remote` because they pin commits of the same checkout. Add `"runner": { "vitestConfig": "<path to the app's vitest config>" }` to run the checks with the application's own Vitest and config instead of this repository's (see below). Set `adapter` to a file that exports the contract's operation when the local code uses another name or argument shape. An adapter only translates names and arguments. It cannot add behaviour, catch errors or skip checks.

## Running checks

```sh
npm ci                                                        # in this repository, once
node scripts/verify.mjs <implementation-dir>                  # the pinned release
node scripts/verify.mjs <implementation-dir> --revision <sha> # another release, same source
node scripts/verify.mjs <implementation-dir> --latest         # newest coverage update or fix on the pinned major
node scripts/verify.mjs <implementation-dir> --worktree       # uncommitted contract, for authors
npm run test:local                                            # implementations' own tests
```

The verifier extracts the contract and harness at the revision into `.liquid/` and runs them with Vitest. It works offline and never writes to the implementation. It reports FAIL when any check fails, is skipped or when no checks ran. `--latest` looks through every branch of this repository for the newest release with the same major as the pin and runs it. A release's revision is the first commit whose SPEC.md carries its `Release:` line. On a pass with a newer release, it prints the two record fields to change. It never edits the record.

`<implementation-dir>` can be anywhere, including another application's checkout. **The checks run on that application's React.** The verifier resolves `react` and `react-dom` from the implementation directory, the way Node would for the application's own code, and sends every React import from the harness and the implementation to that one copy. It prints the version it found, and notes when it differs from the record's `environment.react`. The application needs nothing installed beyond its own dependencies: Vitest and happy-dom come from this repository. If React is not installed, or is older than 19, the run fails as an environment error before any check counts. A contract whose SPEC says `Requires: nothing` resolves nothing from the application, and a record with `"environment": { "dom": "none" }` runs its checks in Node with no DOM instead of happy-dom.

**With `runner.vitestConfig`, the checks also run on the application's test tooling.** The verifier starts the application's own Vitest with the application's config: its plugins, `resolve.alias` path aliases such as `@/`, its DOM environment (jsdom or happy-dom) and its setup files. It replaces only the root, the included files and the implementation alias, and sends React and Vitest imports from the harness to the application's copies. Use it when the implementation imports through a path alias or relies on the application's test setup. Failure reports name the DOM that ran. Aliases written as relative paths in the application's config are not rewritten; use absolute ones (`resolve(__dirname, ...)`), as Vite recommends.
