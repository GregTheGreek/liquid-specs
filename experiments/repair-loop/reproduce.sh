#!/usr/bin/env bash
# Reproduces the repair-loop experiment from fresh clones of Slip and zenstory.
#
#   bash experiments/repair-loop/reproduce.sh [work-dir]
#
# Run from the liquid-specs repository after `npm ci`, on Node 22 (Slip's engines
# field; on Node 25 and later, Node's own localStorage breaks 240 of Slip's tests).
# Needs network access for the clones and npm installs.
#
# For each app it adopts media-query 1.0.0, runs the newest 1.x release with --latest
# against the unchanged hook, applies the repair from apps.json, reruns the release,
# the app's own tests, lint and typecheck, then takes the pin. Each variant in
# apps.json (other repairs tried on zenstory) runs the release, own tests and lint. Neither app's code is committed here: apps.json holds the repairs as
# text replacements, applied at run time. Every app file is restored on exit; the
# verifier outputs are written to <work-dir>/runs.
set -euo pipefail

here=$(cd "$(dirname "$0")" && pwd)
liquid=$(cd "$here/../.." && pwd)
work=$(mkdir -p "${1:-$liquid/../repair-loop}" && cd "${1:-$liquid/../repair-loop}" && pwd)
runs=$work/runs
mkdir -p "$runs"

[ "$(node -p 'process.versions.node.split(".")[0]')" = 22 ] || { echo "Use Node 22 (found $(node -v))." >&2; exit 1; }

field() { node -e 'const a=require(process.argv[1])[process.argv[2]];const v=process.argv[3].split(".").reduce((o,k)=>o?.[k],a);console.log(Array.isArray(v)?v.join(" "):v)' "$here/apps.json" "$1" "$2"; }

# Applies apps.json's <name>.<key> replacements to the hook, failing if any text is missing.
patch() {
  node -e '
    const fs = require("fs");
    const [apps, name, key, file] = process.argv.slice(1);
    const patches = key.split(".").reduce((o, k) => o[k], require(apps)[name]);
    let source = fs.readFileSync(file, "utf8");
    for (const p of patches) {
      if (!source.includes(p.from)) throw new Error(`${name}: patch text not found: ${p.from}`);
      source = source.replace(p.from, p.to);
    }
    fs.writeFileSync(file, source);
  ' "$here/apps.json" "$1" "$2" "$3"
}

summary() { grep -E '^(PASS|FAIL):|^ FAIL |expected:|observed:|Tests  |error  |✖|clean$' || true; }

for name in slip zenstory; do
  repo=$work/$name
  app=$repo/$(field $name app)
  hook=$(field $name hook)
  if [ ! -d "$repo/.git" ]; then
    git init -q "$repo"
    git -C "$repo" fetch -q --depth 1 "$(field $name repository)" "$(field $name commit)"
    git -C "$repo" checkout -q FETCH_HEAD
    (cd "$app" && npm ci --no-audit --no-fund --ignore-scripts >/dev/null)
  fi
  record=$app/liquid/media-query
  trap 'git -C "$repo" checkout -q -- . && rm -rf "$record"' EXIT
  mkdir -p "$record"
  # A FAIL is an expected result here, so neither stops the script.
  verify() { node "$liquid/scripts/verify.mjs" "$record" "$@" 2>&1 || true; }
  own() { (cd "$app" && $(field $name ownTests) 2>&1) || true; }
  lint() { (cd "$app" && $(field $name lint) 2>&1 && echo "lint: clean") || true; }

  echo "==== $name $(field $name commit | cut -c1-12)"
  echo "== own tests"; own | summary
  echo "== adopt 1.0.0"
  cp "$here/records/$name.1.0.0.json" "$record/liquid.json"
  verify | tee "$runs/$name-1.0.0.txt" | summary
  echo "== --latest against the unchanged hook"
  verify --latest | tee "$runs/$name-latest-unchanged.txt" | summary

  count=$(node -p "require('$here/apps.json').$name.variants.length")
  for ((i = 0; i < count; i++)); do
    echo "== variant $(field $name variants.$i.name): $(field $name variants.$i.why)"
    patch $name variants.$i.patches "$app/$hook"
    verify --latest | tee "$runs/$name-$(field $name variants.$i.name).txt" | summary
    own | summary; lint | summary
    git -C "$repo" checkout -q -- "$(field $name app)/$hook"
  done

  echo "== repair"
  patch $name repair "$app/$hook"
  git -C "$repo" diff | tee "$runs/$name-repair.diff"
  verify --latest | tee "$runs/$name-latest-repaired.txt" | summary
  echo "-- own tests"; own | summary
  echo "-- lint"; lint | summary
  echo "-- typecheck"; (cd "$app" && $(field $name typecheck) && echo "typecheck: clean")
  echo "== take the pin"
  cp "$here/records/$name.1.1.0.json" "$record/liquid.json"
  verify | summary

  git -C "$repo" checkout -q -- . && rm -rf "$record"
  trap - EXIT
done
