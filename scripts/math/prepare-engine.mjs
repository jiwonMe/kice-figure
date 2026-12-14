// The distributable engine is the public KICEDraw Playground build. Fetch
// only at install/build time. A chart never sends its content to that host.
import {createHash, randomUUID} from "node:crypto";
import {readFile, rename, writeFile, rm} from "node:fs/promises";
import {resolve} from "node:path";
import {setDefaultAutoSelectFamilyAttemptTimeout} from "node:net";
import {setTimeout as delay} from "node:timers/promises";

setDefaultAutoSelectFamilyAttemptTimeout(3500);

const revision = "b9f289156a3168ddbeeb92b528ed1d9475275011";
const release = "web/public/playground-engine";
const target = resolve(import.meta.dirname, "../../vendor/kicedraw");
const sibling = resolve(target, "../../../kicedraw-skills", release);
const url = "https://raw.githubusercontent.com/jiwonMe/kicedraw-skills/" + revision + "/" + release + "/";
const hashes = {
  "classgeo.mjs": "b9bc1cc11974bbd6d9795e1ade8884303a85910f87aa2bc74d408fbd2d938bc8",
  "NOTICE.txt": "a49f5d337f70840b50b59590faa864f02d0f0154a6e1e94a73d513b1ad552fcd",
};
const hash = (bytes) => createHash("sha256").update(bytes).digest("hex");
async function local(path, expected) {
  const bytes = await readFile(path).catch(() => undefined);
  return bytes && hash(bytes) === expected ? bytes : undefined;
}
async function download(name, retry = true) {
  try {
    const res = await fetch(url + name, {signal: AbortSignal.timeout(40000)});
    if (!res.ok) throw Error("KICEDraw engine " + name + ": HTTP " + res.status);
    return new Uint8Array(await res.arrayBuffer());
  } catch (error) {
    if (!retry) throw error;
    await delay(600);
    return download(name, false);
  }
}
async function prepare([name, expected]) {
  const path = resolve(target, name);
  if (await local(path, expected)) return;
  let bytes = await local(resolve(sibling, name), expected);
  if (!bytes) {
    bytes = await download(name);
    if (hash(bytes) !== expected) throw Error("KICEDraw engine digest mismatch for " + name);
  }
  const temp = path + "." + randomUUID();
  try {
    await writeFile(temp, bytes, {flag: "wx"});
    await rename(temp, path);
  } finally {
    await rm(temp, {force: true});
  }
}
await Promise.all(Object.entries(hashes).map(prepare));
