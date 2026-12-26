import { t } from "../i18n/index.js";
import {objectTurn} from "./objects.js";
import type {ObjectRequest} from "./object-design.js";
import {describeZones} from "./zone-context.js";
import type {MapObject} from "../maps/map-places.js";
import {describeSurvey} from "./terrain.js";
import type {IsolineMapMark} from "../earth/isoline/types.js";
import {FigureSchemaError} from "../validate.js";
import {renamePaths} from "./guide.js";
import type {FigureSpec} from "../types.js";
import {markPath} from "../workspace/figure-path.js";
import {layerLocks, containsLayer} from "../workspace/layer-selection.js";
import {applyResolvedResult, isEmpty, parseResult, type EditScope, type PresetFactory, type Proposal} from "./patch.js";
import type {Completion, FigureRequest, ReferenceInput, StageName} from "./protocol.js";

export type RenderCheck<T> = {drawing: T; image: string; notes: string[]};
export type Version<T> = Proposal & RenderCheck<T> & {review: number};
export type ProgressEvent = {
  stage: StageName | "validate" | "render";
  review: number;
  attempt: number;
  characters?: number;
  tokens?: number;
};
type Engine<T> = {
  task: string;
  source: FigureSpec;
  before: RenderCheck<T>;
  scope: EditScope;
  focus?: FigureRequest["focus"] | ((current: FigureSpec, proof: RenderCheck<T>) => Promise<FigureRequest["focus"]>);
  attachments?: string[];
  examples: ReferenceInput[];
  editable: Map<string, FigureSpec>;
  create?: PresetFactory;
  guidance: string | ((current: FigureSpec, stage: StageName) => string);
  correction?: string;
  reviews: number;
  signal: AbortSignal;
  progress: (value: ProgressEvent) => void;
  objectFocus?: string[];
  design?: (request: ObjectRequest, characters: (count: number) => void) => Promise<Completion>;
  generate: (request: FigureRequest, characters: (count: number) => void) => Promise<Completion>;
  render: (data: FigureSpec) => Promise<RenderCheck<T>>;
  propose: (v: Version<T>) => void;
};

const pathOf = (id: string) => "/" + markPath(id).join("/");
export function scopeText(doc: FigureSpec, scope: EditScope) {
  const fixed = new Set([...layerLocks(doc), ...(scope.hidden ?? [])]);
  const only = scope.selected?.length
    ? "Only edit within these layers: " + scope.selected.map(pathOf).join(", ")
    : "Entire artboard";
  return (
    only + (fixed.size ? ". Do not change, move or remove these layers: " + [...fixed].map(pathOf).join(", ") : "")
  ).slice(0, 4400);
}
function scrub(key: string, value: unknown) {
  if (["usermeta", "parameters", "url", "href", "$schema"].includes(key)) return undefined;
  if (typeof value === "string" && /data:[^,]*;base64,/i.test(value)) return "[embedded content]";
  return value;
}
/** Preserve original layer indices. A selected-scope request deliberately
 * omits other layers' JSON even though the render shows their visual context. */
export function describe(doc: FigureSpec, scope: EditScope = {}, budget = 100000) {
  function visible(marks: unknown[], prefix = ""): unknown[] {
    return marks.map((v, i) => {
      const id = prefix + i,
        m = v as Record<string, unknown>;
      if (scope.hidden?.has(id)) return "[hidden]";
      if (scope.selected?.length && !scope.selected.some((k) => containsLayer(k, id) || containsLayer(id, k)))
        return "[other layer]";
      if (m.type === "image") return "[embedded layer]";
      if (m.type === "worldMap" || m.type === "koreaMap") return describeZones(m as unknown as MapObject);
      if (m.type === "isolineMap") return describeSurvey(m as unknown as IsolineMapMark);
      if (m.type === "bitmapPlate" && Array.isArray(m.notes))
        return {...m, notes: m.notes.map((n) => (n.hidden ? "[hidden]" : n))};
      if (m.type === "group" && Array.isArray(m.marks)) return {...m, marks: visible(m.marks, id + ".")};
      return m;
    });
  }
  const data = {...doc, marks: visible(doc.marks ?? [])};
  let text = JSON.stringify(data, scrub);
  if (text.length <= budget) return text;
  // Show representative entries for long series rather than sending a broken JSON prefix.
  for (const n of [40, 12, 4, 1]) {
    text = JSON.stringify(data, (key, v) => {
      if (Array.isArray(v) && v.length > n && key !== "marks")
        return [...v.slice(0, n), "[…" + (v.length - n) + " entries omitted]"];
      return scrub(key, v);
    });
    if (text.length <= budget) return text;
  }
  const page = doc.page ?? {width: doc.width, height: doc.height};
  const entries: unknown[] = [];
  let length = 200;
  for (const [i, m] of data.marks.entries()) {
    if (typeof m === "string") continue;
    const v = m as Record<string, unknown>;
    const item = {index: i, type: v.type, name: v.name, x: v.x, y: v.y};
    const size = JSON.stringify(item, scrub).length + 2;
    if (length + size > budget) break;
    entries.push(item);
    length += size;
  }
  return JSON.stringify({page, totalLayers: data.marks.length, layerSummary: entries}, scrub);
}
function message(e: unknown) {
  return (e instanceof Error ? e.message : t('변경안을 도판으로 만들지 못했습니다.')).slice(0, 650);
}
export function visibleChange(reply: ReturnType<typeof parseResult>) {
  return !!(reply.base || reply.figure || reply.patch.length || reply.compose !== undefined);
}
/** A failed reply is retained only by the active panel, so the user can
 * correct it locally. No automatic network repair or unbounded retry loop. */
