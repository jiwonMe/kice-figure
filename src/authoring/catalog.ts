import {tokens} from "./math/probability.js";
import {motion} from "./science/motion.js";
import {market} from "./social/market.js";
import type {Subject, Tool} from "./model.js";

export const catalog: readonly Tool[] = [tokens, motion, market];
const index = new Map(catalog.map((t) => [t.id, t]));
export const authorTool = (id: string) => index.get(id);
export function candidates(text: string, subject?: Subject) {
  const q = text
    .normalize("NFKC")
    .replace(/[\s,·–—~_-]+/g, "")
    .toLowerCase();
  return catalog.filter(
    (t) =>
      (!subject || subject === t.subject) &&
      (q.includes(t.id.toLowerCase()) || t.match.test(q) || q.includes(t.title.replace(/\s/g, ""))),
  );
}
