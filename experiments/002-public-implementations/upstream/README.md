# Upstream reproductions

Each directory installs one published package and mounts its public component with a React 19 callback ref that returns a cleanup. The first assertion in each test is the control: the same ref on a plain `<div>` runs its cleanup. `result.txt` is the output recorded on 24 December 2026.

```sh
cd <dir> && npm install --ignore-scripts && npx vitest run
```

| Package | Public entry point | Result |
| --- | --- | --- |
| vaul 1.1.2 | `Drawer.Content` ref | Cleanup never runs; ref receives `null` |
| @blocknote/react 0.59.0 | exported `mergeRefs` | Cleanup never runs; ref receives `null` |
| @coinbase/cds-web 9.34.0 (React 19.1.2) | `Link` and `TextInput` refs | Cleanup never runs; ref receives `null` |
| @ckeditor/ckeditor5-react 12.0.0 | none | `EditorEditable` is not exported and `useMultiRootEditor` passes it no user ref, so users cannot reach the helper. The test only shows the component is not importable. |
