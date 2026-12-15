import {portraitPaths} from "./render.js";
import {presenterLayout} from "./geometry.js";
import type {ExamPresenterMark as Presenter} from "./types.js";

function escape(value: string) {
  return value.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll('"', "&quot;").replaceAll(">", "&gt;");
}

/** A standalone transparent, font-free illustration. No page, guides,
 * external resources or annotations are included in the copied artwork. */
export function portraitSVG(m: Presenter) {
  const {source: s, mirrored, width, height} = presenterLayout(m);
  const defs: string[] = [];
  const paths = portraitPaths(m)
    .map(({part, d, fill, opacity}, i) => {
      let paint = typeof fill === "string" ? fill : "";
      if (typeof fill !== "string") {
        // IDs must be unique across both <defs> and <path>. A self-reference
        // silently removes the shirt pattern in some standalone SVG renderers.
        const id = "gradient-" + i;
        const stops = fill.stops.map((v) => `<stop offset="${v.offset}" stop-color="${v.color}"/>`).join("");
        defs.push(`<linearGradient id="${id}" x1="0" y1="0" x2="${fill.x2}" y2="${fill.y2}">${stops}</linearGradient>`);
        paint = `url(#${id})`;
      }
      return `<path id="${part}-${i}" fill="${escape(paint)}"${opacity === undefined ? "" : ` opacity="${opacity}"`} d="${d}"/>`;
    })
    .join("\n");
  const reflection = mirrored ? ` transform="translate(${s.width} 0) scale(-1 1)"` : "";
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${+width.toFixed(5)}" height="${height}" viewBox="0 0 ${s.width} ${s.height}">\n<title>${escape(s.title)}</title>\n${defs.length ? "<defs>" + defs.join("") + "</defs>\n" : ""}<g${reflection}>\n${paths}\n</g></svg>\n`;
}
