import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import test from "node:test";
import {assertFigureSchema, compileFigure, compileFigureAsync, renderSVG} from "../../src/index.js";
import {coordinates} from "../../src/math/coordinates.js";
import {inspectMath} from "../../src/math/inspect.js";
import {renderMath, renderMathSync, ConstructionError} from "../../src/math/render.js";
import {mathPresets, mathMark, mathPresetIds} from "../../src/math/presets.js";
import {mathEntry, mathLibrary} from "../../src/math/library.js";
import {
  readSource,
  setAnnotation,
  setDirective,
  setFields,
  appendDeclarations,
  unquote,
} from "../../src/math/source.js";
import type {MathDiagramMark} from "../../src/math/types.js";

const mark = (dsl: string): MathDiagramMark => ({type: "mathDiagram", x: 0, y: 0, width: 480, dsl});
const doc = (m: MathDiagramMark) => ({figureVersion: 1 as const, page: {width: 480, height: 440}, marks: [m]});
const tri = mathPresets.mathTriangle.dsl;

test("open endpoints cover dependent guides in both the exported SVG and the editor vectors", () => {
  const dsl =
    mathPresets.mathBlank.dsl +
    '\nf: Function("x+2", xMin=-1, xMax=0, endMark="open")\n' +
    "P: PointOnPath(f,t=1)\nU: Projection(P onto Axis(x))\ng: Segment(P -> U)\n" +
    "---annotations---\na: Annotation(P,visible=true,pointSize=0)\nb: Annotation(U,visible=true,pointSize=0)\n" +
    "d: Annotation(g,visible=true,lineDash=[4,3])\n";
  const output = renderMathSync(mark(dsl));
  assert(output.svg.indexOf("<circle") > output.svg.lastIndexOf("<path"));
  assert.equal(output.scene.items.at(-1)?.fill, "#ffffff");
  const joined = renderMathSync(
    mark(dsl.replace("P: Point", 'r: Function("x+2",xMin=0,xMax=1,startMark="closed")\nP: Point')),
  );
  assert.equal(joined.scene.items.at(-2)?.fill, "#ffffff");
  assert.equal(joined.scene.items.at(-1)?.fill, "#000000");
});

test("every KICEDraw start, exam and catalogue source produces portable vector primitives offline", () => {
  assert.equal(new Set(mathLibrary.map((q) => q.code)).size, mathPresetIds.length + 6 + 42);
  assert.equal(mathEntry("ge27")?.category, "exam");
  for (const q of mathLibrary) {
    const m = mark(q.dsl);
    const result = renderMathSync(m);
    assert(result.scene.height > 0 && result.scene.widthMm === readSource(m.dsl).mm, q.code);
    assert.equal(result.scene.items.length === 0, q.code === "mathBlank", q.code);
    assert(!/NaN|Infinity/.test(JSON.stringify(result.scene.items)), q.code);
    assert(!result.scene.warnings.length, q.code + " " + JSON.stringify(result.scene.warnings));
    if ((q.category === "catalogue" && !q.interactive) || q.code === "mathBlank") continue;
    const file = "examples/math/" + (q.category === "exam" ? "reproductions/" : q.category + "/") + q.code;
    assert.equal(readFileSync(file + ".kicedraw", "utf8"), q.dsl + "\n");
    const print = assertFigureSchema(JSON.parse(readFileSync(file + ".figure.json", "utf8")));
    assert.equal(print.page?.width, Math.round((result.scene.widthMm * 300) / 25.4));
    assert.equal((print.marks![0] as MathDiagramMark).dsl, q.dsl);
    assert(compileFigure(print).marks?.length);
  }
});

test("the same page can mix math, normal objects and nested sheets without exposing markup", async () => {
  const m = mark(tri);
  const input = {
    ...doc(m),
    marks: [
      {type: "group", marks: [{...m, x: 32, width: 391}]},
      {type: "text", encode: {update: {text: {value: "(가)"}}}},
    ],
  };
  const before = JSON.stringify(input);
  const spec = await compileFigureAsync(input);
  const svg = await renderSVG(spec);
  assert.match(svg, /<path/);
  assert.match(svg, /가/);
  assert(!/FreePoint|<image|<foreignObject|i\.upmath\.me|NaN|Infinity/.test(svg));
  assert.equal(JSON.stringify(input), before);
  const serialized = JSON.stringify(spec);
  assert(!serialized.includes("mathDiagram"));
  assert.throws(() => assertFigureSchema(doc({...m, width: 0})));
  assert.throws(() => assertFigureSchema(doc({...m, dsl: "  "})));
  assert.throws(() => assertFigureSchema(doc({...m, dsl: "x".repeat(60001)})));
});

