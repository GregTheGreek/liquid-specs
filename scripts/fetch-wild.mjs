#!/usr/bin/env node
// Downloads each public implementation under implementations/wild/ and
// implementations/<contract>/wild/ at the commit its
// tracking record pins, into that directory's src/. The files are third-party code
// under their own licenses (see each record's origin.license), so they are not committed.
// After this runs once, verification works offline.

import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { basename, dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const implementations = resolve(dirname(fileURLToPath(import.meta.url)), "..", "implementations");
const wildDirs = [join(implementations, "wild")];
for (const entry of readdirSync(implementations)) {
  if (existsSync(join(implementations, entry, "wild"))) wildDirs.push(join(implementations, entry, "wild"));
}
const only = process.argv[2];

for (const wild of wildDirs) for (const name of readdirSync(wild).sort()) {
  if (only && !join(wild, name).includes(only)) continue;
  const record = JSON.parse(readFileSync(join(wild, name, "liquid.json"), "utf8"));
  const { repository, path, commit, patches = [] } = record.origin;
  const url = `${repository.replace("https://github.com/", "https://raw.githubusercontent.com/")}/${commit}/${path}`;
  const response = await fetch(url);
  if (!response.ok) throw new Error(`${name}: ${response.status} for ${url}`);
  let source = await response.text();
  for (const patch of patches) {
    if (!source.includes(patch.from)) throw new Error(`${name}: patch text not found: ${patch.from}`);
    source = source.replaceAll(patch.from, patch.to);
  }
  const target = join(wild, name, record.implementation.file);
  if (basename(target) !== basename(path)) throw new Error(`${name}: implementation.file must keep the original file name`);
  mkdirSync(dirname(target), { recursive: true });
  writeFileSync(target, source);
  console.log(`${record.contract.padEnd(16)} ${name.padEnd(24)} ${commit.slice(0, 12)}  ${path}${patches.length ? `  (${patches.length} patch)` : ""}`);
}
