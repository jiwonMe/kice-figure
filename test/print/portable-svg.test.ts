import assert from "node:assert/strict";
import {spawnSync} from "node:child_process";
import {readFileSync} from "node:fs";
import test from "node:test";
import {Resvg} from "@resvg/resvg-js";
import {DOMParser} from "@xmldom/xmldom";
import {portableSVG, renderPortableSVG} from "../../src/print/portable-svg.js";

const frame = (body: string) => `<svg xmlns="http://www.w3.org/2000/svg" width="160" height="50">${body}</svg>`;
const noFonts = {font: {loadSystemFonts: false}};
const portablePixels = (svg: string) => new Resvg(svg, noFonts).render().pixels;
const systemFace = spawnSync("fc-match", ["-f", "%{family[0]}\t%{file}", "sans-serif:charset=0041"], {encoding: "utf8"});
const [family, file] = (systemFace.stdout ?? "").trim().split("\t");
const fontTest = {skip: !file && "fontconfig and a local outline font are needed"};

test("existing vector geometry and hidden measurement labels require no fonts", () => {
  const geometry = '<path id="kice-outline-0" d="M0 0h6v6z"/>';
  const input = frame(geometry);
  assert.equal(portableSVG(input), input);
  const hidden = frame(geometry + '<g opacity="0"><text font-family="Missing">가나다</text></g>' +
    '<text style="display:none">측정용</text><text visibility="hidden">안 보임</text>');
  const result = portableSVG(hidden, ["does-not-exist.ttf"]);
  assert.doesNotMatch(result, /<text|가나다|측정용|안 보임/);
  assert.match(result, /id="kice-outline-0"/);
  assert.ok(portablePixels(result).equals(portablePixels(input)));
});

test("export preserves label metadata, nested paint and advances while removing viewer font dependencies", fontTest, () => {
  const input = frame(`<title>Example</title><g font-family="${family}" transform="translate(3,2)">
    <rect width="100" height="36" fill="white"/>
    <text id="label" x="15" y="23" opacity="0.6" transform="rotate(-2)"
      aria-label="Mixed label" font-size="18" fill="#223344">A<tspan dy="3" fill="blue">2</tspan></text>
    <text x="85" y="20" visibility="hidden">A<tspan visibility="visible">B</tspan></text>
    <text x="1000" y="20">Offscreen</text>
  </g>`);
  const {svg, rendered, fonts} = renderPortableSVG(input, [file]);
  const doc = new DOMParser().parseFromString(svg, "image/svg+xml");
  assert.equal(doc.getElementsByTagName("text").length, 0);
  assert.equal(doc.getElementsByTagName("image").length, 0);
  const label = doc.getElementById("label")!;
  assert.equal(label.getAttribute("aria-label"), "Mixed label");
  assert.equal(label.getAttribute("role"), "img");
  assert.ok(label.getElementsByTagName("path").length);
  assert.equal(doc.getElementsByTagName("title")[0].textContent, "Example");
  assert.match(svg, /aria-label="Offscreen"/);
  assert.ok(fonts.some(face => face.verifiedGraphemes >= 5));
  assert.ok(portablePixels(svg).equals(rendered.pixels));
  assert.ok(portablePixels(svg).equals(new Resvg(input, {font: {loadSystemFonts: false, fontFiles: [file]}}).render().pixels));
  assert.ok(!portablePixels(input).equals(rendered.pixels));
});

test("a filter on text remains attached to its visible outlines", fontTest, () => {
  const source = frame(`<defs><filter id="blur"><feGaussianBlur stdDeviation="1"/></filter></defs>
    <text font-family="${family}" x="2" y="32" filter="url(#blur)">ABC</text>`);
  const svg = portableSVG(source, [file]);
  assert.match(svg, /filter="url\(#blur\)"/);
  const clear = svg.replace('filter="url(#blur)"', "");
  assert.ok(!portablePixels(clear).equals(portablePixels(svg)));
});

test("an unavailable named face or an uncovered glyph fails explicitly", fontTest, () => {
  assert.throws(() => portableSVG(frame('<text font-family="KICE nonexistent family">A</text>'), [file]), /No matching named font/);
  assert.throws(() => portableSVG(frame(`<text font-family="${family}">&#x10FFFF;</text>`), [file]), /No declared face covers/);
});

test("the shipped geography figure paints its Korean legend and category labels without installed fonts", () => {
  const figure = new URL("../examples/portable/2027-JUN-segyeji-Q05-F01.svg",
    import.meta.resolve("kice-figure/schema/figure-v1.schema.json"));
  const svg = readFileSync(figure, "utf8");
  const doc = new DOMParser().parseFromString(svg, "image/svg+xml");
  assert.equal(doc.getElementsByTagName("text").length, 0);
  const groups = Array.from(doc.getElementsByTagName("g"));
  const baseline = portablePixels(svg);
  for (const name of ["컴퓨터 및 전자 제품", "화학 제품", "기타 운송 장비", "석유 및 석탄 제품", "자동차 및 부품", "기타",
    "(가)", "(나)", "(다)", "(라)"]) {
    const labels = groups.filter(group => group.getAttribute("aria-label") === name);
    assert.equal(labels.length, 1, name);
    const [label] = labels;
    assert.ok(label.getElementsByTagName("path").length, name);
    label.setAttribute("display", "none");
    assert.ok(!portablePixels(doc.toString()).equals(baseline), `label "${name}" must contribute visible pixels`);
    label.removeAttribute("display");
  }
});
