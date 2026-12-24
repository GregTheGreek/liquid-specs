// The verifier aliases this module to the implementation named in a tracking record.
declare module "liquid:implementation" {
  const exports: Record<string, unknown>;
  export = exports;
}
