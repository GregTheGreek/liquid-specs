# Changelog: isMounted

## 1.0.1

Harness fix. No obligation or check outcome changed.

- **Changed check IM-1.c** to hydrate through the harness's new `t.hydrate` instead of its own `hydrateRoot` call. It checks the same thing: the first committed value is `false` and React reports no recoverable error.
- **Failure reports** now name the root a check used. IM-1.c reports said `react-dom/client createRoot`; they now say `hydrateRoot`.
- **Migration:** none. Update the pin; results are the same as 1.0.0.

## 1.0.0

First release.

- **Obligations:** IM-1 to IM-3.
- **Checks:** IM-1.a, IM-1.b, IM-1.c, IM-2.a, IM-3.a.
- **Environments:** React 19.x `createRoot` and `hydrateRoot` under `<StrictMode>`, development build.
