#!/usr/bin/env bash
# Runs Uniswap's own useInterval tests against the original and the repaired copy.
# The test file is GPL-3.0 Uniswap code, so it is downloaded at the pinned commit,
# not committed. Run from the liquid-react repository after fetch-wild.
set -euo pipefail
here=$(cd "$(dirname "$0")" && pwd)
url=https://raw.githubusercontent.com/Uniswap/interface/675b2c959406a7b92ba025888fe19bd09c9b7dfe/apps/web/src/lib/hooks/useInterval.test.tsx
src=$(curl -sfL "$url")
for v in uniswap-interface uniswap-interface-repaired; do
  printf '%s\n' "$src" | sed \
    -e "s#import { renderHook } from '@testing-library/react'#import { renderHook } from './render-hook.ts'\nimport { vi, describe, it, expect, afterEach } from 'vitest'#" \
    -e "s#~/lib/hooks/useInterval#../../../implementations/interval/wild/$v/src/useInterval.ts#" > "$here/own-tests.$v.test.ts"
done
trap 'rm -f "$here"/own-tests.*.test.ts' EXIT
npx vitest run --root "$here" --environment happy-dom --reporter=verbose own-tests
