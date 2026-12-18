import {scienceFormats} from "../science-formats.js";

// This closed vocabulary is the whole boundary. No IDs, messages, arbitrary
// strings, numbers from a figure, user-agent strings or document paths.
const source = ["blank", "reference", "example", "image", "file", "restore", "duplicate", "ai"] as const;
const channel = ["api", "chatgpt"] as const;
const mode = ["blank", "edit", "selection", "follow-up", "retry"] as const;
const medium = ["text", "image", "focus", "image-focus"] as const;
const elapsed = ["under_10s", "10s_30s", "30s_2m", "2m_5m", "over_5m"] as const;
const tool = [
  ...(Object.keys(scienceFormats) as (keyof typeof scienceFormats)[]),
  "bitmapPlate",
  "mathDiagram",
  "koreaMap",
  "worldMap",
  "circuit",
  "table",
  "fraction",
  "text",
  "group",
  "image",
  "basic",
  "other",
] as const;
const map = ["korea", "world"] as const;
export const products = {
  "Document Open": {source},
  "First Edit": {source, elapsed},
  "Element Added": {source, tool},
  "First Export": {source, format: ["json", "svg"]},
  "Export Edited": {source, format: ["json", "svg"]},
  "Trace Plot": {action: ["start", "add", "axes"]},
  "Library Pick": {
    use: ["editable", "image", "reference", "blank"],
    subject: ["korean-geo", "world-geo", "history", "society", "science", "math", "other"],
  },
  Workspace: {action: ["tabs", "restore", "save-set", "open-set", "reference", "reuse", "preview", "library"]},
  "Editor Error": {area: ["open", "render", "autosave", "restore", "export", "save-set", "library", "upload"]},
  "AI Start": {mode, medium},
  "AI Result": {
    channel,
    outcome: [
      "generated",
      "no-change",
      "cancelled",
      "json",
      "patch",
      "schema",
      "render",
      "limit",
      "login",
      "request",
      "response",
      "unavailable",
      "interrupted",
      "image",
      "unknown",
      "reference",
      "snapshot",
    ],
  },
  "AI Usage": {
    tokens: ["none", "under_4k", "4k_12k", "12k_32k", "over_32k"],
    passes: ["none", "one", "two", "three-plus"],
  },
  "AI Decision": {action: ["apply", "new-tab", "local-fix", "discard"], medium},
  "AI Invalid": {cause: ["json", "patch", "schema", "render"], phase: ["compose", "repair", "review"]},
  "Illustration API": {wire: ["images", "chat", "openrouter"], result: ["created", "edited", "cancelled", "error"]},
  "Map Studio": {map, action: ["create", "edit", "apply", "cancel"]},
  "Map Feature": {
    map,
    feature: [
      "search",
      "multiple",
      "stamp",
      "names",
      "shade",
      "paint",
      "categoryKey",
      "categoryTable",
      "paintArea",
      "arrange",
      "proof",
      "print",
      "scale",
      "inset",
      "point",
      "route",
      "track",
      "zone",
      "waypoint",
      "classes",
      "data",
      "sites",
      "pointScale",
      "coordinates",
      "peninsula",
      "frame",
      "drag",
      "water",
      "divisions",
      "worldDivisions",
      "paintCountry",
      "boundary",
      "countryPair",
      "divisionPair",
      "lineGrip",
      "choices",
      "worksheet",
      "transect",
      "background",
      "grid",
      "places",
    ],
  },
} as const;
export type Metric = keyof typeof products;
export type Dimensions<E extends Metric> = {
  [K in keyof (typeof products)[E]]: (typeof products)[E][K] extends readonly (infer T)[] ? T : never;
};
export type EntryPoint = Dimensions<"Document Open">["source"];
export type ElementType = Dimensions<"Element Added">["tool"];
export function elementType(value: unknown): ElementType {
  if (typeof value !== "string") return "other";
  if (["symbol", "arc", "rule", "rect", "path", "circle", "line", "area", "trail", "shape"].includes(value))
    return "basic";
  return (tool as readonly string[]).includes(value) ? (value as ElementType) : "other";
}
export function subjectArea(subject: string): Dimensions<"Library Pick">["subject"] {
  if (["수학", "수학 예시문항", "수학 공통", "확률과 통계", "미적분", "기하"].includes(subject)) return "math";
  return /한국지리/.test(subject)
    ? "korean-geo"
    : /세계지리/.test(subject)
      ? "world-geo"
      : /한국사|동아시아사|세계사/.test(subject)
        ? "history"
        : /윤리|정치|사회|경제|지리/.test(subject)
          ? "society"
          : /지구과학|물리|화학|생명과학|생물/.test(subject)
            ? "science"
            : "other";
}
export const elapsedGroup = (ms: number) =>
  elapsed[ms < 10000 ? 0 : ms < 30000 ? 1 : ms < 120000 ? 2 : ms < 300000 ? 3 : 4];
export function usageGroup(tokens: number, passes: number): Dimensions<"AI Usage"> {
  return {
    tokens:
      tokens <= 0
        ? "none"
        : tokens < 4000
          ? "under_4k"
          : tokens < 12000
            ? "4k_12k"
            : tokens < 32000
              ? "12k_32k"
              : "over_32k",
    passes: passes <= 0 ? "none" : passes === 1 ? "one" : passes === 2 ? "two" : "three-plus",
  };
}
export function aiMedium(images: boolean, focus: boolean): Dimensions<"AI Start">["medium"] {
  return images ? (focus ? "image-focus" : "image") : focus ? "focus" : "text";
}
// Reconstruct from the allowlist even in JavaScript or when untyped inputs
// enter through an imported figure. Never spread a caller's event payload.
export function eventValues(name: Metric, properties: unknown) {
  if (!Object.hasOwn(products, name) || typeof properties !== "object" || !properties) return;
  const record: Record<string, string> = {};
  for (const [key, options] of Object.entries(products[name])) {
    if (!Object.hasOwn(properties, key)) return;
    const value = (properties as Record<string, unknown>)[key];
    if (typeof value !== "string" || !(options as readonly string[]).includes(value)) return;
    record[key] = value;
  }
  return record;
}
