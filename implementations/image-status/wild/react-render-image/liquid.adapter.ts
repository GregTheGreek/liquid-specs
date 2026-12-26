// Adapter for react-render-image (npm, 14k weekly downloads). It names a failure "errored".
import { useImage } from "./src/useImage.ts";

export const useImageStatus = (src: string) => {
  const { status } = useImage({ src });
  return status === "errored" ? "failed" : status;
};
