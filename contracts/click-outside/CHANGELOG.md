# Changelog: click-outside

## 1.0.1

Contract conflict fix. No check changed.

- **Obligations:** OC-1's text said the call comes "before the press's last event has been dispatched", but OC-1.a and OC-1.b attribute a call to a press when it happens any time before the next press starts, inside the same `act()`. The text now says that: "after the press starts and before the next press starts". Whether the call happens inside the event listener or in a microtask after it is now listed as left open.
- **Checks:** unchanged.
- **Environments:** unchanged.
- **Migration:** none. Every outcome under 1.0.0 is the same under 1.0.1; code that passed still passes.

## 1.0.0

First release.

- **Obligations:** OC-1 to OC-6.
- **Checks:** OC-1.a, OC-1.b, OC-2.a, OC-2.b, OC-3.a, OC-4.a, OC-5.a, OC-5.b, OC-6.a, OC-6.b.
- **Environments:** React 19.x client root under `<StrictMode>`, development build, happy-dom, with mouse presses and taps dispatched by the check.
