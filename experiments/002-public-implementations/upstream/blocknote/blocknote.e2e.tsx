import { expect, test } from "vitest";
import { useRef, version } from "react";
import { mergeRefs } from "@blocknote/react";
import { mountAndUnmount, plainDiv } from "./probe.tsx";

function Field({ forwarded }: { forwarded: any }) {
  const inner = useRef<HTMLDivElement>(null);
  return <div ref={mergeRefs([inner, forwarded])} />;
}

test(`@blocknote/react mergeRefs (public export) keeps a cleanup ref's cleanup (React ${version})`, async () => {
  expect(await mountAndUnmount(plainDiv)).toEqual(["ref(<div>)", "cleanup()"]);
  expect(await mountAndUnmount((ref) => <Field forwarded={ref} />)).toEqual(["ref(<div>)", "cleanup()"]);
});
