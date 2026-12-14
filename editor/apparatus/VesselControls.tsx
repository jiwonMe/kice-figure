import { OffsetFields } from '../properties/OffsetFields'
import { Plus, Trash2, Copy, Link2 } from 'lucide-react'
import { Toggle } from '../properties/DialFields'
import type { Vessel, VesselDivider, VesselLink, VesselSystemMark } from '../../src/apparatus/vessel-types'
import {
  across,
  chambers,
  dividerBounds,
  dividerThickness,
  vesselHeight,
  vesselPorts,
  vesselTransfer,
} from '../../src/apparatus/vessel-geometry'
import {
  beakerSheet,
  addVessel,
  mergeChambers,
  removeVesselPart,
  splitChamber,
  vesselPart,
  withAxis,
  withShape,
} from '../../src/apparatus/vessel-edit'
import { scienceSheet } from '../../src/science-edit'
import { Pick, controls, type ScienceProps } from '../properties/ScienceFields'
import { Numeric, Section } from '../properties/PropertyControls'
import { Spreadsheet } from '../charts/Spreadsheet'

type Props = ScienceProps<VesselSystemMark>
const shapes = { box: '각진 용기', round: '둥근 용기', tire: '바퀴' }
const kinds = { piston: '피스톤', wall: '칸막이', surface: '경계면' }
const links = { valve: '꼭지', bypass: '우회관', arrow: '상태 변화' }
const vesselName = (v: Vessel) => v.id + ' · ' + (v.caption || shapes[v.shape])
const vesselKey = (v: Vessel) => 'v:' + v.id
const dividerKey = (v: Vessel, j: number) => 'd:' + j + ':' + v.id

function VesselData({ mark, base, update }: Props) {
  const liquids = beakerSheet(mark, base)
  const sheet = scienceSheet(
    mark.vessels,
    [...base, 'vessels'],
    [
      { key: 'id', name: 'ID', locked: true },
      { key: 'caption', name: '표기', optional: true },
      { key: 'x', name: 'X', numeric: true },
      { key: 'y', name: 'Y', numeric: true },
      { key: 'width', name: '폭', numeric: true },
    ],
    (next) => next.forEach(chambers),
  )
  return (
    <>
      {liquids && <Spreadsheet title="비커별 액면과 조건" sheet={liquids} update={update} />}
      <Spreadsheet title="용기 배치" sheet={sheet} update={update} />
      {mark.vessels.map((v, i) => (
        <Spreadsheet
          key={v.id}
          title={v.id + ' · 칸별 내용'}
          update={update}
          sheet={scienceSheet(
            v.chambers,
            [...base, 'vessels', i, 'chambers'],
            [
              { key: 'text', name: '표기' },
              { key: 'dx', name: '가로 보정', numeric: true, optional: true },
              { key: 'dy', name: '세로 보정', numeric: true, optional: true },
              { key: 'fontSize', name: '글자', numeric: true, optional: true },
            ],
          )}
        />
      ))}
      <p className="science-help px-4">
        여러 줄과 탭이 포함된 셀을 그대로 복사할 수 있습니다. 칸은 위에서 아래, 또는 왼쪽에서 오른쪽 순서입니다.
      </p>
    </>
  )
}

