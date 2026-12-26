import type {DiagramAnnotation, DiagramPoint} from "../graphics/diagram-types.js";
import {DiagramPainter} from "../graphics/diagram.js";

export const sugarNames = {
  glucose: "포도당", galactose: "갈락토스", mannose: "만노스", fructose: "과당",
  nAcetylglucosamine: "N-아세틸글루코사민", nAcetylmuramicAcid: "N-아세틸뮤람산 (R)",
  ribose: "리보오스", deoxyribose: "디옥시리보오스",
} as const;

/** D sugars. The ring can be turned over to show alternate units of a beta-linked polymer. */
export interface HaworthMark extends DiagramPoint {
  type: "haworth";
  name?: string;
  sugar: keyof typeof sugarNames;
  anomer: "alpha" | "beta";
  radius: number;
  inverted?: boolean;
  hydrogens?: boolean;
  carbons?: boolean;
  numbers?: "all" | "ends" | "none" | "prime";
  /** Omit a hydroxyl to connect another residue at the returned attachment position. */
  openSites?: number[];
  emphasize?: number[];
  accent?: string;
  fontSize?: number;
  strokeWidth?: number;
  annotations?: DiagramAnnotation[];
}

export function hydroxylSites(sugar: HaworthMark["sugar"]) {
  if (sugar === "fructose") return [1, 2, 3, 4, 6];
  if (sugar === "ribose") return [1, 2, 3, 5];
  if (sugar === "deoxyribose") return [1, 3, 5];
  if (sugar === "nAcetylmuramicAcid") return [1, 4, 6];
  if (sugar === "nAcetylglucosamine") return [1, 3, 4, 6];
  return [1, 2, 3, 4, 6];
}

type Substituent = {site: number; text: string; above: boolean; anchor: DiagramPoint; point: DiagramPoint};
export function haworthLayout(m: HaworthMark) {
  const r = m.radius, fs = m.fontSize ?? r * 0.19, turn = m.inverted ? -1 : 1;
  const fructose = m.sugar === "fructose";
  const pentose = m.sugar === "ribose" || m.sugar === "deoxyribose";
  const furanose = fructose || pentose;
  const scale = (x: number, y: number) => ({x: x * r, y: y * r * turn});
  const ring = furanose
    ? [scale(1,-0.08), scale(0.49,0.55), scale(-0.49,0.55), scale(-1,-0.08), scale(0,-0.62)]
    : [scale(1,0), scale(0.48,0.57), scale(-0.48,0.57), scale(-1,0), scale(-0.48,-0.57), scale(0.48,-0.57)];
  const sites = fructose ? [5,4,3,2,0] : pentose ? [1,2,3,4,0] : [1,2,3,4,5,0];
  const valid = hydroxylSites(m.sugar);
  for (const i of m.openSites ?? []) {
    if (!valid.includes(i)) throw new RangeError("No hydroxyl at carbon " + i + " of " + m.sugar);
  }
  const branches: Substituent[] = [];
  const anchors = new Map<number, DiagramPoint>();
  for (const [j, site] of sites.entries()) {
    if (!site) continue;
    const anchor = ring[j];
    anchors.set(site, anchor);
    const attach = (text: string, above: boolean, carbon = site) => {
      const up = above !== !!m.inverted;
      if (text === "H" && m.hydrogens === false) return;
      const point = {x: anchor.x, y: anchor.y + (up ? -1 : 1) * r * 0.40};
      if (carbon !== site) {
        anchors.set(carbon, point);
        if (m.openSites?.includes(carbon)) text = "CH₂";
      } else if (m.openSites?.includes(site) && text === "OH") return;
      branches.push({site: carbon, text, above: up, anchor, point});
    };
    const high = m.anomer === "beta";
    if (fructose && site === 2) {
      attach("OH", !high); attach("HOCH₂", high, 1);
    } else if (site === (pentose ? 4 : 5)) {
      attach(pentose ? "HOCH₂" : "CH₂OH", !fructose, site + 1);
      attach("H", fructose);
    } else {
      const above = site === 1 ? high : site === 2 ? m.sugar === "mannose"
        : site === 3 ? !furanose : fructose || m.sugar === "galactose";
      const muramic = m.sugar === "nAcetylmuramicAcid";
      const group = site === 3 && muramic ? "R" : site !== 2 ? "OH" : m.sugar === "deoxyribose" ? "H"
        : m.sugar === "nAcetylglucosamine" || muramic ? "NH" : "OH";
      attach(group, above); attach("H", !above);
    }
  }
  return {ring, sites, anchors, branches, fs, r, fructose, pentose};
}

