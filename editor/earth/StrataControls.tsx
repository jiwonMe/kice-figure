import { IntrusionControls } from './IntrusionControls'
import { Plus, Trash2, Copy, Waves, Split } from 'lucide-react'
import type { StrataMark } from '../../src/earth/strata-types'
import { strataLayout } from '../../src/earth/strata-geometry'
import {
  bedStyle,
  rockNames,
  strataPart,
  removeStrataPart,
  splitBed,
  splitContact,
  resizeSection,
  appendBed,
  addFragment,
  replaceContact,
  strataSheet,
} from '../../src/earth/strata-edit'
import { scienceSheet } from '../../src/science-edit'
import { controls, Pick, type ScienceProps } from '../properties/ScienceFields'
import { Section, Numeric } from '../properties/PropertyControls'
import { Spreadsheet } from '../charts/Spreadsheet'
import { OffsetFields } from '../properties/OffsetFields'
import { PatternFields } from '../drawing/PatternFields'
import type { Path } from '../model'

export function StrataControls(props: ScienceProps<StrataMark>) {
  const { mark: m, base, update, focusPart, selectPart, dataTab } = props
  const fields = controls({
      ...props,
      update: (changes, merge) => {
        if (!m.surface && changes.some(([p]) => p[base.length] === 'surface' && p.length > base.length + 1))
          update([[[...base, 'surface'], { y: 0 }], ...changes], merge)
        else update(changes, merge)
      },
    }),
    { num, text, clear, change, set, toggle } = fields
  const { sections, contacts, pieces, width, fs, sw, fault } = strataLayout(m)
  const key = focusPart && strataPart(m, focusPart) ? focusPart : 'beds:' + m.beds[0].id
  const { i, j, kind } = strataPart(m, key)!
  const bedOptions = m.beds.map((b, k): [string, string] => [
    'beds:' + b.id,
    k + 1 + '층' + (b.title ? ' · ' + b.title : ''),
  ])
  const lines = contacts.map((_, k): [string, string] => [
    'contact:' + k,
    k === 0 ? '지표면' : k === m.beds.length ? '단면 바닥' : k + '번 경계',
  ])
  const chosen =
    kind === 'texture' || kind === 'station'
      ? 'intrusions:' + m.intrusions![i].id
      : kind === 'point'
        ? 'contact:' + i
        : kind === 'pattern' || kind === 'strata'
          ? bedOptions[i][0]
          : key
  const select = (v: string) => selectPart(v)
  const apply = ({ key, next }: { key: string; next: StrataMark }) => selectPart(key, next)
  const drop = (focus: string) => selectPart(focus, removeStrataPart(m, key))
  const picker = (
    <Pick
      label="편집 대상"
      value={chosen}
      options={[
        ...bedOptions,
        ...(m.intrusions ?? []).map((v, i): [string, string] => ['intrusions:' + v.id, i + 1 + '번 암맥']),
        ...lines,
        ...(m.fault ? [['fault', '단층'] as [string, string]] : []),
        ...pieces.map(({ f }, i): [string, string] => ['fragments:' + f.id, i + 1 + '번 암편']),
      ]}
      change={select}
    />
  )
  const overview = (
    <Section name="지층 단면">
      {picker}
      <div className="science-row">
        <button onClick={() => apply(appendBed(m))}>
          <Plus />
          아래에 한 층 추가
        </button>
      </div>
    </Section>
  )
  if (dataTab)
    return (
      <>
        <Spreadsheet title="지층과 아래 경계" sheet={strataSheet(m, base)} update={update} />
        <p className="science-help">
          위에서부터 한 줄이 한 층입니다. Y는 단면의 시작점에서 아래로 잰 거리입니다. 오른쪽 Y가 비어 있으면 왼쪽과
          같습니다.
        </p>
        {m.fragments?.length ? (
          <Spreadsheet
            title="암편"
            sheet={scienceSheet(
              m.fragments,
              [...base, 'fragments'],
              [
                { name: '암편', key: 'id', locked: true },
                { name: '원래 층', key: 'source', locked: true },
                ...(['x', 'y', 'width', 'height', 'angle'] as const).map((key, i) => ({
                  name: ['X', 'Y', '너비', '높이', '각도'][i],
                  key,
                  numeric: true,
                  optional: key === 'angle',
                })),
              ],
            )}
            update={update}
          />
        ) : null}
      </>
    )
  const options = (
    <Section name="단면 크기와 선">
      {num(['x'], '기준 X')}
      {num(['y'], '기준 Y')}
      <Numeric
        name="단면 너비"
        value={width}
        bounds={[1, 5000, 0.1]}
        change={(v, merge) => update([[base, resizeSection(m, v)]], merge ?? 'section-width')}
      />
      {num(['strokeWidth'], '기본 선 굵기', sw, 0.01, 30, 0.05)}
      {text(['stroke'], '기본 선 색', 'black')}
      {num(['fontSize'], '기본 글자 크기', fs, 1, 150)}
    </Section>
  )
  if (kind === 'intrusions' || kind === 'texture' || kind === 'station')
    return (
      <>
        {overview}
        <IntrusionControls {...props} {...{ kind, i, j }} beds={bedOptions} />
        {options}
      </>
    )
  if (kind === 'fault' && m.fault) {
    const f = m.fault,
      p = ['fault']
    return (
      <>
        {overview}
        <Section name="단층">
          <p className="science-help">끝을 다른 경계나 좌우 가장자리로 끕니다. 오른쪽 화살표로 낙차를 바꿉니다.</p>
          <Pick
            label="시작하는 층"
            value={bedOptions[i][0]}
            options={bedOptions.slice(0, j + 1)}
            change={(v) => set([...p, 'first'], v.slice(5))}
          />
          <Pick
            label="끝나는 층"
            value={bedOptions[j][0]}
            options={bedOptions.slice(i)}
            change={(v) => set([...p, 'last'], v.slice(5))}
          />
          {num([...p, 'startX'], '위쪽 X', 0, 0, width)}
          {(f.startX === 0 || f.startX === width) && num([...p, 'startAt'], '첫 층 안의 깊이', 0, 0, 1, 0.01)}
          {num([...p, 'endX'], '아래쪽 X', 0, 0, width)}
          {(f.endX === 0 || f.endX === width) && num([...p, 'endAt'], '끝 층 안의 깊이', 1, 0, 1, 0.01)}
          {i !== j ? (
            <>
              {num([...p, 'throw'], '오른쪽 낙차', 0, -2500, 2500)}
              <div className="science-row">
                <button onClick={() => set([...p, 'throw'], -(f.throw ?? 0))} disabled={!f.throw}>
                  낙차 반전
                </button>
                <button onClick={() => set([...p, 'throw'], 0)} disabled={!f.throw}>
                  높이 맞추기
                </button>
              </div>
              {toggle([...p, 'along'], '단층면을 따라 이동')}
              {f.along && (
                <p className="science-help">
                  가로 이동 {Number((fault?.dx ?? 0).toFixed(2))} px · 세로 이동 {f.throw ?? 0} px
                </p>
              )}
              {toggle([...p, 'arrows'], '이동 방향 화살표')}
            </>
          ) : (
            <p className="science-help">낙차를 표시하려면 두 층 이상을 가로지르세요.</p>
          )}
          {num([...p, 'strokeWidth'], '단층선 굵기', sw * 2, 0.05, 30, 0.05)}
          {text([...p, 'stroke'], '단층선 색', m.stroke ?? 'black')}
          {!f.label && !f.endLabel && (
            <div className="science-row">
              <button
                onClick={() =>
                  set(p, {
                    ...f,
                    label: { text: '*f*', haloWidth: fs * 0.15 },
                    endLabel: { text: '*f*′', haloWidth: fs * 0.15 },
                  })
                }
              >
                양끝에 f 와 f′ 표시
              </button>
            </div>
          )}
          <OffsetFields
            fields={fields}
            p={[...p, 'label']}
            value={f.label}
            label="단층 위쪽 표기"
            fs={fs}
            dy={-fs * 0.66}
          />
          <OffsetFields
            fields={fields}
            p={[...p, 'endLabel']}
            value={f.endLabel}
            label="단층 아래쪽 표기"
            fs={fs}
            dx={fs * 0.45}
            dy={fs * 0.62}
          />
          <div className="science-row">
            <button className="remove" onClick={() => drop(bedOptions[i][0])}>
              <Trash2 />
              단층 제거
            </button>
          </div>
        </Section>
        {options}
      </>
    )
  }
  if (kind === 'fragments') {
    const { f } = pieces[j],
      q = ['fragments', j]
    return (
      <>
        {overview}
        <Section name="암편">
          <Pick
            label="원래 지층"
            value={'beds:' + f.source}
            options={bedOptions}
            change={(v) => set([...q, 'source'], v.slice(5))}
          />
          <p className="science-help">원래 지층의 색과 무늬가 함께 바뀝니다.</p>
          {num([...q, 'x'], '중심 X')}
          {num([...q, 'y'], '중심 Y')}
          {num([...q, 'width'], '암편 너비', 20, 0.1, 600)}
          {num([...q, 'height'], '암편 높이', 15, 0.1, 600)}
          {num([...q, 'angle'], '회전 각도', 0, -360, 360)}
          {num([...q, 'roughness'], '울퉁불퉁한 정도', 0.33, 0, 1, 0.01)}
          {num([...q, 'strokeWidth'], '테두리 굵기', sw, 0, 20, 0.05)}
          <div className="science-row">
            <button onClick={() => set([...q, 'seed'], (f.seed ?? 23) + 1)}>모양 바꾸기</button>
            <button
              onClick={() => {
                const r = addFragment(m, f.source, { x: f.x + f.width * 1.25, y: f.y }, f.width, f.height, f.angle)
                const item = r.next.fragments.at(-1)!
                Object.assign(item, { ...f, x: item.x, id: item.id })
                apply(r)
              }}
            >
              <Copy />
              복제
            </button>
            <button className="remove" onClick={() => drop(bedOptions[i][0])}>
              <Trash2 />
              삭제
            </button>
          </div>
        </Section>
        {options}
      </>
    )
  }
  if (kind === 'point' || kind === 'contact') {
    const line = contacts[i],
      h = line.profile,
      q: Path = i ? ['beds', i - 1, 'bottom'] : ['surface']
    const adjacent = bedOptions[Math.max(0, i - 1)][0]
    const pointPath = [...q, 'points', j]
    const bend = !!h.amplitude
    const gap = Math.min(
      ...[sections[i - 1]?.thickness.min, sections[i]?.thickness.min].filter((v) => v !== undefined),
    )
    const longest = line.controls
      .slice(1)
      .map((v, i) => ({ x: (line.controls[i].x + v.x) / 2, d: v.x - line.controls[i].x }))
      .sort((a, b) => b.d - a.d)[0]
    return (
      <>
        {overview}
        <Section name={lines[i][1]}>
          <p className="science-help">
            선을 끌어 높이를 맞추고 양끝의 삼각형으로 경사를 바꿉니다. 구간의 +를 당기면 굴곡이 생깁니다.
          </p>
          <div className="science-row">
            {i > 0 && <button onClick={() => select(bedOptions[i - 1][0])}>위층 편집</button>}
            {i < m.beds.length && <button onClick={() => select(bedOptions[i][0])}>아래층 편집</button>}
          </div>
          {num([...q, 'y'], '왼쪽 Y', h.y, -2500, 5000)}
          {num([...q, 'endY'], '오른쪽 Y', h.y, -2500, 5000)}
          <div className="science-row">
            <button
              onClick={() => {
                const n = { ...h }
                delete n.points
                delete n.endY
                delete n.amplitude
                selectPart(chosen, replaceContact(m, i, n))
              }}
            >
              수평으로
            </button>
            <button
              onClick={() => {
                const v = splitContact(m, i, longest.x)
                if (v) apply(v)
              }}
            >
              <Plus />
              굴곡점
            </button>
            <button
              aria-pressed={bend}
              disabled={!bend && gap < 0.1}
              onClick={() =>
                bend
                  ? clear([...q, 'amplitude'])
                  : set([...q, 'amplitude'], +Math.min(fs * 0.14, gap * 0.28).toFixed(3))
              }
            >
              <Waves />
              물결
            </button>
          </div>
          {!!h.points?.length && (
            <>
              {toggle([...q, 'smooth'], '부드럽게 잇기', true)}
              <Pick
                label="굴곡점"
                value={kind === 'point' ? key : chosen}
                options={[
                  [chosen, '경계 전체'],
                  ...h.points.map((_, n): [string, string] => [chosen + ':' + n, n + 1 + '번 점']),
                ]}
                change={select}
              />
              {kind === 'point' && (
                <>
                  {num([...pointPath, 'x'], '굴곡점 X', 0, 0, width)}
                  {num([...pointPath, 'y'], '굴곡점 Y', 0, -2500, 5000)}
                  <div className="science-row">
                    <button onClick={() => drop(chosen)}>
                      <Trash2 />
                      굴곡점 삭제
                    </button>
                  </div>
                </>
              )}
            </>
          )}
          {bend && (
            <>
              {num([...q, 'amplitude'], '물결 높이', 0, 0, 500)}
              {num([...q, 'wavelength'], '물결 간격', width / 8, Math.max(0.1, width / 256), width * 2)}
              {num([...q, 'phase'], '물결 시작 위치', 0, -width, width)}
            </>
          )}
          {num([...q, 'strokeWidth'], '경계선 굵기', sw, 0, 20, 0.05)}
          {text([...q, 'stroke'], '경계선 색', m.stroke ?? 'black')}
          {i > 0 && i < m.beds.length && (
            <div className="science-row">
              <button className="remove" onClick={() => selectPart(adjacent, removeStrataPart(m, chosen))}>
                <Trash2 />
                경계 삭제하고 합치기
              </button>
            </div>
          )}
        </Section>
        {options}
      </>
    )
  }
  const { bed: b, radius, center } = sections[i],
    p = ['beds', i],
    focus = bedOptions[i][0]
  const pattern = (
    <>
      {b.pattern &&
        fault &&
        i >= fault.first &&
        i <= fault.last &&
        toggle([...p, 'continuousPattern'], '단층 너머까지 무늬 잇기')}
      <PatternFields
        fields={fields}
        path={[...p, 'pattern']}
        value={b.pattern}
        radius={radius}
        editing={kind === 'pattern'}
        onEdit={() => select('pattern:' + b.id)}
        onDone={() => select(focus)}
        onPattern={(v) =>
          v ? set([...p, 'pattern'], v) : b.pattern && selectPart(focus, removeStrataPart(m, 'pattern:' + b.id))
        }
      />
    </>
  )
  if (kind === 'pattern')
    return (
      <>
        {overview}
        <Section name="무늬 편집">{pattern}</Section>
      </>
    )
  return (
    <>
      {overview}
      <Section name={i + 1 + '층'}>
        <div className="science-row">
          <button onClick={() => select('contact:' + i)}>위 경계</button>
          <button onClick={() => select('contact:' + (i + 1))}>아래 경계</button>
          <button
            onClick={() => {
              const result = splitBed(m, i, center.x, center.y)
              if (result) apply(result)
            }}
          >
            <Split />
            반으로
          </button>
        </div>
        <OffsetFields fields={fields} value={b.label} p={[...p, 'label']} label="지층 표기" fs={fs} leader />
        {b.title && !b.label && (
          <div className="science-row">
            <button onClick={() => set([...p, 'label'], { text: b.title, haloWidth: fs * 0.12 })}>
              {b.title} 이름 표시
            </button>
          </div>
        )}
        {text([...p, 'fill'], '지층 색', 'white')}
      </Section>
      <Section name="암석 무늬">
        <div className="science-row">
          {rockNames.map((n) => (
            <button key={n} onClick={() => change(bedStyle(m, i, n))}>
              {n}
            </button>
          ))}
        </div>
        {pattern}
      </Section>
      <div className="science-row">
        <button
          className="remove"
          disabled={m.beds.length < 2}
          onClick={() => drop(bedOptions[Math.max(0, i - 1)][0])}
        >
          <Trash2 />이 지층 삭제
        </button>
      </div>
      {options}
    </>
  )
}
