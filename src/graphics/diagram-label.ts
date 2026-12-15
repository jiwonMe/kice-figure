import {mixedCaption} from "./mixed-caption.js";
import {fractionsInLabel} from "../print/label-format.js";
import {bindText} from "../print/text-source.js";
import type {DiagramPainter} from "./diagram.js";
import type {DiagramPoint} from "./diagram-types.js";
import {diagramText} from "./diagram-text.js";
import {printLabelWidth} from "../print/typography.js";

export interface OffsetLabel {
  text: string;
  dx?: number;
  dy?: number;
  fontSize?: number;
  /** Align the lines within the block while its centre follows the attachment. */
  align?: "left" | "center" | "right";
  font?: string;
  fill?: string;
  /** Size of a formula, parenthesized unit or quantity in a Korean label. */
  mathSize?: number;
  leading?: number;
  /** Optional height of empty lines, e.g. separation between vertical words. */
  emptyLineHeight?: number;
  box?: {width: number; height: number; corner?: number};
  /** Circular enclosure for printed identifiers, independent of glyph support. */
  circle?: number;
  leader?: boolean;
  /** First leg of an orthogonal leader. Falls back to the near edge if the label overlaps that leg. */
  leaderPath?: "xFirst" | "yFirst";
  /** Gap between the attachment and the start of an elbow. */
  leaderGap?: number;
  /** One-based line to reach from the side of a multiline caption. */
  leaderLine?: number;
  /** White backing over grid lines, measured from the editable text. */
  knockout?: boolean;
  haloWidth?: number;
}
function parts(line: string, fs: number, mathSize?: number) {
  if (!mathSize) return;
  const formula = /^(.+\([^)]*,)\s*(\p{Script=Hangul}+)\)$/u.exec(line);
  if (formula) {
    const left = printLabelWidth(formula[1], mathSize),
      right = printLabelWidth(formula[2], fs);
    const close = printLabelWidth(")", mathSize);
    return {
      body: formula[1],
      symbol: formula[2],
      left,
      right,
      width: left + fs * 0.45 + right + close,
      close,
      prefix: true,
    };
  }
  // A single editable caption can have a formula and unit around the words.
  const titled = /^([^\p{Script=Hangul}]+?)(\p{Script=Hangul}+(?:\s+\p{Script=Hangul}+)*)(\([^)]+\))$/u.exec(line);
  if (titled) {
    const left = printLabelWidth(titled[1], mathSize),
      right = printLabelWidth(titled[2], fs),
      close = printLabelWidth(titled[3], mathSize);
    return {
      body: titled[1],
      symbol: titled[2],
      left,
      right,
      close,
      suffix: titled[3],
      width: left + right + close,
      prefix: true,
    };
  }
  const parenthetical = /^(\p{Script=Hangul}+(?:\s+\p{Script=Hangul}+)*)(\([^)]+\))$/u.exec(line);
  if (parenthetical) {
    const left = printLabelWidth(parenthetical[1], fs),
      right = printLabelWidth(parenthetical[2], mathSize);
    return {body: parenthetical[1], symbol: parenthetical[2], left, right, width: left + right};
  }
  const prefix =
    /^(\*?[A-Za-z]\*?(?:_\d+)?(?:\(\*?(?:g|s|l|aq)\*?\))?)(\s*)(\p{Script=Hangul}+(?: \p{Script=Hangul}+)*)$/u.exec(
      line,
    );
  if (prefix) {
    const left = printLabelWidth(prefix[1], mathSize),
      right = printLabelWidth(prefix[3], fs);
    return {
      body: prefix[1],
      symbol: prefix[3],
      left,
      right,
      width: left + right + (prefix[2] ? fs * 0.4 : 0),
      prefix: true,
    };
  }
  const quantity = /^([+−-]?[\d,.]+)(\p{Script=Hangul}+)$/u.exec(line) ?? /^([A-Z](?:_\d+)?)(기)$/u.exec(line);
  if (quantity) {
    const left = printLabelWidth(quantity[1], mathSize),
      right = printLabelWidth(quantity[2], fs);
    return {body: quantity[1], symbol: quantity[2], left, right, width: left + right, prefix: true};
  }
  const match = /^(.*\p{Script=Hangul})\s+([^\s\p{Script=Hangul}]+)$/u.exec(line);
  if (!match && /\p{Script=Hangul}/u.test(line)) return;
  const body = match?.[1] ?? "",
    symbol = match?.[2] ?? line;
  const left = printLabelWidth(body, fs),
    right = printLabelWidth(symbol, mathSize);
  return {body, symbol, left, right, width: left + right + (body ? fs * 0.46 : 0)};
}
export function labelLines(label: OffsetLabel, size: number) {
  const lines = label.text.split("\n"),
    leading = label.leading ?? size * 1.24;
  const step = (i: number) => (lines[i] === "" ? (label.emptyLineHeight ?? leading) : leading);
  let advance = 0;
  const positions = lines.map((_, i) => {
    if (i) advance += (step(i - 1) + step(i)) / 2;
    return advance;
  });
  return {lines, advance, offsets: positions.map((a) => a - advance / 2)};
}
export function labelBox(label: OffsetLabel, at: DiagramPoint, fs: number, dx = 0, dy = 0) {
  const size = label.fontSize ?? fs,
    {lines, advance} = labelLines(label, size);
  const x = at.x + (label.dx ?? dx),
    y = at.y + (label.dy ?? dy);
  const width =
    label.box?.width ??
    Math.max(
      size * 0.6,
      ...lines.map(
        (line) =>
          mixedCaption(line, size, label.mathSize)?.width ??
          parts(line, size, label.mathSize)?.width ??
          printLabelWidth(line.replace(/\\vec\{([^}]+)\}/g, "$1").replace(fractionsInLabel(), "$1  "), size),
      ),
    ) + 4;
  const height = label.box?.height ?? Math.max(size, label.mathSize ?? 0) * 1.19 + advance;
  const diameter = (label.circle ?? 0) * 2;
  return {x, y, width: Math.max(width, diameter), height: Math.max(height, diameter), size, dx: x - at.x, dy: y - at.y};
}