export class DraftError extends Error {
  constructor(
    readonly answer: string,
    readonly reason: string,
    readonly category: "json" | "patch" | "schema" | "render" = "patch",
    readonly recoverObject?: (text: string) => Proposal | undefined,
  ) {
    super(reason);
  }
}
export async function generateFigure<T>(run: Engine<T>) {
  const {task, source, before, scope, examples, editable, signal} = run;
  let current = source,
    check = before,
    report = "",
    attempt = 0,
    valid = 0,
    tokens = 0;
  const maximum =
    run.correction || !Number.isFinite(run.reviews) ? 0 : Math.max(0, Math.min(4, Math.floor(run.reviews)));
  const seen = new Set([before.image]);
  let objectReview = false;
  for (let review = 0; review <= maximum; review++) {
    signal.throwIfAborted();
    const stage: StageName = run.correction ? "repair" : review ? "review" : "compose";
    const step = {stage, review, attempt: ++attempt};
    run.progress({...step, tokens});
    const blank = isEmpty(current) && !scope.selected?.length;
    const focus = typeof run.focus === "function" ? await run.focus(current, check) : run.focus;
    signal.throwIfAborted();
    const design: ReturnType<typeof objectTurn> =
      run.design && (!review || objectReview)
        ? objectTurn({
            task,
            doc: current,
            scope,
            create: run.create,
            review: !!review,
            image: !review && focus?.image ? focus.image : check.image,
            attachments: run.attachments,
            focus: run.objectFocus,
            references: review ? undefined : examples,
            feedback: [run.correction, review && check.notes.join("\n")].filter(Boolean).join("\n"),
          })
        : undefined;
    objectReview = !!design;
    const hints = design ? "" : typeof run.guidance === "function" ? run.guidance(current, stage) : run.guidance;
    const labelPaths =
      stage === "compose" && !blank && !run.attachments?.length && !examples.length
        ? renamePaths(current, task, scope)
        : undefined;
    const request = (): FigureRequest => ({
      ...(labelPaths ? {labelPaths} : {}),
      ...(blank && scope.creation ? {creation: scope.creation} : {}),
      task,
      stage,
      review,
      blank,
      scope: scopeText(current, scope),
      // In a review, paths must refer to the last successful version.
      // Keep the requested original, not unrelated exam diagrams.
      examples: review ? examples.filter((e) => e.id === "user-original") : examples,
      guidance: hints,
      current: describe(current, scope, review ? 27000 : 44000),
      image: check.image,
      ...(focus ? {focus} : {}),
      ...(run.attachments?.length ? {attachments: run.attachments} : {}),
      feedback: [run.correction, report, check.notes.join("\n")].filter(Boolean).join("\n").slice(0, 10000),
    });
    const emit = (characters: number) => {
      if (!signal.aborted) run.progress({...step, characters, tokens});
    };
    const raw = design ? await run.design!(design.request, emit) : await run.generate(request(), emit);
    signal.throwIfAborted();
    tokens += (raw.input ?? 0) + (raw.output ?? 0);
    run.progress({...step, stage: "validate", tokens});
    let category: DraftError["category"] = "json";
    try {
      let next: Proposal | undefined;
      let finished = false;
      if (design) {
        category = "patch";
        next = design.apply(raw.text);
        if (!next) return {attempt, valid, tokens, report: t('현재 요소의 구성을 유지합니다.')};
        finished = !design.review;
      } else {
        const reply = parseResult(raw.text);
        category = "patch";
        if (!visibleChange(reply)) return {attempt, valid, tokens, report: reply.summary || t('현재 구성을 유지합니다.')};
        next = await applyResolvedResult(current, reply, scope, editable, run.create);
        finished = reply.done;
      }
      signal.throwIfAborted();
      run.progress({...step, stage: "render", tokens});
      category = "render";
      const rendered = await run.render(next.doc);
      if (next.work?.warnings.length) rendered.notes.push(...next.work.warnings);
      signal.throwIfAborted();
      const repeated = seen.has(rendered.image);
      if (review && repeated) {
        report = t('이미 검토한 모습과 같아 추가 요청을 멈췄습니다.');
        break;
      }
      current = next.doc;
      check = rendered;
      seen.add(rendered.image);
      valid++;
      run.propose({...next, ...rendered, review});
      report = next.summary;
      if (repeated || (finished && (design || !(next.work && rendered.notes.length)))) break;
    } catch (e) {
      signal.throwIfAborted();
      throw new DraftError(raw.text, message(e), e instanceof FigureSchemaError ? "schema" : category, design?.apply);
    }
  }
  return {attempt, valid, tokens, report};
}