function DividerFields({ props, i, j }: { props: Props; i: number; j: number }) {
  const { mark, selectPart } = props
  const { num, text, set, optional } = controls(props)
  const v = mark.vessels[i],
    d = v.dividers![j],
    key = ['vessels', i, 'dividers', j]
  const { min, max } = dividerBounds(v, j)
  const gap = Math.min(0.002, (max - min) * 0.1),
    liquid = v.open === 'top' && d.kind === 'surface'
  return (
    <Section name={v.id + ' · ' + kinds[d.kind] + ' ' + (j + 1)}>
      <Numeric
        key={String(liquid)}
        name={liquid ? '채운 높이 (%)' : '위치 (%)'}
        value={Number(((liquid ? 1 - d.at : d.at) * 100).toFixed(3))}
        bounds={[((liquid ? 1 - max : min) + gap) * 100, ((liquid ? 1 - min : max) - gap) * 100, 0.1]}
        change={(n) =>
          set([...key, 'at'], Math.max(min + gap, Math.min(max - gap, liquid ? 1 - n / 100 : n / 100)), true)
        }
      />
      {liquid && (
        <>
          <p className="science-help">바닥에서 액면까지의 높이입니다. 표기된 부피나 농도는 직접 입력하세요.</p>
          <Toggle
            label="액면 선"
            checked={!!d.thickness}
            onChange={(show) =>
              set(
                key,
                show
                  ? { ...d, thickness: 1 }
                  : Object.fromEntries(Object.entries(d).filter(([k]) => k !== 'thickness')),
              )
            }
          />
          {d.thickness && num([...key, 'thickness'], '액면 선 굵기', 1, 0.1, 8)}
        </>
      )}
      <Pick
        label="구분 방식"
        value={d.kind}
        options={Object.entries(kinds)}
        change={(kind) => {
          const next: VesselDivider = { kind: kind as VesselDivider['kind'], at: d.at }
          if (d.label) next.label = { ...d.label, text: kinds[next.kind] }
          if (next.kind !== 'surface') next.thickness = dividerThickness(v, next)
          set(key, next)
        }}
      />
      {d.kind !== 'surface' && num([...key, 'thickness'], '두께', dividerThickness(v, d), 0.1, 30)}
      {d.kind === 'piston' && (
        <>
          {optional(
            [...key, 'lock'],
            '고정 장치',
            across(v) ? { start: '위', end: '아래' } : { start: '왼쪽', end: '오른쪽' },
          )}
          {!across(v) && optional([...key, 'load'], '피스톤 위', { weight: '추', sand: '모래' })}
        </>
      )}
      <Toggle
        label="지시선 표시"
        checked={!!d.label}
        onChange={(show) => {
          const next = { ...d }
          if (show) next.label = { text: kinds[d.kind], along: 0.85, dx: 40, dy: -28 }
          else delete next.label
          set(key, next)
        }}
      />
      {d.label && (
        <>
          {text([...key, 'label', 'text'], '설명')}
          {num([...key, 'label', 'along'], '선 시작점', 0.5, 0, 1, 0.01)}
        </>
      )}
      <div className="science-row">
        <button onClick={() => selectPart(vesselKey(v))}>용기 선택</button>
        <button className="remove" onClick={() => selectPart(vesselKey(v), mergeChambers(mark, i, j))}>
          <Trash2 />두 칸 합치기
        </button>
      </div>
    </Section>
  )
}

