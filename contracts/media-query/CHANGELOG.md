# Changelog: mediaQuery

## 1.1.0

Coverage update. No obligation changed.

- **New check MQ-5.b** for the existing rule MQ-5. The new query already matches when the component switches to it, and no change event fires. The value must read `true` once effects have run. In MQ-5.a both queries read `false` at the switch, so an implementation that keeps the old query's value until the next change event passed.
- **Found in other code:** [iTwin/react-hooks](https://github.com/iTwin/react-hooks/blob/00e2fc8387bfd6e92c2b2a141a848468f6e5e7df/src/html-hooks.ts) and [Laginho/Slip](https://github.com/Laginho/Slip/blob/22b3724ef1d936b5df8197fdf7f1e29e6ed132fb/src/useMediaQuery.ts) read `matches` only in the `useState` initializer and then only listen for change events. Both pass 1.0.0 and fail MQ-5.b (experiment 005).
- **Environments:** unchanged.
- **Migration:** run 1.1.0 against unchanged source. A failure in MQ-5.b is a defect that 1.0.0 missed, not a new requirement. Typical symptom: after the query prop changes, the component shows the old query's answer until the window next crosses the new breakpoint. The usual repair is to set the value from the new list inside the effect, before subscribing.

## 1.0.0

First release.

- **Obligations:** MQ-1 to MQ-5.
- **Checks:** MQ-1.a, MQ-1.b, MQ-2.a, MQ-3.a, MQ-4.a, MQ-5.a.
- **Environments:** React 19.x client root under `<StrictMode>`, development build, fake `matchMedia`.
