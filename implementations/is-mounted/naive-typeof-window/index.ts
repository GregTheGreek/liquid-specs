// A plausible wrong implementation: "are we in the browser?" instead of "have we mounted?".
// True on the first client render, so it renders differently from the server.
export function useIsMounted(): boolean {
  return typeof window !== "undefined";
}
