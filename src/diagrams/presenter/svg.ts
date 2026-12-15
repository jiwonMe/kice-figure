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
        if (fill.gradient === "radial") {
          // As in Vega, crop a square brush to the panel. Otherwise SVG
          // stretches a round highlight into an ellipse on wide lecterns.
          defs.push(
            `<radialGradient id="${id}-light" cx="${fill.x2}" cy="${fill.y2}" r="${fill.r2}">${stops}</radialGradient>`,
            `<pattern id="${id}" viewBox="0 0 1 1" width="100%" height="100%" preserveAspectRatio="xMidYMid slice"><rect width="1" height="1" fill="url(#${id}-light)"/></pattern>`,
          );
        } else {
          defs.push(
            `<linearGradient id="${id}" x1="0" y1="0" x2="${fill.x2}" y2="${fill.y2}">${stops}</linearGradient>`,
          );
        }
        paint = `url(#${id})`;
      }
      return `<path id="${part}-${i}" fill="${escape(paint)}"${opacity === undefined ? "" : ` opacity="${opacity}"`} d="${d}"/>`;
    })
    .join("\n");
  const reflection = mirrored ? ` transform="translate(${s.width} 0) scale(-1 1)"` : "";
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${+width.toFixed(5)}" height="${height}" viewBox="0 0 ${s.width} ${s.height}">\n<title>${escape(s.title)}</title>\n${defs.length ? "<defs>" + defs.join("") + "</defs>\n" : ""}<g${reflection}>\n${paths}\n</g></svg>\n`;
}