function LinkFields({ props, i }: { props: Props; i: number }) {
  const { mark, selectPart } = props
  const fields = controls(props)
  const { num, text, choose, toggle, set } = fields
  const l = mark.links![i],
    p = ['links', i]
  const size = mark.fontSize ?? 28,
    fs = l.fontSize ?? size * 0.8
  const arrow = vesselTransfer(vesselPorts(mark)[i], size)
  const loop = l.kind === 'bypass',
    valve = l.kind !== 'arrow'
  const options = (except: string) =>
    mark.vessels.filter((v) => v.id !== except).map((v): [string, string] => [v.id, vesselName(v)])
  return (
    <Section name={l.from + ' → ' + l.to + ' · ' + links[l.kind]}>
      {loop ? (
        <Pick
          label="우회할 용기"
          value={l.from}
          options={options('')}
          change={(id) => set(p, { ...l, from: id, to: id })}
        />
      ) : (
        <>
          {choose([...p, 'kind'], '연결 방식', { valve: '꼭지', arrow: '상태 변화' })}
          <Pick label="시작 용기" value={l.from} options={options(l.to)} change={(v) => set([...p, 'from'], v)} />
          <Pick label="도착 용기" value={l.to} options={options(l.from)} change={(v) => set([...p, 'to'], v)} />
          {choose([...p, 'axis'], '연결 방향', { x: '좌우', y: '상하' })}
        </>
      )}
      {valve && (
        <>
          {toggle([...p, 'open'], '꼭지 열기')}
          {toggle([...p, 'flip'], '손잡이 반전')}
          {num([...p, 'at'], '꼭지 위치', 0.5, 0.1, 0.9, 0.01)}
          {num([...p, 'width'], '관 굵기', 8, 1, 25)}
        </>
      )}
      {(loop || !valve) && num([...p, 'gap'], loop ? '우회관 높이' : '끝 간격', loop ? 36 : 12, 0, 150)}
      {text([...p, 'label'], l.axis === 'y' ? '왼쪽 문구' : '위 문구')}
      {text([...p, 'below'], l.axis === 'y' ? '오른쪽 문구' : '아래 문구')}
      {num([...p, 'fontSize'], '문구 크기', size * 0.8, 1, 120)}
      {(l.label || l.below) &&
        num([...p, 'labelGap'], '문구 간격', valve ? Math.max((l.width ?? 8) * 3.8, fs * 1.5) : fs, 0.1, 240)}
      {!valve && (
        <>
          {num([...p, 'headSize'], '화살촉 길이', arrow.headSize, 0.1, 88)}
          {num([...p, 'headWidth'], '화살촉 너비', arrow.headWidth, 0.1, 88)}
          {num([...p, 'strokeWidth'], '선 굵기', 1.6, 0.05, 16, 0.05)}
        </>
      )}
      {l.notes?.map((value, j) => (
        <details key={j} className="science-detail">
          <summary>
            연결 표기 {j + 1} · {value.text || '빈 글자'}
          </summary>
          <OffsetFields
            label="조건과 기호"
            fields={fields}
            p={[...p, 'notes', j]}
            value={value}
            fs={fs}
            circle
            leader
          />
          <div className="science-row">
            <button
              className="remove"
              onClick={() =>
                set(
                  [...p, 'notes'],
                  l.notes!.filter((_, k) => k !== j),
                )
              }
            >
              <Trash2 />
              표기 삭제
            </button>
          </div>
        </details>
      ))}
      <div className="science-row">
        <button
          onClick={() =>
            set(
              [...p, 'notes'],
              [...(l.notes ?? []), { text: '조건', dy: -fs * (1 + (l.notes?.length ?? 0) * 1.33) }],
            )
          }
        >
          <Plus />
          연결 표기 추가
        </button>
      </div>
      {num([...p, 'fromAt'], '시작점', 0.5, 0, 1, 0.01)}
      {num([...p, 'toAt'], '끝점', 0.5, 0, 1, 0.01)}
      <div className="science-row">
        {!loop && (
          <button
            onClick={() => set(p, { ...l, from: l.to, to: l.from, fromAt: l.toAt ?? 0.5, toAt: l.fromAt ?? 0.5 })}
          >
            방향 뒤집기
          </button>
        )}
        <button className="remove" onClick={() => selectPart('v:' + l.from, removeVesselPart(mark, 'link:' + i))}>
          <Trash2 />
          연결 해제
        </button>
      </div>
    </Section>
  )
}

