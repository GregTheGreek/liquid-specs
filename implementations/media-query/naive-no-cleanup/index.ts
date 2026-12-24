// A plausible broken implementation: subscribes in an effect and never unsubscribes.
import { useEffect, useState } from "react";

export function useMediaQuery(query: string) {
  const [matches, setMatches] = useState(false);
  useEffect(() => {
    const list = window.matchMedia(query);
    setMatches(list.matches);
    list.addEventListener("change", (event) => setMatches(event.matches));
  }, [query]);
  return matches;
}
