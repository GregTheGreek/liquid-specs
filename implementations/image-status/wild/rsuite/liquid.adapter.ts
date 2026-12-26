// Adapter for rsuite's Avatar useImage. It returns { loaded, status } with "error" for a failure.
import useImage from "./src/useImage.ts";

export const useImageStatus = (src: string) => {
  const { status } = useImage({ src });
  return status === "error" ? "failed" : status === "pending" ? "loading" : status;
};
