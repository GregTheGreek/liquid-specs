# Coinbase CDS CI checks on the patch

Run on a 16 GB orb on 24 December 2026 against coinbase/cds master 02e17bad3ac8e3d2be46a8819a6ca00c9092ff99, Node 22.24.0, yarn 4.9.2, `CI=true`, base 02e17bad. No fix was needed; `fix.patch` is final.

| Check | Result |
| --- | --- |
| Project tags, lockfile, patches, `yarn constraints`, icon map validators | Pass |
| Version plan validator | Pass (fails with "No version plan for common" if the plan is removed) |
| `nx affected --target=test` (8 projects; common 288 tests incl. new test, web 2598, mobile 2078) | Pass |
| `nx affected --target=typecheck` (12 projects) | Pass |
| `nx affected --target=lint --max-warnings=300` | Pass, 0 errors, no warnings in common |
| `nx affected --target=build` (11 projects incl. docs, storybook) | Pass |
| `nx affected --target=lint-styles` | Pass |
| `nx format:check` | Pass |
| Depcheck diff against master | Pass, identical to master |

Not run: Bundle Stats (needs a cached baseline; CI ignores its failure), Percy visual regression for web and mobile (needs secrets; likely triggered because a file in packages/common changed). Android and iOS do not apply.
