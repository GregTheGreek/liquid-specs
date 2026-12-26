// Adapter for the ENS manager's useDecodedNftImage. It names a load "ready".
import { useDecodedNftImage } from "./src/useNftArtworkLoading.ts";

export const useImageStatus = (src: string) => {
  const status = useDecodedNftImage(src);
  return status === "ready" ? "loaded" : status;
};
