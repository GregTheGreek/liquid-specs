// use-image 1.1.4 (konva), unmodified. The adapter only picks the status out of [image, status].
import useImage from "use-image";

export const useImageStatus = (src: string) => useImage(src)[1];
