// Adapter for family/connectkit (packages/connectkit/src/hooks/usePrevious.tsx). It only names the default export and passes the value as its own initial value, as ConnectKit's callers do.
import local from "./src/usePrevious.tsx";

export const usePrevious = (value: unknown): unknown => local(value, value);
