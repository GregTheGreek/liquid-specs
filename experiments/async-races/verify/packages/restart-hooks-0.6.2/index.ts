// @restart/hooks 0.6.2, unmodified. It returns { image, error }; the adapter names the three states.
import useImage from "@restart/hooks/useImage";

export const useImageStatus = (src: string) => {
  const { image, error } = useImage(src);
  return error ? "failed" : image ? "loaded" : "loading";
};
