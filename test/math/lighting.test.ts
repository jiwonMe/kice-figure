import assert from "node:assert/strict";
import test from "node:test";
import {compileFigure, renderSVG} from "../../src/index.js";
import {readSource} from "../../src/math/source.js";
import {translate} from "../../src/math/edit.js";
import {mathPresets, mathMark} from "../../src/math/presets.js";
import {dialsFor} from "../../src/math/dials.js";
import {lightHandles, readLights, setLight} from "../../src/math/lighting.js";
import {inspectMath} from "../../src/math/inspect.js";
import {renderMathSync} from "../../src/math/render.js";
import {coordinates} from "../../src/math/coordinates.js";
import {moveHandle} from "../../src/math/manipulate.js";

const source = mathPresets.mathSphere.dsl;
const view = (dsl: string) => {
  const mark = mathMark(dsl, 250, 200);
  const print = renderMathSync(mark, true);
  const inspection = inspectMath(mark, print);
  return {mark, dsl, ...print, inspection};
};
test("sphere highlights survive both SVG exports and stay independent of other grey regions", async () => {
  const {mark, svg, scene} = view(source);
  assert(svg.includes("radialGradient"));
  const g = scene.items.find((q) => q.kind === "path" && q.gradient);
  assert(g?.kind === "path");
  assert.equal(g.gradient?.stops.at(-1)?.color, "#ececec");
  const spec = compileFigure({figureVersion: 1, page: {width: 500, height: 400}, marks: [mark]});
  const exported = await renderSVG(spec);
  assert.match(exported, /<radialGradient/);
  assert(!exported.includes("data-motion"));
  const both = source.replace(
    "---annotations---",
    'g: Circle(center=O, radius=1)\n---annotations---\nother: FillRegion(seedX=0, seedY=0, boundaries="g", visible=true, fillColor=0, fillOpacity=0.075)',
  );
  const paths = view(both).scene.items.filter((q) => q.kind === "path");
  assert.equal(paths.filter((q) => q.gradient).length, 1);
  assert.equal(paths.filter((q) => q.fill === "#ececec").length, 1);
  assert(paths.find((q) => q.gradient)!.d.length > 0);
  const off = setLight(readSource(source), "glow", undefined);
  assert(!view(off).svg.includes("radialGradient"));
  assert(!view(off + "\n# light glow: 2 0.1 3").svg.includes("radialGradient"));
  assert(!view(off + "\n# light glow: 0 0.3 0.4 unexpected").svg.includes("radialGradient"));
});
test("the light and radius grips and property dials change the same data, retaining the shared radius", () => {
  const a = view(source),
    s = readSource(source);
  const circle = s.byId.get("sphere")!,
    points = a.inspection.points;
  const coords = coordinates(a.inspection.frame!, a.scene);
  const {focus, size} = lightHandles(s, circle, points, coords.scale)!;
  const shifted = moveHandle(
    a,
    {id: "sphere", part: "lightFocus"},
    ["sphere"],
    focus,
    {x: focus.x + size * 0.119, y: focus.y},
    true,
    0,
  );
  const dial = dialsFor(source, ["sphere"]);
  assert.equal(dial.numbers.find((k) => k.name === "명암 X %")!.set(45), shifted);
  assert.equal(readLights(readSource(shifted)).get("glow")!.x, 0.45);
  assert.equal(dial.switches.find((k) => k.name === "구형 명암")!.set(false), setLight(s, "glow", undefined));
  const changed = moveHandle(
    a,
    {id: "sphere", part: "radius"},
    ["sphere"],
    focus,
    {x: points.O.x + coords.scale * 2.1, y: points.O.y},
    false,
    0,
  );
  assert.equal(changed, source.replace("@let: radius = 3", "@let: radius = 2.1"));
  assert.equal(view(changed).scene.warnings.length, 0);
});
test("a projected label keeps its parametric position and one additive offset across repeated drags", () => {
  const a = translate(source, ["S"], {x: 0.2, y: 0});
  const b = translate(a, ["S"], {x: -0.1, y: -0.25});
  assert.equal(b, translate(source, ["S"], {x: 0.1, y: -0.25}));
  assert.equal(translate(b, ["S"], {x: -0.1, y: 0.25}), source);
  assert(view(b).inspection.labels.S.x > view(source).inspection.labels.S.x);
});
