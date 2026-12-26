# Instructions for coding agents

This directory holds behaviour contracts (`contracts/`), the shared harness (`harness/`), the verifier (`scripts/verify.mjs`) and demonstration implementations (`implementations/`). CONTRIBUTING.md explains the layout. Checks use `*.check.ts` so an application's ordinary test run never collects them.

## When a developer asks you to adopt a contract

1. Read the contract's SPEC.md in full before touching code.
2. If they have an implementation, keep its public API. Write a tracking record that points at it, run the verifier and show the result before changing anything. If a check fails, show the smallest failing report first.
3. If the local names or argument shapes differ, write an adapter that only translates them. It must not add behaviour, catch errors or skip checks.
4. If they want new code, write it from SPEC.md in their style, then run the verifier.
5. Report what passed, which environment ran (the verifier prints the application's React version, or that the contract requires nothing), and anything the checks do not cover that their code relies on.
6. Install the application's dependencies before verifying. Do not add React, Vitest or a DOM library to the application to make the checks run; the verifier supplies the test tooling and uses the application's React.
7. If the application already uses Vitest, set `runner.vitestConfig` in the record to its config so the checks run on its tooling, aliases and setup. Without Vitest, leave it out.

## When a new release is out

Pull coverage updates (minor) and conflict fixes (patch) for the contract's current major. Ignore a new major: it changes obligations, so do not propose it unless the developer asks for the new behaviour, and then treat it as adopting a new contract.

1. Run the current pin and the local tests first. Record failures that already existed.
2. Show what the release changed: CHANGELOG, SPEC rules and check code (`git diff <old> <new> -- contracts/<id> harness`).
3. Run the new release against the unchanged source with `--latest`, which picks the newest release on the pin's major. Say whether a failure is a missed defect or a missing environment. A failure that needs new behaviour means the release was misclassified; report it as a contract conflict instead of repairing.
4. Propose the smallest repair that keeps the public API, local tests and local customizations such as logging. If they conflict with the new release, say so and keep the old pin.
5. Change the pin in `liquid.json` only after the new checks and the local tests pass and the developer accepts the diff. Commit the repair and the pin together.

## Never

- Edit a contract's checks or the harness to make an implementation pass. If a check looks wrong, report a contract conflict.
- Weaken an adapter, delete local tests or skip checks to get a pass.
- Count a run with a missing environment, a skipped check or no checks as a pass.
- Import the harness or verifier from application code.

## When authoring a contract here

NEW-CONTRACT.md has the full step-by-step guide and CONTRIBUTING.md the convention. Even when asked only to "spec X", these rules always apply:

1. **Prove every check fails for the right reason.** Write a plausible broken version a real developer could write, and confirm its failure report names the rule it actually breaks. Two independently written implementations must pass every check.
2. **Derive expected values from SPEC.md,** never from running an implementation. If the same name means different things in other code, pick one meaning and list the others under "Not this contract".
3. **Sort every failure in public code** into a real defect (reproduced outside the harness, without Strict Mode, with a note on whether any real caller reaches it), a different meaning of the same name, or a contract conflict (the check expects what SPEC.md leaves open, or the two disagree). Fix a conflict in the contract as a patch release.
4. **Never loosen a check, an adapter or a local test to get a pass,** and never edit the harness to make a contract pass. Adapters only translate names and arguments.
5. **Never commit third-party source.** Public copies are pinned in `liquid.json` and downloaded by `scripts/fetch-wild.mjs`.

Before committing a release, run `npm run typecheck` and the verifier with `--worktree` against the passing and the broken implementations.
