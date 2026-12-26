import { t } from "../i18n/index.js";
import {chooseBranch, branchSpec, type Branches} from "../math/branches/edit.js";
import {readSource, setFields} from "../math/source.js";
import {check, number, text, entries} from "./math-contract.js";

export type Locations = ReadonlyMap<string, Branches>;
export function describeLocation(b: Branches) {
  const current = b.options.findIndex((q) => q.index === b.current) + 1;
  const options = b.options.flatMap((q, i) =>
    q.blocked
      ? []
      : [
          {
            number: i + 1,
            world: [Number(q.x.toFixed(8)), Number(q.y.toFixed(8))] as [number, number],
            ...(q.peer && {swap: q.peer}),
          },
        ],
  );
  const unavailable = b.options.flatMap((q, i) => (q.blocked ? [i + 1] : []));
  return {label: b.label, current, options, ...(unavailable.length && {unavailable})};
}

export const locationGuide =
  "Use locations to switch a selected point to another intersection or tangency. Map its ID to the one-based number from mathControls.location.options. For an occupied site use {number,swap} exactly as listed, once for the pair. Do not edit index in rows. If unavailable, explain and leave unchanged.";

/** Source indices can differ from the one-based numbers on the canvas.
 * Only the worker's verification for this exact sheet can translate them. */
export function editLocations(dsl: string, raw: unknown, known?: Locations) {
  const used = new Set<string>();
  const changes = entries(raw);
  if (!changes.length) throw Error(t('위치를 바꿀 작도점을 지정하세요.'));
  for (const [id, value] of changes) {
    const s = readSource(dsl);
    const row = s.byId.get(id);
    const b = known?.get(id);
    if (!b || !row || branchSpec(row)?.current !== b.current)
      throw Error(t('{0}의 위치 후보를 확인할 수 없습니다. 도판에서 해당 점을 다시 선택하세요.', id));
    let n: number, peer: string | undefined;
    if (typeof value === "number") n = number(value);
    else {
      check(value, ["number", "swap"], t('위치 선택'));
      n = number(value.number);
      if (value.swap !== undefined) peer = text(value.swap);
    }
    const site = b.options[n - 1];
    if (!Number.isInteger(n) || n < 1 || !site) throw Error(t('{0}의 {1} 번호를 확인하세요.', id, b.label));
    if (site.blocked) throw Error(t('{0}의 {1}번 위치에서는 연결된 작도를 완성할 수 없습니다.', id, n));
    if (site.peer !== peer)
      throw Error(
        site.peer
          ? t('{0}와 {1}의 위치를 맞바꾸도록 지정하세요.', id, site.peer)
          : t('빈 위치 또는 현재 위치에는 맞바꿀 점을 지정할 수 없습니다.'),
      );
    if (used.has(id) || (peer && used.has(peer))) throw Error(t('두 점을 맞바꿀 때는 한 쌍을 한 번만 지정하세요.'));
    used.add(id);
    if (peer) used.add(peer);
    dsl = chooseBranch(s, id, site.index, peer);
    const label = s.notes.get(id);
    if (label && site.placement) dsl = setFields(dsl, label.id, site.placement);
  }
  return dsl;
}

export function locationExample(task: string, ids: string[], known?: Locations) {
  if (
    !known?.size ||
    !/맞바|자리.{0,6}바|(?:번|[0-9])\s*째|\d\s*번|(?:다른|반대|위쪽|아래|오른|왼|첫째|둘째|셋째).{0,5}(?:교점|접점|해|위치|점근선)|(?:교점|접점|점근선).{0,4}(?:전환|선택|바꿔)|(?:other|switch|select|left|right|upper|lower).{0,8}(?:intersection|tangen|root)|swap|branch/i.test(
      task,
    )
  )
    return;
  const words: string[] = task.match(/[A-Za-z_]\w*/g) ?? [];
  const order = (id: string) => {
    const index = words.indexOf(id);
    return index < 0 ? Infinity : index;
  };
  const requested = task.match(/(\d+|첫|두|세|네|다섯|여섯|일곱|여덟|아홉|열)\s*(?:번|째)/)?.[1];
  const n =
    requested &&
    (Number(requested) ||
      ["", "첫", "두", "세", "네", "다섯", "여섯", "일곱", "여덟", "아홉", "열"].indexOf(requested));
  for (const id of [...ids].sort((a, b) => order(a) - order(b))) {
    const b = known.get(id);
    if (!b) continue;
    const {options, current} = describeLocation(b);
    const choices = options.filter((q) => q.number !== current);
    const direction = /왼쪽|왼편|left/i.test(task) ? -1 : /오른쪽|오른편|right/i.test(task) ? 1 : 0;
    const vertical = /아래|하단|lower/i.test(task) ? -1 : /위쪽|윗|상단|upper/i.test(task) ? 1 : 0;
    const site = n
      ? choices.find((q) => q.number === n)
      : (choices.find((q) => q.swap && words.includes(q.swap)) ??
        (direction || vertical
          ? [...options].sort((a, b) => direction * (b.world[0] - a.world[0]) + vertical * (b.world[1] - a.world[1]))[0]
          : (choices.find((q) => !q.swap) ?? choices[0])));
    if (!site || site.number === current) return null;
    return {locations: {[id]: site.swap ? {number: site.number, swap: site.swap} : site.number}};
  }
}