test("the resolver retains projection, midpoint, orthogonal tangency and bound scalar expressions", () => {
  const geometry = (s: string) => {
    const m = mark(s),
      r = renderMathSync(m);
    return inspectMath(m, r);
  };
  const a = geometry(tri);
  const b = geometry(setFields(tri, "A", {}, ["0.4", "3.1"]));
  assert.deepEqual(a.points.B, b.points.B);
  assert.notEqual(a.points.H.x, b.points.H.x);
  assert(Math.abs(b.points.A.x - b.points.H.x) < 1e-9);
  assert(Math.abs(b.points.H.y - b.points.B.y) < 1e-9);
  assert(a.labels.angleB?.height > 0 && a.labels.A?.width > 0 && a.paths.AB?.startsWith("M"));
  const {M, B, C} = geometry(mathPresets.mathCentroid.dsl).points;
  assert(Math.abs(M.x - (B.x + C.x) / 2) < 0.01);
  for (const x of [3.9, 4.4]) {
    const {P, O, T} = geometry(setFields(mathPresets.mathCircle.dsl, "P", {}, [String(x), "0"])).points;
    assert(Math.abs((P.x - T.x) * (O.x - T.x) + (P.y - T.y) * (O.y - T.y)) < 0.01);
  }
  const dsl =
    mathPresets.mathBlank.dsl +
    "\n@let: a = 8/2\n@solve: h = root(0, a; h^2-5)\nD: FreePoint(0,0)\nE: FreePoint(${h},0)\nde: Segment(D -> E)";
  const {D, E} = geometry(dsl).points;
  const {world, canvas} = coordinates(readSource(dsl).frame!, renderMathSync(mark(dsl)).scene);
  assert.deepEqual(world(D), {x: 0, y: 0});
  assert(Math.abs(world(E).x - Math.sqrt(5)) < 1e-6);
  assert(Math.abs(canvas({x: Math.sqrt(5), y: 0}).x - E.x) < 1e-6);
});

test("source updates retain comments, quoted text, nested comma arguments and formula backslashes", () => {
  const s = appendDeclarations(
    tri,
    ["P: FreePoint(2, 1) # temporary"],
    ['f1: Text(x=0, y=0, text="$f(x,y)=\\sin x$ #1", isLatex=true)'],
  );
  const next = setFields(
    setAnnotation(setDirective(s, "printWidthMm", 72), "P", {pointSize: 0, label: '"$\\mathrm{P}$"'}),
    "P",
    {},
    ["1", "1.25"],
  );
  const doc = readSource(next);
  assert.equal(doc.mm, 72);
  assert.equal(doc.byId.get("P")?.comment, " # temporary");
  assert.equal(unquote(doc.byId.get("f1")?.fields.text), "$f(x,y)=\\sin x$ #1");
  assert.equal(doc.notes.get("P")?.fields.label, '"$\\mathrm{P}$"');
  assert.deepEqual(readSource(mathPresets.mathCircle.dsl).byId.get("T")?.positional, [
    "P",
    "Circle(center=O, through=R)",
  ]);
  assert.equal(mathMark(tri, 147, 141).x + mathMark(tri, 147, 141).width / 2, 147);
});

test("default uncached Upmath transmits only the formula, keeps its paths, and falls back once if offline", async (t) => {
  const requests: {url: string; opts?: RequestInit}[] = [];
  let offline = false;
  t.mock.method(globalThis, "fetch", async (url: string, opts: RequestInit) => {
    requests.push({url: String(url), opts});
    if (offline) throw Error("disconnected");
    return new Response(
      '<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="12" height="12" viewBox="0 0 12 12"><defs><path id="g0" d="M0 0L10 0L10 10Z"/></defs><g id="page1"><use x="1" y="1" xlink:href="#g0"/></g></svg>',
    );
  });
  const text = (formula: string) =>
    mark(
      mathPresets.mathBlank.dsl +
        '\n# secret source comment\nA: FreePoint(1,0)\n---annotations---\nlf: Text(x=0, y=1, text="$' +
        formula +
        '$", isLatex=true)',
    );
  const m = text("a+b=930140");
  const first = await renderMath(m);
  assert.equal(first.scene.renderer, "upmath");
  assert.match(first.svg, /data-math-renderer="upmath"/);
  assert.equal(requests[0].url, "https://i.upmath.me/svg/a%2Bb%3D930140");
  assert.equal(requests[0].opts?.credentials, "omit");
  assert.equal(requests[0].opts?.referrerPolicy, "no-referrer");
  assert.equal(renderMathSync(m).scene.renderer, "upmath");
  const page = await compileFigureAsync({...doc(m), marks: [m, {...m, y: 300}]});
  assert(page.marks?.length === 2);
  assert.equal(requests.length, 1);
  offline = true;
  const fallback = await renderMath(text("a+b=930141"));
  assert.equal(fallback.scene.renderer, "mathjax");
  assert(fallback.scene.fallback && fallback.labels.length === 1);
  assert.equal(requests.length, 2);
  const local = text("a+b=930142");
  const force = await renderMath({...local, dsl: setDirective(local.dsl, "mathRenderer", '"mathjax"')});
  assert.equal(force.scene.renderer, "mathjax");
  assert(!force.scene.fallback);
  assert.equal(requests.length, 2);
  await assert.rejects(
    renderMath(mark("A: FreePoint(0,0)\ns: Segment(A -> Z)")),
    (e) => e instanceof ConstructionError && e.errors[0].line === 2 && e.errors[0].objectId === "s",
  );
  assert.equal(requests.length, 2);
});
