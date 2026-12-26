# Liquid Specs

Behaviour contracts for small utilities. A contract is a readable SPEC.md with stable rule IDs, deterministic checks and a CHANGELOG. Teams keep their own source and run the checks against it, so a new check found by one team can expose a defect in another team's code without overwriting it.

This is an experiment. Nothing in the idea is React-specific; the contracts so far cover React hooks because that is where it was tried first, so the harness and verifier are React-only for now.

**Want to spec a utility?** Hand your coding agent the prompt in [NEW-CONTRACT.md](NEW-CONTRACT.md).

| Path | Contents |
| --- | --- |
| `contracts/` | Ten contracts: `merge-refs`, `latest-callback`, `debounced-callback`, `media-query`, `interval`, `local-storage-state`, `element-size`, `is-mounted`, `previous-render`, `click-outside` |
| `harness/` | Shared test harness: Strict Mode roots, recording probes, failure reports |
| `scripts/verify.mjs` | Runs a pinned contract against a local implementation, on that application's React |
| `implementations/` | Demonstration implementations, upstream controls and public code (`wild/`, fetched by `scripts/fetch-wild.mjs`), outside every contract |
| `experiments/001-merge-refs/` | [Results of the first experiment](experiments/001-merge-refs/README.md) |
| `experiments/002-public-implementations/` | [The contract run against 16 public implementations](experiments/002-public-implementations/README.md) |
| `examples/app-react-19.1/` | A stand-in application on React 19.1.2 with its own `liquid.json` |
| `experiments/003-app-react/` | [Checks now run on the application's own React](experiments/003-app-react/README.md) |
| `experiments/004-more-utilities/` | [Three more contracts: latest callback, debounced callback, media query](experiments/004-more-utilities/README.md) |
| `experiments/005-loop/` | [The full loop on a real app: githuman adopts media-query, then takes 1.1.0 from a defect found in iTwin and Slip](experiments/005-loop/README.md) |
| `experiments/006-crypto/` | [Crypto frontends: a polling leak in Uniswap's web app and a storage overwrite in Solana wallet-adapter](experiments/006-crypto/README.md) |
| `experiments/007-is-mounted/` | [useIsMounted in RainbowKit, ConnectKit and Uniswap: all pass; same-named hooks answer different questions](experiments/007-is-mounted/README.md) |
| `experiments/008-use-previous/` | [usePrevious in ConnectKit, Uniswap and CoW Swap: two meanings, and a latent render-time write in ConnectKit](experiments/008-use-previous/README.md) |
| `experiments/009-click-outside/` | [useOnClickOutside in seven public copies: Primer calls twice per tap, and three copies call with no element attached](experiments/009-click-outside/README.md) |
| `CONTRIBUTING.md`, `AGENTS.md` | The contract convention and plain instructions for coding agents |

```sh
npm ci
node scripts/verify.mjs implementations/fresh
```

## License

MIT, see [LICENSE](LICENSE). This covers the contracts, harness, scripts and the code written here. Public implementations under `implementations/**/wild/` are not included: `scripts/fetch-wild.mjs` downloads them at pinned commits, and each stays under the license named in its `liquid.json`.
