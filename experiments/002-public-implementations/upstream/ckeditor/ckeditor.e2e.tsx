import { expect, test } from "vitest";
import { version } from "react";
import { EditorEditable } from "@ckeditor/ckeditor5-react";
import { mountAndUnmount, plainDiv } from "./probe.tsx";

test(`@ckeditor/ckeditor5-react EditorEditable forwards a cleanup ref (React ${version})`, async () => {
  expect(await mountAndUnmount(plainDiv)).toEqual(["ref(<div>)", "cleanup()"]);
  const seen = await mountAndUnmount((ref) => <EditorEditable id="main" rootName="main" editor={null as any} ref={ref as any} />);
  expect(seen).toEqual(["ref(<div>)", "cleanup()"]);
});