export function haworth(m: HaworthMark) {
  const {ring, sites, anchors, branches, fs, r, fructose, pentose} = haworthLayout(m);
  const sw = m.strokeWidth ?? r * 0.014, p = new DiagramPainter(sw);
  const color = (site: number) => m.emphasize?.includes(site) ? m.accent ?? "#1856b4" : "black";
  const text = (q: DiagramPoint, s: string, fill = "black", size = fs) =>
    p.text(q.x, q.y, s, {fontSize: size, fill});
  function line(a: DiagramPoint, b: DiagramPoint, first = 0, last = 0, width = sw) {
    const dx = b.x - a.x, dy = b.y - a.y, len = Math.hypot(dx, dy);
    if (len <= first + last) return;
    p.line(a.x + dx * first / len, a.y + dy * first / len, b.x - dx * last / len, b.y - dy * last / len, width);
  }
  const cut = (j: number) => !sites[j] || m.carbons ? fs * 0.59 : 0;
  for (const [j, q] of ring.entries()) {
    const next = (j + 1) % ring.length;
    const front = q.y > 0 && ring[next].y > 0;
    line(q, ring[next], cut(j), cut(next), front ? sw * 1.85 : sw);
    if (!sites[j]) text(q, "O");
    else if (m.carbons) text(q, "C", color(sites[j]));
  }
  for (const {site, anchor: a, point: q, above, text: s} of branches) {
    line(a, q, m.carbons ? fs * 0.54 : 0, fs * 0.56);
    const shift = s === "CH₂OH" ? 0.94 : s === "HOCH₂" ? -0.87 : 0;
    const fill = s === "H" && !(m.sugar === "deoxyribose" && site === 2 && above === !!m.inverted)
      ? "black" : color(site);
    text({x: q.x + fs * shift, y: q.y}, s, fill);
    if (s === "NH") {
      const dir = above ? -1 : 1;
      const c = {x:q.x, y:q.y + dir * r * 0.42}, o = {x:c.x + r * 0.47, y:c.y};
      const methyl = {x:c.x, y:c.y + dir * r * 0.42};
      line(q, c, fs*0.54, fs*0.54); line(c, methyl, fs*0.54, fs*0.54);
      text(c, "C", fill); text(o, "O", fill); text(methyl, "CH₃", fill);
      for (const d of [-1,1]) {
        const y = c.y + d * fs * 0.093;
        line({...c,y},{...o,y},fs*0.48,fs*0.50);
      }
    }
  }
  const mode = m.numbers ?? "none";
  for (const [site, a] of anchors) {
    if (mode === "none" || (mode === "ends" && ![fructose ? 2 : 1, pentose ? 3 : fructose ? 5 : 4].includes(site))) continue;
    const outer = sites.includes(site) && Math.abs(a.x) > 0.9 * r;
    const end = !sites.includes(site);
    const side = end ? ((fructose && site === 1) || pentose ? 1 : -1)
      : outer ? Math.sign(a.x) : -Math.sign(a.x);
    const dx = fs * side * (end ? 1.29 : m.carbons ? 0.92 : 0.60);
    const other = branches.find(b => b.anchor === a);
    const shift = m.openSites?.includes(site) ? (other?.above ? -1 : 1) * fs * .64 : 0;
    const dy = outer ? shift : end ? -fs * 0.44 : (a.y > 0 ? -1 : 1) * fs * 0.62;
    text({x:a.x + dx, y:a.y + dy}, String(site) + (mode === "prime" ? "′" : ""), "#505050", fs * 0.75);
  }
  p.annotate(m.annotations);
  return p.group(m);
}
