import {registerPrintFormula} from "#kicedraw-engine";
import packed from "./print/upmath.json" with {type: "json"};

// Resolve print examples in the same ClassGeo instance used for inspection,
// motion and export. Unknown formulas still use the normal Upmath loader.
for (const [formula, {viewBox, ink}] of Object.entries(packed.formulas)) {
  const defs = new Map<number, string>();
  const drawing: string[] = [];
  for (const [index, x, y] of ink) {
    const path = packed.paths[Number(index)];
    if (x == null) drawing.push('<path d="' + path + '"/>');
    else {
      const id = "g" + index;
      defs.set(Number(index), '<path id="' + id + '" d="' + path + '"/>');
      drawing.push('<use href="#' + id + '" x="' + x + '" y="' + y + '"/>');
    }
  }
  registerPrintFormula(
    formula,
    '<svg viewBox="' + viewBox + '"><defs>' + [...defs.values()].join("") + "</defs>" + drawing.join("") + "</svg>",
  );
}

export * from "#kicedraw-engine";