export function labelElbow(
  at: DiagramPoint,
  box: ReturnType<typeof labelBox>,
  first: "xFirst" | "yFirst",
  surface = 0,
) {
  const {x, y, width, height, dx, dy} = box;
  const u = Math.abs(dx) - width / 2 - 2,
    v = Math.abs(dy) - height / 2 - 2;
  const canX = first === "xFirst" && v > 0 && Math.abs(dx) > surface;
  const canY = first === "yFirst" && u > 0 && Math.abs(dy) > surface;
  if (canX)
    return [
      {x: at.x + Math.sign(dx) * surface, y: at.y},
      {x, y: at.y},
      {x, y: at.y + Math.sign(dy) * v},
    ];
  if (canY)
    return [
      {x: at.x, y: at.y + Math.sign(dy) * surface},
      {x: at.x, y},
      {x: at.x + Math.sign(dx) * u, y},
    ];
  if (u > surface)
    return [
      {x: at.x + Math.sign(dx) * surface, y: at.y},
      {x: at.x + Math.sign(dx) * u, y: at.y},
    ];
  if (v > surface)
    return [
      {x: at.x, y: at.y + Math.sign(dy) * surface},
      {x: at.x, y: at.y + Math.sign(dy) * v},
    ];
  return [];
}

/** A short final line can sit well inside the bounding rectangle of the first.
 * Route only through free space. Fall back to the outside if moving a caption
 * would make the vertical stem cross another line of ink. */
export function captionElbow(
  text: OffsetLabel,
  at: DiagramPoint,
  box: ReturnType<typeof labelBox>,
  surface = 0,
) {
  const first = text.leaderPath ?? "yFirst";
  const gap = surface + (text.leaderGap ?? 0);
  if (first === "yFirst" && text.leaderLine && !text.box && !text.circle && !text.knockout) {
    const {lines, offsets} = labelLines(text, box.size);
    const line = text.leaderLine - 1;
    if (lines.length > 1 && lines[line]?.trim()) {
      const side = text.align === "left" ? -1 : text.align === "right" ? 1 : 0;
      const measure = (i: number) => {
        const b = labelBox({...text, text: lines[i], dx: 0, dy: 0}, at, box.size);
        const x = box.x + (side * (box.width - b.width)) / 2;
        const y = box.y + offsets[i];
        return {...b, x, y, dx: x - at.x, dy: y - at.y};
      };
      const target = measure(line);
      const blocked = lines.some((s, i) => {
        if (i === line || !s.trim()) return false;
        const q = measure(i);
        return Math.abs(q.dx) < q.width / 2 + 2 && q.dy * target.dy >= 0 && Math.abs(q.dy) < Math.abs(target.dy);
      });
      if (!blocked && Math.abs(target.dx) > target.width / 2 + 2 && Math.abs(target.dy) > gap)
        return labelElbow(at, target, first, gap);
    }
  }
  return labelElbow(at, box, first, gap);
}

