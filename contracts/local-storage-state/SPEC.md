# localStorageState

Release: 1.0.0

`useLocalStorage(key, initialValue)` is React state that survives a reload: it starts from what `localStorage` holds under `key` and writes every update back as JSON. Wallet UIs use it to remember the last connected wallet, the selected network or a dismissed warning.

## Public operation

```ts
useLocalStorage<T>(key: string, initialValue: T): [T, (next: T | ((previous: T) => T)) => void]
```

- **Input.** A storage key, which may change between renders, and the value to use when the key holds nothing.
- **Output.** The current value and a setter that takes a value or an updater function, as `useState` does.

Your code may use another name, an options object or a longer return tuple. Point the tracking record at an adapter that translates to this signature.

## Rules

| ID | Rule |
| --- | --- |
| LS-1 | Once the component has mounted and its effects have run, the value is the JSON stored under `key`, parsed, or `initialValue` when the key holds nothing. |
| LS-2 | Setting a value rerenders the component with it, and afterwards `localStorage` holds its JSON under `key`. |
| LS-3 | Passing an updater function sets the result of calling it with the latest value, so two updaters called in the same event both apply. |
| LS-4 | When `key` changes, the value follows the new key as in LS-1, and changing the key never changes what either key holds. |

Left open on purpose: the value during the very first render (before effects run); whether `initialValue` is written to storage when the key holds nothing; whether `null` removes the key; staying in sync with other components or other tabs; serializer options; and what happens when storage is unavailable or holds invalid JSON.

## Supported environments

| Environment | Status |
| --- | --- |
| React 19.x client root, development build, `<StrictMode>` | Checked with the DOM's own `localStorage`, cleared before each check |
| Server rendering, React 18, storage that throws | Not checked |

## What the checks cover

Every check records the value each commit renders and reads `localStorage` directly. Values are wallet names stored as JSON strings.

| Check | Rule | Input |
| --- | --- | --- |
| LS-1.a | LS-1 | The key holds `"phantom"` before mount |
| LS-1.b | LS-1 | The key holds nothing before mount; `initialValue` is `"none"` |
| LS-2.a | LS-2 | Set `"solflare"` |
| LS-3.a | LS-3 | Two updaters that each append `"!"`, called in one event |
| LS-4.a | LS-4 | Key A holds `"phantom"`, key B holds `"solflare"`; mount on A, rerender on B |
| LS-4.b | LS-4 | Key A holds `"phantom"`, key B holds nothing; mount on A, rerender on B |