export function VesselControls(props: Props) {
  const { mark, dataTab, focusPart, selectPart } = props
  const { num, text, set, optional, clear } = controls(props)
  if (dataTab) return <VesselData {...props} />
  const part = vesselPart(mark, focusPart ?? '') ?? { kind: 'vessel' as const, i: 0 }
  const { vessels, links: connections = [], callouts = [] } = mark
  const selectedId =
    part.kind === 'link'
      ? connections[part.i].from
      : part.kind === 'callout'
        ? callouts[part.i].targets[0].vessel
        : undefined
  const i = selectedId ? vessels.findIndex((v) => v.id === selectedId) : part.i
  const v = vessels[i],
    path = ['vessels', i],
    box = v.shape === 'box'
  const size = mark.fontSize ?? 28,
    ds = v.dividers ?? []
  const neighbor = vessels[(i + 1) % vessels.length]
  function add(shape: Vessel['shape'] | 'copy') {
    const next = addVessel(mark, v, shape)
    selectPart(vesselKey(next.vessels.at(-1)!), next)
  }
  function connect(kind: VesselLink['kind']) {
    const vertical = Math.abs(v.x - neighbor.x) < Math.abs(v.y - neighbor.y)
    const l: VesselLink = { from: v.id, to: kind === 'bypass' ? v.id : neighbor.id, kind }
    if (vertical && kind !== 'bypass') l.axis = 'y'
    if (kind !== 'arrow') l.label = '꼭지'
    selectPart('link:' + connections.length, { ...mark, links: [...connections, l] })
  }
  function addCallout() {
    const note = { x: v.x + v.width + size * 1.8, y: v.y, text: '용기', targets: [{ vessel: v.id, x: 1, y: 0.5 }] }
    selectPart('callout:' + callouts.length, { ...mark, callouts: [...callouts, note] })
  }
  const options: [string, string][] = []
  vessels.forEach((item) => {
    options.push([vesselKey(item), vesselName(item)])
    item.dividers?.forEach((d, j) =>
      options.push([dividerKey(item, j), '　' + item.id + ' · ' + kinds[d.kind] + ' ' + (j + 1)]),
    )
  })
  connections.forEach((l, k) => options.push(['link:' + k, l.from + ' → ' + l.to + ' · ' + links[l.kind]]))
  callouts.forEach((c, k) => options.push(['callout:' + k, '지시선 · ' + c.text]))
  return (
    <>
      <Section name="용기와 피스톤">
        {v.open === 'top' && ds.some((d) => d.kind === 'surface') ? (
          <p className="science-help">
            물방울을 끌어 액면을 바꾸세요. 비커를 선택하면 입구와 바닥 모서리 손잡이가 표시됩니다.
          </p>
        ) : (
          <p className="science-help">
            용기를 끌어 옮기고 판을 밀어 칸의 크기를 바꿉니다. 꼭지를 클릭해 열거나 닫고 관을 따라 끌어 위치를
            바꾸세요.
          </p>
        )}
        <Pick label="선택" value={focusPart ?? vesselKey(v)} options={options} change={(key) => selectPart(key)} />
        <div className="science-row">
          <button onClick={() => add('round')}>
            <Plus />
            둥근 용기
          </button>
          <button onClick={() => add('box')}>
            <Plus />
            각진 용기
          </button>
          <button aria-label="용기 복제" onClick={() => add('copy')}>
            <Copy />
          </button>
        </div>
      </Section>
      {part.kind === 'divider' && <DividerFields props={props} i={i} j={part.j} />}
      {part.kind === 'link' && <LinkFields props={props} i={part.i} />}
      {part.kind === 'callout' && (
        <Section name="지시선">
          {text(['callouts', part.i, 'text'], '설명')}
          {num(['callouts', part.i, 'fontSize'], '글자 크기', size * 0.8, 1, 80)}
          <div className="science-row">
            <button
              className="remove"
              onClick={() => selectPart(vesselKey(v), removeVesselPart(mark, 'callout:' + part.i))}
            >
              <Trash2 />
              지시선 삭제
            </button>
          </div>
        </Section>
      )}
      <Section name={vesselName(v)} open={part.kind === 'vessel'}>
        {!ds.length && (
          <Pick
            label="외형"
            options={Object.entries(shapes)}
            value={v.shape}
            change={(s) => set(path, withShape(v, s as Vessel['shape']))}
          />
        )}
        {box && (
          <>
            <Pick
              label="칸 배치"
              options={[
                ['y', '위아래'],
                ['x', '좌우'],
              ]}
              value={v.axis ?? 'y'}
              change={(s) => set(path, withAxis(v, s as 'x' | 'y'))}
            />
            {optional(
              [...path, 'open'],
              '입구',
              across(v) ? { left: '왼쪽', right: '오른쪽' } : { top: '위쪽' },
              '밀폐',
            )}
          </>
        )}
        {v.open === 'top' && !v.wall && (
          <>
            <Toggle
              label="벌어진 입구"
              checked={!!v.lip}
              onChange={(on) => (on ? set([...path, 'lip'], v.width * 0.04) : clear([...path, 'lip']))}
            />
            {v.lip && num([...path, 'lip'], '벌어진 폭', v.lip, 0.1, Math.min(v.width, vesselHeight(v)) * 0.25)}
            <Toggle
              label="둥근 바닥"
              checked={!!v.radius}
              onChange={(on) => (on ? set([...path, 'radius'], v.width * 0.06) : clear([...path, 'radius']))}
            />
            {v.radius &&
              num([...path, 'radius'], '모서리 반지름', v.radius, 0.1, Math.min(v.width, vesselHeight(v)) * 0.5)}
          </>
        )}
        {text([...path, 'caption'], '아래 표기')}
        {v.caption && (
          <>
            {num([...path, 'captionGap'], '표기 간격', v.captionSize ?? size, -100, 200)}
            {num([...path, 'captionSize'], '표기 크기', size, 1, 120)}
          </>
        )}
        {num([...path, 'width'], box ? '너비' : '지름', v.width, 2, 640)}
        {box && num([...path, 'height'], '높이', vesselHeight(v), 2, 640)}
        <div className="science-row">
          <button onClick={addCallout}>
            <Plus />
            지시선
          </button>
          <button
            className="remove"
            disabled={vessels.length === 1}
            onClick={() => selectPart(vesselKey(neighbor), removeVesselPart(mark, vesselKey(v)))}
          >
            <Trash2 />
            용기 삭제
          </button>
        </div>
      </Section>
      {v.chambers.map((c, j) => {
        const key = [...path, 'chambers', j]
        const split = (kind: VesselDivider['kind']) => selectPart(dividerKey(v, j), splitChamber(mark, i, j, kind))
        const title = ds.length ? (across(v) ? '왼쪽에서 ' : '위에서 ') + (j + 1) + '번째 칸' : '용기 안'
        return (
          <Section
            key={j}
            name={title}
            open={part.kind === 'vessel' || (part.kind === 'divider' && (j === part.j || j === part.j + 1))}
          >
            {text([...key, 'text'], '내용')}
            {!across(v) && ds[j]?.kind === 'surface' && (
              <Toggle
                label="액면에 첨가 표시"
                checked={!!c.pour}
                onChange={(show) =>
                  set(key, {
                    ...c,
                    pour: show,
                    ...(show && c.dy === undefined ? { dy: -(c.fontSize ?? size) * 0.45 } : {}),
                  })
                }
              />
            )}
            {box && (
              <div className="science-row">
                {Object.entries(kinds).map(([k, label]) => (
                  <button key={k} onClick={() => split(k as VesselDivider['kind'])}>
                    <Plus />
                    {label}
                  </button>
                ))}
              </div>
            )}
            <Section name="채움과 표기" open={false}>
              {optional([...key, 'fill'], '채움', {
                '#eee': '연한 회색',
                '#e6e6e6': '회색',
                '#ccc': '진한 회색',
                ...(c.fill ? { [c.fill]: c.fill } : {}),
              })}
              {optional([...key, 'solid'], '고체', { mound: '가루', bar: '막대', disk: '원판', pellet: '알갱이' })}
              {c.solid && num([...key, 'solidWidth'], '고체 폭', v.width * 0.38, 1, v.width)}
              {num([...key, 'fontSize'], '글자 크기', size, 1, 90)}
              {num([...key, 'lineHeight'], '행간', mark.lineHeight ?? (c.fontSize ?? size) * 1.24, 1, 130)}
              {c.text.includes('\t') && num([...key, 'columnWidth'], '열 간격', v.width * 0.85, 1, v.width)}
              {num([...key, 'dx'], '가로 보정')}
              {num([...key, 'dy'], '세로 보정')}
            </Section>
          </Section>
        )
      })}
      <Section name="연결">
        <div className="science-row">
          {vessels.length > 1 && (
            <>
              <button onClick={() => connect('valve')}>
                <Link2 />
                꼭지
              </button>
              <button onClick={() => connect('arrow')}>
                <Plus />
                상태 변화
              </button>
            </>
          )}
          <button onClick={() => connect('bypass')}>
            <Plus />
            우회관
          </button>
        </div>
      </Section>
      <Section name="배치와 인쇄" open={false}>
        {num([...path, 'x'], '용기 X')}
        {num([...path, 'y'], '용기 Y')}
        {num(['x'], '전체 X')}
        {num(['y'], '전체 Y')}
        {num(['fontSize'], '글자 크기', 28, 1, 90)}
        {num(['strokeWidth'], '선 두께', 2.4, 0.1, 8)}
      </Section>
    </>
  )
}
