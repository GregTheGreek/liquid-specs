// Adapter for chakra-ui v2 useImage (also copied by adaptui, gilbarbara/components and agile-ui). Its status "pending" only means no src.
import { useImage } from "./src/use-image.ts";

export const useImageStatus = (src: string) => useImage({ src });