export function offsetLabel(
  p: DiagramPainter,
  text: OffsetLabel | undefined,
  at: DiagramPoint,
  fs: number,
  dx = 0,
  dy = 0,
  surface?: number,
) {
  if (!text?.text) return;
  const b = labelBox(text, at, fs, dx, dy);
  const {x, y, width: w, height: h, size} = b;
  if (text.leader && text.leaderPath) {
    const pts = captionElbow(text, at, b, surface);
    for (let i = 1; i < pts.length; i++) p.line(pts[i - 1].x, pts[i - 1].y, pts[i].x, pts[i].y, 0.9);
  } else if (text.leader) {
    const t =
      1 - Math.min(1, (w / 2 + 2) / Math.max(0.001, Math.abs(b.dx)), (h / 2 + 2) / Math.max(0.001, Math.abs(b.dy)));
    if (surface !== undefined) {
      const len = Math.hypot(b.dx, b.dy);
      if (len * t > surface)
        p.line(at.x + (b.dx * surface) / len, at.y + (b.dy * surface) / len, at.x + b.dx * t, at.y + b.dy * t, 0.94);
    } else if (Math.abs(b.dx) > w / 2 + 3) p.line(at.x, at.y, x - Math.sign(b.dx) * (w / 2 + 3), y, 0.9);
    else if (t > 0) p.line(at.x, at.y, at.x + b.dx * t, at.y + b.dy * t, 0.9);
  }
  if (text.knockout && !text.box && !text.circle) p.rect(x - w / 2, y - h / 2, w, h, 0, "white");
  if (text.box) p.frame(x, y, text.box);
  if (text.circle) p.circle(x, y, text.circle, 0.87, "white");
  const start = p.marks.length;
  const {lines, offsets} = labelLines(text, size);
  const draw = (line: string, cx: number, cy: number, fontSize: number) => {
    if (text.haloWidth || text.font || text.fill)
      p.text(cx, cy, line, {fontSize, font: text.font, fill: text.fill, haloWidth: text.haloWidth});
    else diagramText(p, cx, cy, line, fontSize);
  };
  const side = text.align === "left" ? -1 : text.align === "right" ? 1 : 0;
  const space = text.box ? Math.max(0, w - Math.min(w * 0.24, size * 0.9)) : w - 4;
  lines.forEach((line, i) => {
    const cy = y + offsets[i];
    const mixed = mixedCaption(line, size, text.mathSize);
    if (mixed) {
      const cx = x + (side * (space - mixed.width)) / 2;
      if (mixed.rule) p.line(cx - mixed.width / 2, cy, cx + mixed.width / 2, cy, mixed.rule);
      for (const r of mixed.runs) draw(r.text, cx + r.dx, cy + r.dy, r.fontSize);
      return;
    }
    const run = parts(line, size, text.mathSize);
    const cx = side ? x + (side * (space - (run?.width ?? printLabelWidth(line, size)))) / 2 : x;
    if (!run) return draw(line, cx, cy, size);
    if (run.body) draw(run.body, cx - (run.width - run.left) / 2, cy, run.prefix ? text.mathSize! : size);
    draw(run.symbol, cx + (run.width - run.right) / 2 - (run.close ?? 0), cy, run.prefix ? size : text.mathSize!);
    if (run.close) draw(run.suffix ?? ")", cx + (run.width - run.close) / 2, cy, text.mathSize!);
  });
  bindText(p.marks, start, text, "text", "block");
}
