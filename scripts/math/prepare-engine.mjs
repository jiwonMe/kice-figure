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
// Evaluate each shared sample at exactly the same abscissa from
// either side. (min + i * step) + step and min + (i+1) * step can
// straddle a root and put it in neither interval. The second variant is
// used in both the function/circle and function/function scans.
const scans = [
  ["u<a;u++){let h=e.min+u*Q,f=h+Q,p=T(h)", "u<a;u++){let h=e.min+u*Q,f=u+1===a?e.max:e.min+(u+1)*Q,p=T(h)", 1],
  ["Q<i;Q++){let T=e.min+Q*s,l=T+s,u=a(T)", "Q<i;Q++){let T=e.min+Q*s,l=Q+1===i?e.max:e.min+(Q+1)*s,u=a(T)", 2],
];
function tuneGrid(source) {
  for (const [old, replacement, count] of scans) {
    if (source.split(old).length !== count + 1) throw Error("Review KICEDraw intersection grid for " + revision);
    source = source.replaceAll(old, replacement);
  }
  return source;
}

// The public exporter computes the final viewport, then drops it from
// its return value. Keep that same transform for editor hit testing. The
// original DSL stays untouched. Pin BOTH sides of the
// change so an upstream update cannot silently break coordinate mapping.
const adaptedHash = "c73b8af36f166dc89425d4471a50f6cb06712b5b990c92326c4353c0284595ee";
const gridHash = "5bad44cc82b0beabb2e009257ef73a9de561304db62b73027cca39e2b99862e4";
const viewportHash = "4abafc3666f84c99252d8a2371aab58204cc287726856c75fb256e3dfdce7a55";

// Pass the same geometry-only parser used by the online renderer. Neither
// the original response nor its script or network references are retained.
const formulaAdapter = [
  "export function registerPrintFormula(formula, source){",
  "const ink=uA(source);",
  "if(!wd.has(formula))wd.set(formula,ink);",
  "return ink;",
  "}",
].join("");
const withFormulas = (source) => source + "\n" + formulaAdapter + "\n";

function adaptEngine(bytes) {
  const grid = hash(bytes) === gridHash ? bytes : fixGrid(bytes);
  const patched = Buffer.from(withFormulas(Buffer.from(grid).toString("utf8")));
  if (hash(patched) !== adaptedHash) throw Error("Review KICEDraw print formula adapter for " + revision);
  return patched;
}
function fixGrid(bytes) {
  const before = "return{svg:V,width:x.outWidth";
  const after = "return{svg:V,viewport:x.exportViewport,width:x.outWidth";
  const viewport = Buffer.from(bytes).toString("utf8").replace(before, after);
  if (hash(viewport) !== viewportHash) throw Error("Review KICEDraw viewport adapter for " + revision);
  const patched = Buffer.from(tuneGrid(viewport));
  if (hash(patched) !== gridHash) throw Error("Review KICEDraw intersection adapter for " + revision);
  return patched;
}
async function prepare([name, expected]) {
  const path = resolve(target, name);
  const engine = name === "classgeo.mjs";
  if (await local(path, engine ? adaptedHash : expected)) return;
  // Also accept a previously cached, verified upstream build offline.
  let bytes =
    (engine && ((await local(path, gridHash)) || (await local(path, viewportHash)) || (await local(path, expected)))) ||
    (await local(resolve(sibling, name), expected));
  if (!bytes) {
    bytes = await download(name);
    if (hash(bytes) !== expected) throw Error("KICEDraw engine digest mismatch for " + name);
  }
  const temp = path + "." + randomUUID();
  try {
    await writeFile(temp, engine ? adaptEngine(bytes) : bytes, {flag: "wx"});
    await rename(temp, path);
  } finally {
    await rm(temp, {force: true});
  }
}
await Promise.all(Object.entries(hashes).map(prepare));
