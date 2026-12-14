import {mathSources} from "./math.js";
import {readdirSync, readFileSync} from "node:fs";
import {join} from "node:path";

export type SourceEntry = {
  id: string;
  code: string;
  mode: string;
  sub: string;
  scope: "과탐" | "사탐" | "수학";
  paper?: string;
  paperPage?: number;
  widthMm?: number;
  subject: string;
  file: string;
  placement: "대표" | "부도구" | "보류";
  year: number;
  exam: "CSAT" | "JUN" | "SEP" | "SAMPLE";
  number: number;
  evidence: string;
};

// The same Korean filename may be in NFC in Git and NFD in a checkout.
// Resolve its local spelling once. The manifest is data, never executed.
export function referenceInventory(root: string) {
  const ref = join(root, "reference");
  const originals = new Map(readdirSync(ref, {recursive: true, encoding: "utf8"}).map((f) => [f.normalize(), f]));
  const index = originals.get("목록.js");
  if (!index) throw Error("Missing reference/목록.js");
  const source = readFileSync(join(ref, index), "utf8");
  const {rows}: {rows: SourceEntry[]} = JSON.parse(source.replace(/^window\.REFS=/, "").replace(/;\s*$/, ""));
  rows.push(...mathSources(root));
  const fixtures = join(root, "examples", "reference");
  const examples = new Set(readdirSync(fixtures));
  const ids = [...examples]
    .filter((n) => n.endsWith(".figure.json"))
    .map((f) => f.slice(0, -".figure.json".length))
    .sort();
  function original(entry: SourceEntry) {
    const file = originals.get(entry.file.normalize());
    if (!file) throw Error("Missing reference image: " + entry.id);
    return join("reference", file);
  }
  return {rows, fixtures, examples, ids, original};
}

export function primarySources(rows: SourceEntry[]) {
  const byId = new Map<string, SourceEntry>();
  for (const r of rows) {
    const seen = byId.get(r.id);
    if (r.placement === "대표" && seen?.placement === "대표") throw Error("Duplicate primary source: " + r.id);
    if (!seen || r.placement === "대표") byId.set(r.id, r);
  }
  return byId;
}
