import {readFile, readdir, writeFile} from "node:fs/promises";
import {join} from "node:path";

// Collect the packages actually bundled by Vite and Rolldown. This also works
// for a pnpm checkout, where dependency paths can contain several node_modules.
const packages = new Set();
export function collect(chunks) {
  for (const chunk of chunks) {
    if (chunk.type !== "chunk") continue;
    for (const id of chunk.moduleIds) {
      const folder = id.replaceAll("\\", "/").replace(/^\0/, "").match(/^(.+\/node_modules\/(?:@[^/]+\/)?[^/]+)\//);
      if (folder) packages.add(folder[1]);
    }
  }
}

export async function notices(output) {
  const groups = new Map();
  for (const folder of [...packages].sort()) {
    const metadata = await readFile(join(folder, "package.json"), "utf8").catch(() => undefined);
    if (!metadata) continue;
    const {name, version, license} = JSON.parse(metadata);
    const files = (await readdir(folder)).filter(file => /^(?:licen[cs]e|notice|copyright)(?:\.(?:txt|md))?$/i.test(file));
    const texts = await Promise.all(files.sort().map(file => readFile(join(folder, file), "utf8")));
    if (name === "@resvg/resvg-wasm") {
      texts.push("Copyright (c) 2021-present, yisibl(一丝)\nSource https://github.com/yisibl/resvg-js/tree/v" + version,
        await readFile(join(import.meta.dirname, "MPL-2.0.txt"), "utf8"));
    }
    const text = texts.join("\n\n").trim() || "https://www.npmjs.com/package/" + name + "/v/" + version;
    if (!groups.has(text)) groups.set(text, new Set());
    groups.get(text).add(name + " " + version + " (" + license + ")");
  }
  const entries = [...groups].map(([license, names]) => [...names].sort().join("\n") + "\n\n" + license);
  await writeFile(join(output, "DEPENDENCIES.txt"), entries.sort().join("\n\n--------------------\n\n") + "\n");
}
