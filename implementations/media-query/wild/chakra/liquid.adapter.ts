// Adapter for chakra-ui/chakra-ui (packages/react/src/hooks/use-media-query.ts). It only changes names and argument shape. It passes one query as an array and returns the first result.
import { useMediaQuery as local } from "./src/use-media-query.ts";

export const useMediaQuery = (query: string): boolean => local([query])[0];
