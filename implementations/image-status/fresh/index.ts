// Written from contracts/image-status/SPEC.md alone: the status belongs to the src it was loaded for.
import { useEffect, useState } from "react";

type Status = "loading" | "loaded" | "failed";

export function useImageStatus(src: string): Status {
  const [result, setResult] = useState<{ src: string; status: Status } | null>(null);
  useEffect(() => {
    let current = true;
    const image = new Image();
    image.onload = () => current && setResult({ src, status: "loaded" });
    image.onerror = () => current && setResult({ src, status: "failed" });
    image.src = src;
    return () => {
      current = false;
    };
  }, [src]);
  return result?.src === src ? result.status : "loading";
}
