import { useState } from 'react'
import { Plus, Trash2 } from 'lucide-react'
import { Toggle } from '../properties/DialFields'
import { pedigreeLayout, type PedigreeMark, type PedigreeMember, type PedigreeSymbol } from '../../src/biology/pedigree'
import { addMember, nextId, removeMember, scienceSheet } from '../../src/science-edit'
import { Pick, controls, type ScienceProps } from '../properties/ScienceFields'
import { Section } from '../properties/PropertyControls'
import { Spreadsheet } from '../charts/Spreadsheet'

const shapes = { square: '사각형', circle: '원' }
const patterns = { plain: '비움', gray: '회색', hatch: '빗금', grid: '격자' }

export function PedigreeControls(props: ScienceProps<PedigreeMark>) {
  const { mark, base, update, dataTab, focusPart, selectPart } = props
  const { members, families, symbols, generations, legend, size } = mark
  const { num, choose, text, change, set } = controls(props)
  const current = focusPart ?? members[0].id
  const [symbol, editSymbol] = useState('')
  const index = Math.max(
    0,
    members.findIndex((m) => m.id === current),
  )
  const m = members[index],
    loc = ['members', index]
  const position = (m: PedigreeMember) => m.label || m.id
  const title = (s: PedigreeSymbol) => s.title || shapes[s.shape] + ' · ' + patterns[s.pattern]
  const sid = Math.max(
    0,
    symbols.findIndex((s) => s.id === (symbol || m.symbol)),
  )
  const s = symbols[sid],
    style = ['symbols', sid]
  if (dataTab) {
    const sheet = scienceSheet(
      members,
      [...base, 'members'],
      [
        { key: 'id', name: 'ID', locked: true },
        { key: 'label', name: '표기' },
        { key: 'x', name: 'X', numeric: true },
        { key: 'symbol', name: '기호 ID', optional: true },
      ],
      (next) => pedigreeLayout({ ...mark, members: next }),
    )
    const legendSheet = scienceSheet(
      symbols,
      [...base, 'symbols'],
      [
        { key: 'id', name: '기호 ID', locked: true },
        { key: 'title', name: '범례 문구' },
      ],
    )
    return (
      <>
        <Spreadsheet title="구성원" sheet={sheet} update={update} />
        <Spreadsheet title="기호와 범례" sheet={legendSheet} update={update} />
        <p className="science-help px-4">
          기호 ID를 비우면 표기만 남습니다. 세대와 가족 관계는 속성에서 편집합니다.
        </p>
      </>
    )
  }
  function append(row: number, family?: number) {
    const next = addMember(mark, row, family)
    selectPart(next.members.at(-1)!.id, next)
  }
  function assign(id: string) {
    const next = { ...m }
    if (id) next.symbol = id
    else {
      delete next.symbol
      next.label ||= '?'
    }
    editSymbol(id)
    set(loc, next)
  }
  const partners = members.filter(
    (other) =>
      other.generation === m.generation &&
      other.id !== m.id &&
      !families.some((f) => f.parents.includes(m.id) && f.parents.includes(other.id)),
  )
  const attached = families.some((f) => f.parents.includes(m.id) || f.children.includes(m.id))
  return (
    <>
      <Section name="구성원">
        <p className="science-help">
          기호를 좌우로 옮기세요. 왼쪽 세대 번호는 행 높이를, 자녀 사이 가로선은 분기 위치를 조절합니다.
        </p>
        <Pick
          label="구성원 선택"
          value={m.id}
          options={members.map((item) => [item.id, item.generation + 1 + '세대 · ' + position(item)])}
          change={(v) => selectPart(v)}
        />
        {text([...loc, 'label'], '표기')}
        <Pick
          label="기호"
          value={m.symbol ?? ''}
          options={[['', '미지 구성원'], ...symbols.map((item): [string, string] => [item.id, title(item)])]}
          change={assign}
        />
        {num([...loc, 'x'], '가로 위치')}
        {!attached && (
          <Pick
            label="세대"
            value={String(m.generation)}
            options={generations.map((_, i) => [String(i), i + 1 + '세대'])}
            change={(v) => set([...loc, 'generation'], Number(v))}
          />
        )}
        <div className="science-row">
          <button onClick={() => append(m.generation)}>
            <Plus />
            같은 세대
          </button>
          <button onClick={() => append(generations.length)}>
            <Plus />새 세대
          </button>
          <button
            className="remove"
            aria-label="구성원 삭제"
            disabled={members.length <= 1}
            onClick={() => change(removeMember(mark, m.id))}
          >
            <Trash2 />
          </button>
        </div>
      </Section>
      <Section name="가족 관계">
        {partners.length > 0 && (
          <Pick
            label="배우자 연결"
            value=""
            options={[['', '구성원 선택'], ...partners.map((item): [string, string] => [item.id, position(item)])]}
            change={(v) => {
              if (v) set(['families'], [...families, { parents: [m.id, v], children: [] }])
            }}
          />
        )}
        {families.map((f, i) => {
          if (!f.parents.includes(m.id) && !f.children.includes(m.id)) return null
          const parents = f.parents.map((id) => members.find((item) => item.id === id)!)
          const row = parents[0].generation + 1
          const candidates = members.filter(
            (item) =>
              item.generation === row &&
              !families.some((other) => other !== f && other.children.includes(item.id)),
          )
          const family = ['families', i]
          return (
            <Section key={i} name={parents.map(position).join(' × ') + ' · 자녀 ' + f.children.length + '명'}>
              <div className="science-row">
                {candidates.map((item) => {
                  const on = f.children.includes(item.id)
                  return (
                    <button
                      key={item.id}
                      aria-pressed={on}
                      onClick={() =>
                        set(
                          [...family, 'children'],
                          on ? f.children.filter((id) => id !== item.id) : [...f.children, item.id],
                        )
                      }
                    >
                      {position(item)}
                    </button>
                  )
                })}
              </div>
              {candidates.length > 0 && <p className="science-help">자녀로 연결할 구성원을 선택하세요.</p>}
              {f.children.length > 1 && num([...family, 'branch'], '분기 위치', 0.6, 0.1, 0.9, 0.01)}
              <div className="science-row">
                <button onClick={() => append(row, i)}>
                  <Plus />새 자녀
                </button>
                <button
                  className="remove"
                  onClick={() =>
                    set(
                      ['families'],
                      families.filter((_, j) => j !== i),
                    )
                  }
                >
                  연결 해제
                </button>
              </div>
            </Section>
          )
        })}
        {!attached && !partners.length && (
          <p className="science-help">배우자를 연결하려면 같은 세대에 구성원을 추가하세요.</p>
        )}
      </Section>
      <Section name="기호와 범례">
        <Pick
          label="기호 편집"
          value={s.id}
          options={symbols.map((item) => [item.id, title(item)])}
          change={editSymbol}
        />
        {text([...style, 'title'], '범례 문구')}
        {choose([...style, 'shape'], '모양', shapes)}
        {choose([...style, 'pattern'], '무늬', patterns)}
        {['hatch', 'grid'].includes(s.pattern) && num([...style, 'divisions'], '분할 수', 4, 2, 12, 1)}
        <div className="science-row">
          <button
            onClick={() => {
              const id = nextId(symbols, 's')
              editSymbol(id)
              set(['symbols'], [...symbols, { ...s, id, title: '새 기호' }])
            }}
          >
            <Plus />
            기호 추가
          </button>
          <button
            disabled={symbols.length === 1 || members.some((item) => item.symbol === s.id)}
            className="remove"
            onClick={() =>
              set(
                ['symbols'],
                symbols.filter((item) => item.id !== s.id),
              )
            }
          >
            기호 삭제
          </button>
        </div>
        <Toggle
          label="범례 표시"
          checked={!!legend}
          onChange={(v) => {
            const next = { ...mark }
            if (v) next.legend = { x: Math.max(...members.map((m) => m.x)) + size * 1.8, y: generations[0] }
            else delete next.legend
            change(next)
          }}
        />
        {legend && (
          <>
            {num(['legend', 'size'], '범례 기호', size * 0.67, 1, 90)}
            {num(['legend', 'fontSize'], '범례 글자', (legend.size ?? size * 0.67) * 0.8, 1, 80)}
            {num(['legend', 'rowHeight'], '행 간격', (legend.size ?? size * 0.67) * 1.4, 1, 120)}
            {num(['legend', 'gap'], '문구 간격', (legend.size ?? size * 0.67) * 0.28, 0, 50)}
          </>
        )}
      </Section>
      <Section name="배치와 인쇄" open={false}>
        {num(['x'], 'X')}
        {num(['y'], 'Y')}
        {num(['size'], '기호 크기', size, 1, 120)}
        {num(['fontSize'], '글자 크기', size * 0.7, 1, 90)}
        {num(['strokeWidth'], '선 두께', size * 0.03, 0.1, 6, 0.01)}
        {generations.map((_, i) =>
          num(
            ['generations', i],
            i + 1 + '세대 Y',
            0,
            (generations[i - 1] ?? -501) + 1,
            (generations[i + 1] ?? 1001) - 1,
          ),
        )}
      </Section>
    </>
  )
}
