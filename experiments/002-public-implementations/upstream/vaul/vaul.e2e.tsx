import { expect, test } from "vitest";
import { version } from "react";
import { Drawer } from "vaul";
import { mountAndUnmount, plainDiv } from "./probe.tsx";

test(`vaul Drawer.Content forwards a cleanup ref (React ${version})`, async () => {
  expect(await mountAndUnmount(plainDiv)).toEqual(["ref(<div>)", "cleanup()"]);
  const seen = await mountAndUnmount((ref) => (
    <Drawer.Root open>
      <Drawer.Content ref={ref} aria-describedby={undefined}>
        <Drawer.Title>Title</Drawer.Title>
      </Drawer.Content>
    </Drawer.Root>
  ));
  expect(seen).toEqual(["ref(<div>)", "cleanup()"]);
});
