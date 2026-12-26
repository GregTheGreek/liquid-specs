// Adapter for the Sui explorer's useImage (NFT and object images), with moderation off.
import { useImage } from "./src/useImage.ts";

export const useImageStatus = (src: string) => useImage({ src, moderate: false }).status;
