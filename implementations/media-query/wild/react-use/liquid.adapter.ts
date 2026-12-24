// Adapter for streamich/react-use (src/useMedia.ts). It only changes names and argument shape.
import local from "./src/useMedia.ts";

export const useMediaQuery = (...args: any[]): any => (local as any)(...args);
