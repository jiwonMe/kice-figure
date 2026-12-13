import assert from "node:assert/strict";
import test from "node:test";
import {DOMParser} from "@xmldom/xmldom";
import {textMetrics} from "vega";
import {compileFigure, renderSVG} from "../../src/index.js";

test("an anchored formula paints its scripts at independent baselines without tracking past the final letter", async () => {
  const previous = textMetrics.width;
  textMetrics.width = (item, text) => Array.from(text).length * (item.fontSize ?? 11) / 2;
  try {
    const figure = compileFigure({figureVersion: 1, page: {width: 160, height: 60}, marks: [{
      type: "text", encode: {update: {
        x: {value: 100}, y: {value: 30}, text: {value: "H_{2}O"}, align: {value: "right"}, fontSize: {value: 20},
        description: {value: "물의 화학식"}
      }}
    }]});
    const doc = new DOMParser().parseFromString(await renderSVG(figure), "image/svg+xml");
    const label = Array.from(doc.getElementsByTagName("g")).find(g => g.getAttribute("aria-label") === "물의 화학식");
    assert.ok(label);
    assert.match(label.getAttribute("transform")!, /translate\(100,30\) scale\(0.92,1\)/);
    const runs = Array.from(label.children);
    assert.deepEqual(runs.map(r => [r.localName, r.textContent]), [["text", "H"], ["text", "2"], ["text", "O"]]);
    assert.deepEqual(runs.map(r => Number(r.getAttribute("x"))), [-26.168, -16.768, -10]);
    assert.equal(runs[1].getAttribute("font-size"), "14.4px");
    assert.ok(Number(runs[1].getAttribute("y")) > Number(runs[0].getAttribute("y")));
    assert.equal(runs[2].getAttribute("y"), runs[0].getAttribute("y"));
  } finally {
    textMetrics.width = previous;
  }
});
