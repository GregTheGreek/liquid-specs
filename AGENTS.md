# Instructions for coding agents

This directory holds behaviour contracts (`contracts/`), the shared harness (`harness/`), the verifier (`scripts/verify.mjs`) and demonstration implementations (`implementations/`). CONTRIBUTING.md explains the layout. It is separate from the app in the rest of this repository, has its own `package.json`, and its checks use `*.check.ts` so the app's test run never collects them.

## When a developer asks you to adopt a contract

1. Read the contract's SPEC.md in full before touching code.
2. If they have an implementation, keep its public API. Write a tracking record that points at it, run the verifier and show the result before changing anything. If a check fails, show the smallest failing report first.
3. If the local names or argument shapes differ, write an adapter that only translates them. It must not add behaviour, catch errors or skip checks.
4. If they want new code, write it from SPEC.md in their style, then run the verifier.
5. Report what passed, which environment ran, and anything the checks do not cover that their code relies on.

## When a new release is out

1. Run the current pin and the local tests first. Record failures that already existed.
2. Show what the release changed: CHANGELOG, SPEC rules and check code (`git diff <old> <new> -- contracts/<id> harness`).
3. Run the new release against the unchanged source with `--revision`. Say whether a failure is a missed defect, a changed requirement or a missing environment.
4. Propose the smallest repair that keeps the public API, local tests and local customizations such as logging. If they conflict with the new release, say so and keep the old pin.
5. Change the pin in `liquid.json` only after the new checks and the local tests pass and the developer accepts the diff. Commit the repair and the pin together.

## Never

- Edit a contract's checks or the harness to make an implementation pass. If a check looks wrong, report a contract conflict.
- Weaken an adapter, delete local tests or skip checks to get a pass.
- Count a run with a missing environment, a skipped check or no checks as a pass.
- Import the harness or verifier from application code.

## When authoring a contract here

Follow CONTRIBUTING.md. Derive expected values from SPEC.md, not from an implementation. Run `npm run typecheck` and the verifier with `--worktree` against at least one passing implementation and one plausible broken one before committing a release.
