import { Plus, Copy, Trash2 } from 'lucide-react'
import { Toggle } from '../properties/DialFields'
import type { IntervalStripMark, StripRow, StripAnchor, StripSpan } from '../../src/diagrams/strip-types'
import type { OffsetLabel } from '../../src/graphics/diagram-label'
import { stripLayout } from '../../src/diagrams/strip-geometry'
import {
  toggleReading,
  addStripRow,
  addStripSite,
  addStripSpan,
  removeStripPart,
  splitStripBand,
  stripPart,
  stripSheets,
  stripSnap,
} from '../../src/diagrams/strip-edit'
import { controls, Pick, type ScienceProps } from '../properties/ScienceFields'
import { Section, Numeric } from '../properties/PropertyControls'
import { OffsetFields } from '../properties/OffsetFields'
import { Spreadsheet } from '../charts/Spreadsheet'
import type { Path } from '../model'
const styles: [NonNullable<StripRow['style']>, string][] = [
  ['bar', '띠'],
  ['tube', '원통'],
  ['axis', '시간축'],
  ['arrow', '화살표 띠'],
]
const brackets: [NonNullable<StripSpan['style']>, string][] = [
  ['brace', '중괄호'],
  ['square', '꺾은 괄호'],
  ['dimension', '거리 표시'],
]
export function StripControls(props: ScienceProps<IntervalStripMark>) {
  const { mark: m, base, update, dataTab, focusPart, selectPart } = props,
    fields = controls(props)
  const { num, set, clear, text } = fields
  const key = focusPart && stripPart(m, focusPart) ? focusPart : 'diagram'
  const { i, j, kind } = stripPart(m, key)!
  const { rows, spans, sites, fs, unit, left, right, top, bottom } = stripLayout(m),
    g = rows[i],
    r = g.r
  const p = ['rows', i],
    parent = 'rows:' + r.id
  const rowOptions: [string, string][] = rows.map((q) => [
    q.r.id,
    q.r.id + ' · ' + styles.find(([s]) => s === q.style)![1],
  ])
  const options: [string, string][] = [['diagram', '전체 배치']]
  if (m.envelope) options.push(['envelope', '바깥 타원'])
  for (const [n, q] of rows.entries()) {
    options.push(['rows:' + q.r.id, rowOptions[n][1]])
    if (q.style !== 'axis')
      q.bands.forEach((b, k) =>
        options.push(['bands:' + n + ':' + k, q.r.id + ' · 띠 ' + (k + 1) + ' ' + (b.spec.label?.text ?? '')]),
      )
    sites
      .filter((s) => s.spec.row === q.r.id)
      .forEach((s) => options.push(['sites:' + s.spec.id, s.spec.id + ' 지점 · ' + s.spec.at]))
    spans.forEach((s, k) => {
      if (s.spec.row === q.r.id)
        options.push(['spans:' + k, q.r.id + ' · 구간 ' + (k + 1) + ' ' + (s.spec.label?.text ?? '')])
    })
  }
  const apply = ({ key, next }: { key: string; next: IntervalStripMark }) => selectPart(key, next)
  const addRow = (
    <Pick
      label="새 행"
      value=""
      options={[['', '모양 선택…'], ...styles]}
      change={(v) => v && apply(addStripRow(m, i, v as NonNullable<StripRow['style']>))}
    />
  )
  const addSpan = (
    <Pick
      label="구간 추가"
      value=""
      options={[['', '표시 선택…'], ...brackets]}
      change={(v) =>
        v && apply(addStripSpan(m, i, v as NonNullable<StripSpan['style']>, kind === 'bands' ? j : undefined))
      }
    />
  )
  const addSite = (
    <button onClick={() => apply(addStripSite(m, i))}>
      <Plus />
      지점
    </button>
  )
  const outline = key === 'diagram' || key === 'envelope'
  if (dataTab) {
    const { bands, sites: pointSheet } = stripSheets(m, base, i)
    return (
      <>
        <Pick label="표의 행" value={r.id} options={rowOptions} change={(v) => selectPart('rows:' + v)} />
        <Spreadsheet title={r.id + ' 경계와 색'} sheet={bands} update={update} />
        <p className="science-help">
          각 끝 위치는 앞 경계보다 큰 값으로 입력하세요. 한 행의 경계와 다른 행의 경계는 같은 눈금을 사용합니다.
        </p>
        <div className="science-row">{addSite}</div>
        {sites.length > 0 && <Spreadsheet title="공유 지점" sheet={pointSheet} update={update} />}
      </>
    )
  }
  function label(path: Path, name: string, v?: OffsetLabel, dx = 0, dy = 0) {
    return <OffsetFields fields={fields} p={path} value={v} label={name} fs={fs} dx={dx} dy={dy} leader circle />
  }
  function remove(name: string, disabled = false, to = parent) {
    return (
      <div className="science-row">
        <button onClick={() => selectPart(to)}>{to === 'diagram' ? '전체 배치' : '행 편집'}</button>
        <button className="remove" disabled={disabled} onClick={() => selectPart(to, removeStripPart(m, key))}>
          <Trash2 />
          {name} 삭제
        </button>
      </div>
    )
  }
  function layout() {
    return (
      <>
        <p className="science-help">
          띠를 끌어 행을 옮깁니다. 위쪽 탭을 끌면 이웃한 띠의 너비가 함께 바뀝니다. 괄호를 선택하면 양 끝을 경계나
          지점에 붙일 수 있습니다.
        </p>
        {addRow}
        <div className="science-row">
          {addSite}
          <button
            onClick={() =>
              selectPart(
                'envelope',
                m.envelope
                  ? undefined
                  : { ...m, envelope: { rx: (right - left) * 0.62, ry: (bottom - top) * 0.72 + fs } },
              )
            }
          >
            {m.envelope ? '바깥 타원 편집' : '바깥 타원 추가'}
          </button>
        </div>
        {num(['unit'], '한 눈금 길이', unit, 0.01, 250, 0.01)}
        {num(['fontSize'], '글자 크기', fs, 0.1, 120)}
        {num(['strokeWidth'], '기본 선 굵기', 0.93, 0.05, 16)}
        {num(['x'], '시작 X')}
        {num(['y'], '기준 Y')}
      </>
    )
  }
  function row() {
    const { style, bands, edges } = g,
      axis = style === 'axis'
    const peers = rows.filter((q) => q.r !== r && q.left < g.right && g.left < q.right).map((q) => q.r.id)
    const available = styles.filter(([k]) => k !== 'axis' || bands.length === 1)
    return (
      <>
        {addSpan}
        <div className="science-row">
          {addSite}
          <button onClick={() => apply(addStripRow(m, i, 'copy'))}>
            <Copy />행 복제
          </button>
        </div>
        <Pick
          label="행 모양"
          value={style}
          options={available}
          change={(v) => {
            const next = { ...r, style: v as StripRow['style'] }
            if (v === 'axis' || v === 'arrow') delete next.curve
            if (v === 'axis') next.height = fs * 0.1
            if (axis && v !== 'axis') next.height = fs
            delete next.strokeWidth
            set(p, next)
          }}
        />
        {!axis && (
          <Pick
            label="띠 편집"
            value=""
            options={[
              ['', '띠 선택…'],
              ...bands.map((b, n): [string, string] => [
                String(n),
                n + 1 + ' · ' + (b.spec.label?.text ?? edges[n] + ' – ' + edges[n + 1]),
              ]),
            ]}
            change={(v) => v && selectPart('bands:' + i + ':' + v)}
          />
        )}
        {label([...p, 'label'], '행 이름', r.label, axis ? -fs * 0.8 : 0, g.labelGap)}
        <Toggle
          label="결과 화살표"
          checked={!!r.output}
          onChange={(on) =>
            on
              ? set([...p, 'output'], { gap: fs * 1.6, length: fs * 5, target: { text: '결과' } })
              : clear([...p, 'output'])
          }
        />
        {r.output && (
          <>
            {label([...p, 'output', 'label'], '과정 표기', r.output.label, 0, -fs * 0.75)}
            {label([...p, 'output', 'target'], '결과 표기', r.output.target, fs * 2.49)}
            {num([...p, 'output', 'gap'], '띠와의 간격', fs * 0.69, -300, 600)}
            {num([...p, 'output', 'dy'], '결과 높이')}
            {num([...p, 'output', 'length'], '화살표 길이', fs * 5, 0.1, 1300)}
            {num([...p, 'output', 'strokeWidth'], '화살표 굵기', 1.46, 0.1, 10)}
            {num([...p, 'output', 'headSize'], '화살촉 길이', fs * 0.52, 0.1, 100)}
            {num([...p, 'output', 'headWidth'], '화살촉 폭', fs * 0.4, 0.1, 100)}
          </>
        )}
        {num([...p, 'y'], '행 위치', r.y, -1200, 1200)}
        {num([...p, 'start'], '시작 위치', 0, -1500, edges[1] - 0.001, 0.01)}
        {num([...p, 'bands', bands.length - 1, 'end'], '끝 위치', edges.at(-1), edges.at(-2)! + 0.001, 2000, 0.01)}
        {num([...p, 'height'], axis ? '축 굵기' : '띠 두께', r.height, 0.1, axis ? 15 : 250)}
        {!axis && num([...p, 'strokeWidth'], '테두리 굵기', g.strokeWidth, 0, 16)}
        {(axis || style === 'arrow') && num([...p, 'head'], '화살촉 길이', axis ? fs * 0.7 : g.head, 0, g.w * 0.5)}
        {style === 'tube' && (
          <>
            <Pick
              label="단면 위치"
              value={r.face ?? 'right'}
              options={[
                ['left', '왼쪽'],
                ['right', '오른쪽'],
              ]}
              change={(v) => set([...p, 'face'], v)}
            />
            {num([...p, 'cap'], '단면 반지름', g.cap, 0.1, 150)}
          </>
        )}
        {!axis && style !== 'arrow' && (
          <>
            <Toggle
              label="곡선으로 휘기"
              checked={!!r.curve}
              onChange={(v) =>
                v ? set([...p, 'curve'], { out: -fs * 2, in: fs, end: fs * 0.5 }) : clear([...p, 'curve'])
              }
            />
            {r.curve && (
              <>
                {num([...p, 'curve', 'out'], '왼쪽 접선 높이')}
                {num([...p, 'curve', 'in'], '오른쪽 접선 높이')}
                {num([...p, 'curve', 'end'], '끝 높이')}
              </>
            )}
            {(['left', 'right'] as const).map((side) => {
              const k = [...p, side],
                name = side === 'left' ? '왼쪽' : '오른쪽'
              return (
                <div key={side}>
                  <Toggle
                    label={name + ' 꼬임'}
                    checked={!!r[side]}
                    onChange={(v) => (v ? set(k, { length: fs * 2.3, turns: 2 }) : clear(k))}
                  />
                  {r[side] && (
                    <>
                      {num([...k, 'length'], '길이', fs * 2.3, 0.1, 300)}
                      {num([...k, 'turns'], '회전 수', 2, 0.1, 64, 0.01)}
                      {num([...k, 'height'], '높이', r.height * 0.74, 0.1, 240)}
                    </>
                  )}
                </div>
              )
            })}
          </>
        )}
        {peers.length > 0 && (
          <>
            <Pick
              label="연결선 대상"
              value={r.rungs?.row ?? ''}
              options={[['', '없음'], ...rowOptions.filter(([k]) => peers.includes(k))]}
              change={(v) =>
                v ? set([...p, 'rungs'], { count: 18, ...r.rungs, row: v }) : clear([...p, 'rungs'])
              }
            />
            {r.rungs && (
              <>
                {num([...p, 'rungs', 'count'], '연결선 수', r.rungs.count, 1, 256, 1)}
                {num([...p, 'rungs', 'width'], '연결선 굵기', 1.62, 0.1, 18)}
              </>
            )}
          </>
        )}
        {remove('행', rows.length <= 1, 'diagram')}
      </>
    )
  }
  function band() {
    const q = r.bands[j],
      k = [...p, 'bands', j],
      start = g.edges[j],
      end = q.end
    return (
      <>
        <div className="science-row">
          <button onClick={() => apply(splitStripBand(m, i, j))}>띠 나누기</button>
          {addSite}
        </div>
        {addSpan}
        {label([...k, 'label'], '띠 표기', q.label)}
        {num(
          [...k, 'end'],
          '오른쪽 경계',
          end,
          start + 0.001,
          g.edges[j + 2] !== undefined ? g.edges[j + 2] - 0.001 : 2000,
          0.01,
        )}
        {!!j && (
          <>
            {num([...k, 'gap'], '앞 간격', 0, 0, Math.max(0, (end - start) * unit - 0.1))}
            <Pick
              label="구분선"
              value={q.divider ?? 'line'}
              options={[
                ['line', '실선'],
                ['dashed', '파선'],
                ['none', '없음'],
              ]}
              change={(v) => set([...k, 'divider'], v)}
            />
          </>
        )}
        {text([...k, 'fill'], '띠 색', g.style === 'bar' ? 'black' : 'white')}
        <Toggle
          label="명암"
          checked={!!q.highlight}
          onChange={(v) => (v ? set([...k, 'highlight'], '#eee') : clear([...k, 'highlight']))}
        />
        {q.highlight && text([...k, 'highlight'], '밝은 부분')}
        {remove('띠', g.bands.length <= 1)}
      </>
    )
  }
  function site() {
    const { spec: q, top, bottom } = sites[j],
      k = ['sites', j]
    return (
      <>
        <p className="science-help">
          지점을 끌면 여기에 연결한 괄호가 따라옵니다. 지점을 지운 뒤에도 구간은 제자리에 남습니다.
        </p>
        {addSpan}
        {num([...k, 'at'], '지점 위치', q.at, -1500, 2000, 0.01)}
        {label([...k, 'label'], '윗글', q.label, 0, top)}
        {label([...k, 'caption'], '아랫글', q.caption, 0, bottom)}
        {(['radius', 'tick', 'arrow'] as const).map((field) => {
          const title = { radius: '점 반지름', tick: '눈금 길이', arrow: '지시선 길이' }[field]
          return (
            <div key={field}>
              <Toggle
                label={{ radius: '점', tick: '눈금', arrow: '지시선' }[field]}
                checked={!!q[field]}
                onChange={(v) =>
                  v
                    ? set([...k, field], fs * { radius: 0.16, tick: 1.32, arrow: 1.64 }[field])
                    : clear([...k, field])
                }
              />
              {q[field] && num([...k, field], title, q[field], 0.1, field === 'radius' ? 40 : 220)}
            </div>
          )
        })}
        {q.tick && (
          <Toggle
            label="파선"
            checked={!!q.dash}
            onChange={(v) => (v ? set([...k, 'dash'], [5, 2]) : clear([...k, 'dash']))}
          />
        )}
        <Toggle
          label="판독선"
          checked={!!q.reading}
          onChange={(on) =>
            on ? set([...k, 'reading'], { rows: [r.id], width: fs * 0.42 }) : clear([...k, 'reading'])
          }
        />
        {q.reading && (
          <>
            <p className="science-help">
              띠 위에서 판독선을 클릭해 표시하거나 숨깁니다. 지시선을 끌면 같은 열이 함께 이동합니다.
            </p>
            {num([...k, 'reading', 'width'], '판독선 폭', q.reading.width, 0.1, 160)}
            {text([...k, 'reading', 'fill'], '판독선 색', '#b3b3b3')}
            {rows
              .filter((v) => v.style !== 'axis')
              .map(({ r }) => (
                <Toggle
                  key={r.id}
                  label={r.id + ' 판독선'}
                  checked={q.reading!.rows.includes(r.id)}
                  onChange={() => set([...k, 'reading', 'rows'], toggleReading(q.reading!.rows, r.id))}
                />
              ))}
          </>
        )}
        {q.arrow && (
          <Pick
            label="지시선 시작"
            value={q.arrowFrom ?? 'bottom'}
            options={[
              ['top', '위'],
              ['bottom', '아래'],
            ]}
            change={(v) => set([...k, 'arrowFrom'], v)}
          />
        )}
        {q.arrow && num([...k, 'head'], '화살촉 크기', fs * 0.43, 0.1, 140)}
        {num([...k, 'strokeWidth'], '선 굵기', m.strokeWidth ?? 0.93, 0.1, 15)}
        {remove('지점')}
      </>
    )
  }
  function span() {
    const q = spans[j],
      s = q.spec,
      k = ['spans', j]
    function endpoint(side: 'from' | 'to') {
      const a = s[side],
        start = side === 'from',
        name = start ? '시작' : '끝'
      const value = typeof a === 'number' ? 'free' : typeof a === 'string' ? 's:' + a : 'e:' + a.edge
      const ok = (v: number) => (start ? v < q.to : v > q.from)
      const opts: [string, string][] = [['free', '직접 지정']]
      g.edges.forEach((v, n) => {
        if (ok(v)) opts.push(['e:' + n, '경계 ' + n + ' · ' + v])
      })
      sites.forEach(({ spec: t }) => {
        if (ok(t.at)) opts.push(['s:' + t.id, t.id + ' · ' + t.at])
      })
      const parse = (v: string): StripAnchor =>
        v === 'free' ? q[side] : v.startsWith('e:') ? { edge: Number(v.slice(2)) } : v.slice(2)
      return (
        <>
          <Pick label={name + ' 기준'} value={value} options={opts} change={(v) => set([...k, side], parse(v))} />
          {value === 'free' && (
            <Numeric
              name={name + ' 위치'}
              value={q[side]}
              bounds={[start ? -2000 : q.from + 0.001, start ? q.to - 0.001 : 2000, 0.01]}
              change={(v) => set([...k, side], stripSnap(m, j, side, v, false), true)}
            />
          )}
        </>
      )
    }
    return (
      <>
        <p className="science-help">
          연결된 끝은 마름모로 보입니다. Shift를 누르고 끝을 끌면 연결을 풀 수 있습니다.
        </p>
        <Pick
          label="구간 모양"
          options={brackets}
          value={q.style}
          change={(v) => {
            const n = { ...s, style: v as StripSpan['style'] }
            delete n.depth
            set(k, n)
          }}
        />
        {label([...k, 'label'], '구간 표기', s.label, 0, q.dy)}
        {endpoint('from')}
        {endpoint('to')}
        <Pick
          label="방향"
          value={s.side}
          options={[
            ['top', '위'],
            ['bottom', '아래'],
          ]}
          change={(v) => set([...k, 'side'], v)}
        />
        {num([...k, 'gap'], '띠에서 거리', q.gap, 0, 500)}
        {num([...k, 'inset'], '양끝 여백', 0, 0, q.length * 0.45)}
        {num([...k, 'depth'], q.style === 'dimension' ? '화살촉 크기' : '괄호 깊이', q.depth, 0.1, 80)}
        {num([...k, 'strokeWidth'], '선 굵기', m.strokeWidth ?? 0.93, 0.1, 15)}
        {q.style === 'dimension' && (
          <>
            {num([...k, 'extension'], '보조선 연장', fs * 0.42, 0, 280)}
            <Toggle
              label="보조선 파선"
              checked={!!s.dash}
              onChange={(v) => (v ? set([...k, 'dash'], [5, 2]) : clear([...k, 'dash']))}
            />
          </>
        )}
        {remove('구간')}
      </>
    )
  }
  const e = m.envelope
  return (
    <>
      <Section name="구간 띠와 괄호">
        <Pick label="편집할 부분" value={key} options={options} change={(v) => selectPart(v)} />
        {!outline && addRow}
      </Section>
      <Section key={key} name={options.find(([k]) => k === key)?.[1] ?? r.id}>
        {kind === 'diagram'
          ? layout()
          : kind === 'rows'
            ? row()
            : kind === 'bands'
              ? band()
              : kind === 'sites'
                ? site()
                : kind === 'spans'
                  ? span()
                  : e && (
                      <>
                        {num(['envelope', 'rx'], '가로 반지름', e.rx, 0.1, 1500)}
                        {num(['envelope', 'ry'], '세로 반지름', e.ry, 0.1, 1500)}
                        {num(['envelope', 'strokeWidth'], '선 굵기', 1.42, 0.1, 20)}
                        {label(['envelope', 'label'], '아래 표기', e.label, 0, fs * 0.8)}
                        {remove('타원', false, 'diagram')}
                      </>
                    )}
      </Section>
    </>
  )
}
