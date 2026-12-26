# Write a new contract

Copy the prompt below into your coding agent. Replace the two placeholders, nothing else. It works from a clone of this repository and needs Node 22 or newer and network access.

```text copy Copy Prompt
Clone https://github.com/GregTheGreek/liquid-specs and write a new Liquid Specs contract for: <UTILITY, e.g. "useOnClickOutside: call a handler when a pointer press lands outside an element">.
Public copies to test against, if I know any: <REPO/PATH LINKS, or "find some">.

Work in the clone. Read README.md, CONTRIBUTING.md and AGENTS.md first, then one existing contract end to end (contracts/interval is a good model: SPEC.md, CHANGELOG.md, tests/interval.check.ts, and implementations/interval/). Copy its shapes, not its rules. Then:

1. Pick a contract id (kebab-case) and a two-letter rule prefix not used by another contract (grep contracts/*/SPEC.md for "| XX-1 |").
2. Decide what callers rely on. Read how real callers use the utility, not just its source. If the same name means different things in different code (for example "previous render" vs "previous distinct value"), pick one meaning, and name the others under a "Not this contract" heading.
3. Write contracts/<id>/SPEC.md: "Release: 1.0.0" line, purpose, the public operation as one TypeScript signature, rules in a table with IDs (XX-1, XX-2, ...), each one something a caller can observe; a "Left open on purpose" paragraph for everything you do not guarantee; supported environments; and a table listing every check, its rule and its input. Expected values come from these rules, never from running an implementation.
4. Write contracts/<id>/tests/<id>.check.ts with the shared harness (harness/index.ts): implementation<T>("exportName"), defineContract("<id>"), check("XX-1.a", title, async (t) => ...). Use t.mount / t.hydrate, t.act for anything that happens to a mounted tree, t.record / t.expect / t.expectProbe for observations. Use fake timers or a fake browser API inside the check file when the utility needs one. The DOM is happy-dom by default, which has no layout (getBoundingClientRect is 0×0); list anything that needs layout as not checked. Every rule needs at least one check. Never edit harness/ to make your contract pass; if the harness truly lacks something, say so.
5. Write contracts/<id>/CHANGELOG.md with a 1.0.0 "First release" section listing obligations, checks and environments.
6. Under implementations/<id>/, add, each with index.ts and a liquid.json tracking record (copy the shape from implementations/interval/fresh/liquid.json, including "repository": "local, no remote"; use "revision": "REV" for now):
   - fresh/: an implementation written from your SPEC.md alone.
   - a second, independent passing implementation: an npm package that does this job (add it as an exact devDependency) or a different design.
   - naive-<what-is-wrong>/: a plausible broken version that a real developer could write.
7. Run each with `node scripts/verify.mjs implementations/<id>/<dir> --worktree`. Both passing ones must pass every check. The broken one must fail, and the failure report must name the rule it actually breaks; if it fails for some other reason, fix the check. Run `npm run typecheck` (it skips wild/ and experiments/, so check adapters and reproductions by running them).
8. Commit the contract alone (contracts/<id> plus a README table update), then replace "REV" in every record with that commit's full SHA and commit the implementations. Records pin a revision, so runs without --worktree use exactly the released contract.
9. Find 3 to 10 real public copies (GitHub code search works well) and add each under implementations/<id>/wild/<name>/ with a liquid.json that has an "origin" block (repository, path, commit SHA, license, stars, patches) and a liquid.adapter.ts, even if it only re-exports, that only translates names and arguments (casting types is fine), as the existing wild/ folders do. Do not commit third-party source: run `node scripts/fetch-wild.mjs <id>/` to download it into the gitignored src/ folders; implementation.file must keep the upstream file name. Use "patches" only to replace an import the harness cannot resolve, and say why in the replacement text. Then run the verifier on each.
10. For every failure in public code, decide which it is, with evidence:
    - a real defect: reproduce it outside the harness (a small vitest file under experiments/<n>-<id>/verify/, against the downloaded source, no Strict Mode) before calling it a bug, and say whether any real caller can reach it. If the code's behaviour is a defensible reading of the rule, say so: the rule may need sharper wording;
    - a different meaning of the same name: not a bug; note it;
    - a contract conflict: the check expects something SPEC.md leaves open, or the check and the SPEC text disagree. Report it and fix whichever is wrong as a patch release (1.0.1); then update the records to it. Never loosen a check, add an adapter workaround or skip a check just to make code pass.
11. Write experiments/<next number>-<id>/README.md: the result first in one or two sentences, a results table (code, result, verdict), each real defect with its failing trace, contract conflicts you found and how you resolved them, and anything awkward about the convention. Save run outputs under its runs/ folder. Link it from the README table.

Do not open issues or pull requests upstream, and do not push. When you finish, tell me the contract id, which public copies passed or failed, which failures are real defects versus contract conflicts, and what tripped you up.
```

## What a good result looks like

- `contracts/<id>/` holds only SPEC.md, CHANGELOG.md and tests/.
- A plausible broken version fails, and its report names the right rule.
- Two independently written implementations pass.
- Every failure in public code is labelled: real defect (reproduced outside the harness), different meaning, or contract conflict (fixed in the contract, not in the code).

See [experiments/006-crypto](experiments/006-crypto/README.md) for a finished example.
