import {length} from "../coordinates.js";
import {observe} from "../relations/geometry.js";
import {readSource} from "../source.js";
import {attachPoint, type LinkQuery, type Attachment} from "./link.js";

/** Worker only. Index order follows ClassGeo (it can depend on the order
 * of the two paths). Never assume the closest root has index zero. */
export function verifiedLinks(dsl: string, q: LinkQuery) {
  const s = readSource(dsl),
    matches: Attachment[] = [];
  const get = (link: Attachment) => {
    try {
      const p = observe(readSource(attachPoint(s, q.id, link)), [q.id])([])?.get(q.id);
      if (p && Number.isFinite(p.x + p.y)) return p;
    } catch {
      // Unsupported constructors and singular pairs simply have no link.
    }
  };
  const include = (link: Attachment) => {
    const p = get(link);
    if (p && length(q.at, p) <= q.tolerance) matches.push(link);
    return p;
  };
  for (const paths of q.pairs) {
    const seen: (typeof q.at)[] = [];
    const start = matches.length;
    for (let index = 0; index < 20; index++) {
      const p = include({kind: "Intersect", paths, index});
      if (!p || matches.length > start || seen.some((v) => length(p, v) < 1e-9)) break;
      seen.push(p);
    }
  }
  for (const {id, t} of q.paths) include({kind: "PointOnPath", paths: [id], t});
  if (q.detach) include({kind: "FreePoint", paths: [], at: q.at});
  return matches;
}
