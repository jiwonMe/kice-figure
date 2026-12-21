// The distributable engine is the public KICEDraw Playground build. Fetch
// only at install/build time. A chart never sends its content to that host.
import {createHash, randomUUID} from "node:crypto";
import {readFile, rename, writeFile, rm} from "node:fs/promises";
import {resolve} from "node:path";
import {setDefaultAutoSelectFamilyAttemptTimeout} from "node:net";
import {setTimeout as delay} from "node:timers/promises";

setDefaultAutoSelectFamilyAttemptTimeout(3500);

const revision = "3234ae2c96a93e2a89efddda0b09a74724ac10ba";
const release = "web/public/playground-engine";
const target = resolve(import.meta.dirname, "../../vendor/kicedraw");
const sibling = resolve(target, "../../../kicedraw-skills", release);
const url = "https://raw.githubusercontent.com/jiwonMe/kicedraw-skills/" + revision + "/" + release + "/";
const hashes = {
  "classgeo.mjs": "d3552c246bc712d1d2ee965df31c44a71f982c52e35bd2477dde204232ddd92f",
  "NOTICE.txt": "7755a38883ff26e947773527b3b8b2acd5372286f9af5901e55fdf4fcfb0f456",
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
  ["Q<r;Q++){let T=e.min+Q*s,l=T+s,u=a(T)", "Q<r;Q++){let T=e.min+Q*s,l=Q+1===r?e.max:e.min+(Q+1)*s,u=a(T)", 2],
];
function tuneGrid(source) {
  for (const [old, replacement, count] of scans) {
    if (source.split(old).length !== count + 1) throw Error("Review KICEDraw intersection grid for " + revision);
    source = source.replaceAll(old, replacement);
  }
  return source;
}

// The public build now returns the export viewport and outlines axis
// captions itself. Pin the two remaining local adaptations separately.
const adaptedHash = "2aa4c27b60a8ca0326b1a5c5de17ea05e5bbb9290c2939bbd05244ac55359695";
const gridHash = "09c40361df60c46d4e21974747514e500746986fe2509841cbee5769d181497e";

// Pass the same geometry-only parser used by the online renderer. Neither
// the original response nor its script or network references are retained.
const formulaAdapter = [
  "export function registerPrintFormula(formula, source){",
  "const ink=yA(source);",
  "if(!Gd.has(formula))Gd.set(formula,ink);",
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
  const patched = Buffer.from(tuneGrid(Buffer.from(bytes).toString("utf8")));
  if (hash(patched) !== gridHash) throw Error("Review KICEDraw intersection adapter for " + revision);
  return patched;
}
async function prepare([name, expected]) {
  const path = resolve(target, name);
  const engine = name === "classgeo.mjs";
  if (await local(path, engine ? adaptedHash : expected)) return;
  // Also accept a previously cached, verified upstream build offline.
  let bytes =
    (engine && ((await local(path, gridHash)) || (await local(path, expected)))) ||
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
