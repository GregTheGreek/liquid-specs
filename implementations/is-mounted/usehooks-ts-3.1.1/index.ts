// usehooks-ts 3.1.1 useIsMounted, a live getter for async callbacks, called during render
// as RainbowKit's callers call theirs. A same-name control for a different contract.
import { useIsMounted as local } from "usehooks-ts";

export const useIsMounted = (): boolean => local()();
