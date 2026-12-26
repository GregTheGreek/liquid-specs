// A plausible broken implementation: resets to loading on a new src but never ignores the old image.
import { useEffect, useState } from "react";

type Status = "loading" | "loaded" | "failed";

export function useImageStatus(src: string): Status {
  const [status, setStatus] = useState<Status>("loading");
  useEffect(() => {
    setStatus("loading");
    const image = new Image();
    image.onload = () => setStatus("loaded");
    image.onerror = () => setStatus("failed");
    image.src = src;
  }, [src]);
  return status;
}
