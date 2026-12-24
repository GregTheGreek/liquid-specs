// Adapter for OpenCTI-Platform/opencti (opencti-platform/opencti-front/src/utils/hooks/useDebounceCallback.ts). It only changes names and argument shape.
import local from "./src/useDebounceCallback.ts";

export const useDebouncedCallback = (...args: any[]): any => (local as any)(...args);
