#!/usr/bin/env bash
# Reproduces experiment 005 from a fresh clone of githuman.
#
#   bash experiments/005-loop/reproduce.sh [work-dir]
#
# Run from the liquid-react repository after `npm ci`. Needs network access for the
# clone and npm install. Clones mcollina/githuman at the commit the experiment used
# into <work-dir>/githuman (default: ../loop), adopts media-query 1.0.0 with the
# record from app/, runs 1.0.0 and 1.1.0 on the app's own Vitest, then repeats both
# with the control diff applied and restores the hook.
set -euo pipefail

here=$(cd "$(dirname "$0")" && pwd)
liquid=$(cd "$here/../.." && pwd)
work=$(mkdir -p "${1:-$liquid/../loop}" && cd "${1:-$liquid/../loop}" && pwd)
app=$work/githuman

if [ ! -d "$app" ]; then
  git clone -q https://github.com/mcollina/githuman "$app"
  git -C "$app" checkout -q f88b67a224ebdd4f3c942dea1dff7f83c38befcc
  (cd "$app" && npm ci --no-audit --no-fund --ignore-scripts)
fi

mkdir -p "$app/liquid/media-query"
cp "$here/app/liquid.1.0.0.json" "$app/liquid/media-query/liquid.json"
verify() { node "$liquid/scripts/verify.mjs" "$app/liquid/media-query" "$@" 2>&1 | grep -E '^(PASS|FAIL):|expected:|observed:' || true; }

echo "== githuman's own tests"
(cd "$app" && npx vitest run 2>&1 | grep -E 'Tests ')
echo "== adopt: pinned 1.0.0"
verify
echo "== new release 1.1.0 against unchanged source"
verify --revision 5ad873c2bff2830c5def280f07b0fa5f64a9e29e

echo "== control: remove the effect's re-read (the Slip and iTwin pattern)"
git -C "$app" apply "$here/control/useMediaQuery.control.diff"
trap 'git -C "$app" checkout -q src/web/hooks/useMediaQuery.ts' EXIT
(cd "$app" && npx vitest run tests/web/hooks/useMediaQuery.test.tsx 2>&1 | grep -E 'Tests ')
verify
verify --revision 5ad873c2bff2830c5def280f07b0fa5f64a9e29e
