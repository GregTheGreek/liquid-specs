// Adapter for mantinedev/mantine (packages/@mantine/hooks/src/use-media-query/use-media-query.ts). It only changes names and argument shape.
import { useMediaQuery as local } from "./src/use-media-query.ts";

export const useMediaQuery = (...args: any[]): any => (local as any)(...args);
