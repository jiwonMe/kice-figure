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
// The public exporter computes the final viewport, then drops it from
// its return value. Keep that same transform for editor hit testing. The
// original print paths and DSL stay untouched. Pin BOTH sides of the
// change so an upstream update cannot silently break coordinate mapping.
const adaptedHash = "4abafc3666f84c99252d8a2371aab58204cc287726856c75fb256e3dfdce7a55";
function withViewport(bytes) {
  const before = "return{svg:V,width:x.outWidth";
  const after = "return{svg:V,viewport:x.exportViewport,width:x.outWidth";
  const patched = Buffer.from(Buffer.from(bytes).toString("utf8").replace(before, after));
  if (hash(patched) !== adaptedHash) throw Error("Review KICEDraw viewport adapter for " + revision);
  return patched;
}
async function prepare([name, expected]) {
  const path = resolve(target, name);
  const engine = name === "classgeo.mjs";
  if (await local(path, engine ? adaptedHash : expected)) return;
  // Also accept a previously cached, verified upstream build offline.
  let bytes = (engine && (await local(path, expected))) || (await local(resolve(sibling, name), expected));
  if (!bytes) {
    bytes = await download(name);
    if (hash(bytes) !== expected) throw Error("KICEDraw engine digest mismatch for " + name);
  }
  const temp = path + "." + randomUUID();
  try {
    await writeFile(temp, engine ? withViewport(bytes) : bytes, {flag: "wx"});
    await rename(temp, path);
  } finally {
    await rm(temp, {force: true});
  }
}
await Promise.all(Object.entries(hashes).map(prepare));
