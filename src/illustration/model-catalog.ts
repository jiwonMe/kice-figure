import {routerBase, imageFamily, type ImageFamily, type ArtWire} from "./image-api.js";

export {imageFamily, type ImageFamily} from "./image-api.js";
export type ImageChoice = {id: string; name: string; family: ImageFamily; wire: ArtWire; listed: boolean};
type Entry = Record<string, unknown>;
const record = (v: unknown): Entry => (v && typeof v === "object" && !Array.isArray(v) ? (v as Entry) : {});
const strings = (v: unknown): string[] =>
  Array.isArray(v) ? v.filter((s): s is string => typeof s === "string") : typeof v === "string" ? [v] : [];
const useful = (v: unknown): v is string =>
  typeof v === "string" && v.length > 0 && v.length <= 200 && !/[\u0000-\u001f]/.test(v);
/** A gateway's ID is opaque. Detection may use display names and aliases but
 * must not rewrite the ID or change where a credential is sent. */
export function imageChoices(packet: unknown, base: string, imageEndpoint = false): ImageChoice[] {
  const root = record(packet);
  const rows = Array.isArray(packet) ? packet : (root.data ?? root.models);
  if (!Array.isArray(rows)) return [];
  const results: ImageChoice[] = [];
  for (const raw of rows) {
    const obj = record(raw);
    const id = typeof raw === "string" ? raw : (obj.id ?? obj.slug ?? obj.model ?? obj.name);
    if (!useful(id) || /\s/.test(id)) continue;
    const name = [obj.display_name, obj.displayName, obj.name, id].find(useful) ?? id;
    const byId = imageFamily(id);
    const family = byId === "other" ? imageFamily(name) : byId;
    const metadata = record(obj.architecture);
    const outputs = strings(
      obj.output_modalities ?? metadata.output_modalities ?? record(obj.modalities).output ?? obj.outputModalities,
    ).map((v) => v.toLowerCase());
    const endpoints = strings(obj.supported_endpoints ?? obj.endpoints ?? obj.supportedEndpoints).map((v) =>
      v.toLowerCase(),
    );
    const type = String(obj.type ?? obj.kind ?? obj.task_type ?? "");
    const generated = endpoints.some((v) => /images?\/(generations|edits)|image_generation/.test(v));
    if (!imageEndpoint && !generated && !outputs.includes("image") && !/^image(-generation)?$/i.test(type)) {
      if (outputs.length || (family === "other" && !/(^|[/:_-])(dall-e|imagen-\d|flux[-.])/i.test(id))) continue;
    }
    const chat = endpoints.some((v) => /chat\/completions/.test(v));
    const wire: ArtWire =
      base === routerBase && imageEndpoint
        ? "openrouter"
        : generated
          ? "images"
          : chat || (family === "banana" && outputs.includes("text") && outputs.includes("image"))
            ? "chat"
            : "images";
    results.push({id, name, wire, family, listed: true});
  }
  return results;
}
export function combineChoices(...sources: ImageChoice[][]): ImageChoice[] {
  const unique = new Map<string, ImageChoice>();
  for (const choice of sources.flat()) if (!unique.has(choice.id)) unique.set(choice.id, choice);
  const rank = (m: ImageChoice) => (m.family === "other" ? 2 : m.family === "banana" ? 0 : 1);
  return [...unique.values()].sort((a, b) => rank(a) - rank(b) || b.id.localeCompare(a.id, undefined, {numeric: true}));
}
export function guessWire(base: string, model: string, listed: ImageChoice[] = []): ArtWire {
  return listed.find((c) => c.id === model)?.wire ?? (base === routerBase ? "openrouter" : "images");
}
export function matchChoice(list: ImageChoice[], family: ImageFamily, current: string) {
  return list.find((m) => m.family === family && m.id === current) ?? list.find((m) => m.family === family);
}
