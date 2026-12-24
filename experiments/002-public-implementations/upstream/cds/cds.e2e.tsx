import { expect, test } from "vitest";
import { useRef, version } from "react";
import { Link } from "@coinbase/cds-web/typography/Link";
import { TextInput } from "@coinbase/cds-web/controls/TextInput";
import { ThemeProvider } from "@coinbase/cds-web/system/ThemeProvider";
import { defaultTheme } from "@coinbase/cds-web/themes/defaultTheme";
import { mountAndUnmount, plainDiv } from "./probe.tsx";

const themed = (node: any) => <ThemeProvider theme={defaultTheme} activeColorScheme="light">{node}</ThemeProvider>;

test(`control: a plain div runs the cleanup (React ${version})`, async () => {
  expect(await mountAndUnmount(plainDiv)).toEqual(["ref(<div>)", "cleanup()"]);
});

test(`@coinbase/cds-web Link forwards a cleanup ref (React ${version})`, async () => {
  expect(await mountAndUnmount((ref) => themed(<Link href="#" ref={ref as any}>Docs</Link>))).toEqual(["ref(<a>)", "cleanup()"]);
});

test(`@coinbase/cds-web TextInput forwards a cleanup ref (React ${version})`, async () => {
  expect(await mountAndUnmount((ref) => themed(<TextInput label="Email" ref={ref as any} />))).toEqual(["ref(<input>)", "cleanup()"]);
});
