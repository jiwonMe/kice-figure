import { t as tr } from "./i18n/index.js";
import type {VesselSystemMark} from "./apparatus/vessel-types.js";
import type {PedigreeMark, PedigreeMember} from "./biology/pedigree.js";
import type {Change, Path} from "./workspace/figure-path.js";
import {address, display, type Sheet} from "./workspace/sheet.js";

export function nextId(rows: {id: string}[], prefix: string) {
  const ids = new Set(rows.map((r) => r.id));
  let n = 1;
  while (ids.has(prefix + n)) n++;
  return prefix + n;
}

export function removeMember(mark: PedigreeMark, id: string): PedigreeMark {
  if (mark.members.length <= 1) return mark;
  const members = mark.members.filter((m) => m.id !== id);
  const families = mark.families
    .filter((f) => !f.parents.includes(id))
    .map((f) => ({...f, children: f.children.filter((c) => c !== id)}));
  return {...mark, members, families};
}

export function addMember(mark: PedigreeMark, generation: number, family?: number): PedigreeMark {
  const {members, size, symbols} = mark;
  const generations = [...mark.generations];
  if (generation === generations.length) generations.push(generations.at(-1)! + 3 * size);
  const row = members.filter((m) => m.generation === generation);
  const id = nextId(members, "p");
  const label = nextId(
    members.map((m) => ({id: m.label})),
    "",
  );
  let x = row.length ? Math.max(...row.map((m) => m.x)) + size * 2 : members[0].x;
  const families = structuredClone(mark.families);
  if (family !== undefined) {
    const f = families[family];
    const parents = f.parents.map((key) => members.find((m) => m.id === key)!);
    x = (parents[0].x + parents[1].x) / 2;
    const anchor = x;
    for (let step = 1; row.some((m) => Math.abs(m.x - x) < size * 1.25); step++)
      x = anchor + Math.ceil(step / 2) * (step % 2 ? 2 : -2) * size;
    f.children.push(id);
  }
  const member: PedigreeMember = {id, label, generation, x, symbol: symbols[0].id};
  return {...mark, generations, members: [...members, member], families};
}

export function removeVessel(mark: VesselSystemMark, id: string): VesselSystemMark {
  if (mark.vessels.length <= 1) return mark;
  const next = {...mark, vessels: mark.vessels.filter((v) => v.id !== id)};
  if (mark.links) next.links = mark.links.filter((l) => l.from !== id && l.to !== id);
  if (mark.callouts)
    next.callouts = mark.callouts
      .map((c) => ({...c, targets: c.targets.filter((t) => t.vessel !== id)}))
      .filter((c) => c.targets.length);
  return next;
}

type Column<T> = {key: keyof T; name: string; locked?: boolean; numeric?: boolean; optional?: boolean};

/** Only edit explicit cells. Keep identities and nested configuration intact on paste. */
export function scienceSheet<T extends object>(
  rows: T[],
  path: Path,
  columns: Column<T>[],
  validate?: (next: T[]) => void,
): Sheet {
  const cells = rows.map((row) =>
    columns.map((c) => ({
      value: row[c.key] as number | string | undefined,
      locked: c.locked,
    })),
  );
  return {
    headers: columns.map((c) => c.name),
    rows: cells,
    write({row, col}, matrix) {
      const next = structuredClone(rows);
      matrix.forEach((line, j) =>
        line.forEach((raw, i) => {
          const x = col + i,
            y = row + j,
            cell = cells[y]?.[x],
            column = columns[x];
          if (!cell) throw Error(tr('{0} 범위를 벗어났습니다. 먼저 속성에서 항목을 추가하세요.', address(y, x)));
          if (display(cell.value) === raw) return;
          if (column.locked) throw Error(tr('{0} 식별자는 변경할 수 없습니다.', address(y, x)));
          if (column.optional && !raw) delete next[y][column.key];
          else {
            if (column.numeric && (!raw.trim() || !Number.isFinite(Number(raw))))
              throw Error(tr('{0} 숫자를 입력하세요.', address(y, x)));
            next[y][column.key] = (column.numeric ? Number(raw) : raw) as T[keyof T];
          }
        }),
      );
      validate?.(next);
      return [[path, next]] satisfies Change[];
    },
  };
}
