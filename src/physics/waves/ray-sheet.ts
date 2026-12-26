import { t } from "../../i18n/index.js";
import type {Path} from "../../workspace/figure-path.js";
import type {RayDiagramMark} from "./ray-types.js";
import {rayLayout} from "./ray-geometry.js";
import {rayHeads} from "./ray-edit.js";
import {scienceSheet} from "../../science-edit.js";
import type {Sheet} from "../../workspace/sheet.js";

export function rayNodeSheet(m: RayDiagramMark, base: Path): Sheet {
  const layout = rayLayout(m);
  const rows = layout.positions.map(({node: n, p}) => ({
    id: n.id,
    surface: "on" in n ? n.on : "",
    x: p.x,
    y: p.y,
    at: "on" in n ? n.at : undefined,
    dot: n.dot,
    text: n.label?.text,
  }));
  const sheet = scienceSheet(rows, base, [
    {key: "id", name: "지점", locked: true},
    {key: "surface", name: "경계", locked: true},
    {key: "x", name: "X", numeric: true},
    {key: "y", name: "Y", numeric: true},
    {key: "at", name: "비율·각도", numeric: true, optional: true},
    {key: "dot", name: "점 크기", numeric: true, optional: true},
    {key: "text", name: "표기", optional: true},
  ]);
  return {
    ...sheet,
    write(at, matrix) {
      const values = sheet.write(at, matrix)[0][1] as typeof rows;
      const nodes = structuredClone(m.nodes);
      nodes.forEach((n, i) => {
        const r = values[i];
        if ("on" in n) {
          if (r.x !== rows[i].x || r.y !== rows[i].y) throw Error(t('경계 위의 점은 비율이나 각도로 이동하세요.'));
          if (r.at === undefined) throw Error(t('경계 위의 위치를 입력하세요.'));
          n.at = r.at;
        } else {
          if (r.at !== undefined) throw Error(t('자유점은 X, Y로 이동하세요.'));
          n.x = r.x;
          n.y = r.y;
        }
        if (r.dot !== undefined && r.dot <= 0) throw Error(t('점 크기는 양수입니다.'));
        if (r.dot) n.dot = r.dot;
        else delete n.dot;
        if (r.text) n.label = {...n.label, text: r.text};
        else delete n.label;
      });
      rayLayout({...m, nodes});
      return [[[...base, "nodes"], nodes]];
    },
  };
}
export function rayLegSheet(m: RayDiagramMark, base: Path): Sheet {
  const rows = m.rays.flatMap((r) =>
    rayHeads(r).map((head, i) => ({id: r.id, from: r.via[i], to: r.via[i + 1], head})),
  );
  const sheet = scienceSheet(rows, base, [
    {key: "id", name: "광선", locked: true},
    {key: "from", name: "시작", locked: true},
    {key: "to", name: "끝", locked: true},
    {key: "head", name: "화살촉", numeric: true},
  ]);
  return {
    ...sheet,
    write(at, matrix) {
      const values = sheet.write(at, matrix)[0][1] as typeof rows;
      let pos = 0;
      const rays = m.rays.map((r) => {
        const heads = rayHeads(r),
          before = pos;
        for (let i = 0; i < heads.length; i++) {
          const v = values[pos++].head;
          if (v < 0 || v > 1) throw Error(t('화살촉의 위치는 0에서 1 사이입니다.'));
          heads[i] = v;
        }
        return heads.some((v, i) => v !== rows[before + i].head) ? {...r, heads} : r;
      });
      return [[[...base, "rays"], rays]];
    },
  };
}
