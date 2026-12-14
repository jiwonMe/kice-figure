import { Toggle } from '../properties/DialFields'
import { ArrowDownUp, Plus, Trash2 } from 'lucide-react'
import {
  addLevel,
  addTransition,
  energyPart,
  removeEnergyPart,
  withProjection,
  reverseTransition,
  connectTransition,
  updateEnergyBand,
} from '../../src/chemistry/energy-edit'
import { energyLayout, energyState, levelRange, transitionAngle } from '../../src/chemistry/energy-geometry'
import type { EnergyLevelsMark, EnergyBand } from '../../src/chemistry/energy-types'
import { nextId, scienceSheet } from '../../src/science-edit'
import { Section } from '../properties/PropertyControls'
import { controls, Pick, type ScienceProps } from '../properties/ScienceFields'
import { Spreadsheet } from '../charts/Spreadsheet'
import type { Path } from '../model'

type Props = ScienceProps<EnergyLevelsMark>
function Data({ mark, base, update }: Props) {
  return (
    <>
      <Spreadsheet
        title="에너지 준위"
        update={update}
        sheet={scienceSheet(
          mark.levels,
          [...base, 'levels'],
          [
            { key: 'id', name: '준위', locked: true },
            { key: 'y', name: '높이 Y', numeric: true },
            { key: 'n', name: '양자수', optional: true, numeric: true },
            { key: 'strokeWidth', name: '선 두께', numeric: true, optional: true },
          ],
          (levels) => energyLayout({ ...mark, levels }),
        )}
      />
      {!!mark.transitions?.length && (
        <Spreadsheet
          title="전이"
          update={update}
          sheet={scienceSheet(
            mark.transitions,
            [...base, 'transitions'],
            [
              { key: 'id', name: '전이', locked: true },
              { key: 'from', name: '출발' },
              { key: 'to', name: '도착' },
              {
                key: mark.radial ? 'angle' : 'x',
                name: mark.radial ? '각도' : '위치 X',
                numeric: true,
                optional: true,
              },
              { key: 'headSize', name: '화살촉', numeric: true, optional: true },
            ],
            (transitions) => energyLayout({ ...mark, transitions }),
          )}
        />
      )}
      {!!mark.bands?.length && (
        <Spreadsheet
          title="에너지띠"
          update={update}
          sheet={scienceSheet(
            mark.bands,
            [...base, 'bands'],
            [
              { key: 'id', name: '띠', locked: true },
              { key: 'level', name: '준위' },
              { key: 'x', name: '위치 X', numeric: true },
              { key: 'width', name: '폭', numeric: true },
              { key: 'height', name: '높이', numeric: true },
              { key: 'occupied', name: '점유율', numeric: true, optional: true },
            ],
            (bands) => energyLayout({ ...mark, bands }),
          )}
        />
      )}
      <p className="science-help px-4">
        위에서 아래 순서로 준위를 입력합니다. 전이의 출발과 도착에는 준위 ID를 사용하세요.
      </p>
    </>
  )
}

export function EnergyControls(props: Props) {
  const { mark, focusPart, selectPart, dataTab } = props
  if (dataTab) return <Data {...props} />
  const { levels, transitions = [], bands = [], breaks = [], fontSize: fs = 26, width, height, radial } = mark
  const { text, num, toggle, choose, optional, set, change } = controls(props)
  const names: [string, string][] = levels.map((l) => [l.id, l.id + (l.n ? ' · n = ' + l.n : '')])
  const list: [string, string][] = [
    ...levels.map((l): [string, string] => ['levels:' + l.id, '준위 ' + l.id]),
    ...transitions.map((t): [string, string] => [
      'transitions:' + t.id,
      '전이 ' + t.id + ' · ' + t.from + ' → ' + t.to,
    ]),
    ...bands.map((b): [string, string] => ['bands:' + b.id, '띠 ' + b.id]),
    ...breaks.map((_, i): [string, string] => ['breaks:' + i, '생략선 ' + (i + 1)]),
  ]
  const key = focusPart || list[0][0],
    sel = energyPart(mark, key)
  const addBand = (i: number, side: EnergyBand['side']) => {
    const id = nextId(bands, 'B')
    const item: EnergyBand = {
      id,
      side,
      level: levels[i].id,
      x: width * 0.16,
      width: width * 0.63,
      height: fs * 1.4,
      carriers: [0.5],
    }
    selectPart('bands:' + id, { ...mark, bands: [...bands, item] })
  }
  function add(kind: 'levels' | 'transitions') {
    const { id, next } =
      kind === 'levels' ? addLevel(mark) : addTransition(mark, sel?.kind === 'levels' ? sel.i : 0)
    selectPart(kind + ':' + id, next)
  }
  function remove(label: string, disabled = false) {
    return (
      <div className="science-row">
        <button className="remove" disabled={disabled} onClick={() => selectPart('', removeEnergyPart(mark, key))}>
          <Trash2 />
          {label} 삭제
        </button>
      </div>
    )
  }
  function placement(k: Path, dx: number, dy: number) {
    return (
      <Section name="문구 배치" open={false}>
        {num([...k, 'dx'], '가로 보정', dx, -180, 180)}
        {num([...k, 'dy'], '세로 보정', dy, -200, 200)}
        {num([...k, 'fontSize'], '글자 크기', fs, 1, 90)}
        {toggle([...k, 'leader'], '지시선')}
      </Section>
    )
  }
  function fields() {
    if (!sel) return null
    const { kind, i } = sel,
      p = [kind, i]
    if (kind === 'levels') {
      const l = levels[i],
        limits = levelRange(mark, i),
        state = energyState(l)
      return (
        <Section name={'준위 ' + l.id}>
          {radial ? (
            <>
              {num([...p, 'y'], '위쪽에서 거리', 0, limits.min, limits.max)}
              <p className="science-help">반지름 {Number((height - l.y).toFixed(2))}</p>
            </>
          ) : (
            num([...p, 'y'], '높이 Y', 0, limits.min, limits.max)
          )}
          <Toggle
            label="양자수 표시"
            checked={l.n !== undefined}
            onChange={(on) => {
              const next = { ...l }
              if (on) next.n = levels.length - i
              else delete next.n
              set(p, next)
            }}
          />
          {l.n !== undefined && num([...p, 'n'], '양자수 n', 1, 1, 32, 1)}
          {text([...p, 'energy', 'text'], '왼쪽 문구')}
          {l.energy && placement([...p, 'energy'], -fs, 0)}
          {text([...p, 'state', 'text'], '오른쪽 문구', state?.text)}
          {l.state && placement([...p, 'state'], fs * 1.18, 0)}
          {l.state && l.n && (
            <div className="science-row">
              <button
                onClick={() => {
                  const next = { ...l }
                  delete next.state
                  set(p, next)
                }}
              >
                양자수로 자동 표기
              </button>
            </div>
          )}
          {choose([...p, 'pattern'], '준위선', { solid: '실선', dash: '점선', hidden: '숨김' })}
          {num([...p, 'strokeWidth'], '선 두께', mark.strokeWidth ?? 1.6, 0.1, 8)}
          {radial ? (
            <>
              <Toggle
                label="궤도 전자"
                checked={!!l.electron}
                onChange={(on) => {
                  const next = { ...l }
                  if (on) next.electron = { angle: (radial.start ?? 0) + (radial.sweep ?? 90) / 2 }
                  else delete next.electron
                  set(p, next)
                }}
              />
              {l.electron && (
                <>
                  {num([...p, 'electron', 'angle'], '전자 위치각', 0, -180, 540)}
                  {num([...p, 'electron', 'radius'], '전자 크기', fs * 0.21, 0.1, 32)}
                  <Toggle
                    label="회전 화살표"
                    checked={l.electron.clockwise !== undefined}
                    onChange={(on) => {
                      const next = { ...l.electron! }
                      if (on) next.clockwise = false
                      else delete next.clockwise
                      set([...p, 'electron'], next)
                    }}
                  />
                  {l.electron.clockwise !== undefined && toggle([...p, 'electron', 'clockwise'], '시계 방향')}
                </>
              )}
            </>
          ) : (
            <>
              <div className="science-row">
                <button onClick={() => addBand(i, 'above')}>
                  <Plus />
                  위쪽 띠
                </button>
                <button onClick={() => addBand(i, 'below')}>
                  <Plus />
                  아래쪽 띠
                </button>
              </div>
              <Section name="선 구간" open={false}>
                {num([...p, 'start'], '시작 X', 0, -width, (l.end ?? width) - 1)}
                {num([...p, 'end'], '끝 X', width, (l.start ?? 0) + 1, width * 2)}
                {l.step && (
                  <>
                    {num([...p, 'step', 'x'], '굽힘 X')}
                    {num([...p, 'step', 'y'], '연결 Y')}
                  </>
                )}
              </Section>
            </>
          )}
          {transitions.some((t) => t.from === l.id || t.to === l.id) || bands.some((b) => b.level === l.id) ? (
            <p className="science-help">준위를 지우면 여기에 연결된 전이와 띠도 지워집니다.</p>
          ) : null}
          {remove('준위', levels.length === 1)}
        </Section>
      )
    }
    if (kind === 'transitions') {
      const t = transitions[i],
        ph = t.photon,
        k = [...p, 'photon']
      return (
        <Section name={'전이 ' + t.id}>
          <Pick
            label="출발"
            options={names.filter(([id]) => id !== t.to)}
            value={t.from}
            change={(v) => set(p, connectTransition(t, 'from', v))}
          />
          <Pick
            label="도착"
            options={names.filter(([id]) => id !== t.from)}
            value={t.to}
            change={(v) => set(p, connectTransition(t, 'to', v))}
          />
          {(['from', 'to'] as const).map((end) => {
            const field = end === 'from' ? 'fromCarrier' : 'toCarrier'
            const entries = bands
              .filter((b) => b.level === t[end])
              .flatMap((b) => (b.carriers ?? []).map((_, index) => ({ band: b.id, index })))
            if (!entries.length) return null
            const selected = entries.findIndex((x) => x.band === t[field]?.band && x.index === t[field]?.index)
            return (
              <Pick
                key={field}
                label={end === 'from' ? '출발 입자' : '도착 입자'}
                value={String(selected)}
                options={[
                  ['-1', '준위선'],
                  ...entries.map((q, j): [string, string] => [String(j), q.band + ' · ' + (q.index + 1)]),
                ]}
                change={(v) => {
                  const next = { ...t }
                  if (+v === -1) delete next[field]
                  else next[field] = entries[+v]
                  set(p, next)
                }}
              />
            )
          })}
          <div className="science-row">
            <button onClick={() => set(p, reverseTransition(t))}>
              <ArrowDownUp />
              방향 반전
            </button>
          </div>
          {radial
            ? num(
                [...p, 'angle'],
                '각도',
                transitionAngle(mark, t),
                radial.start ?? 0,
                (radial.start ?? 0) + (radial.sweep ?? 90),
              )
            : (!t.fromCarrier || !t.toCarrier) && num([...p, 'x'], '위치 X', width / 2, 0, width)}
          {text([...p, 'label', 'text'], '전이 문구')}
          {t.label && placement([...p, 'label'], fs * 0.51, 0)}
          {t.endLabel && text([...p, 'endLabel', 'text'], '끝점 문구')}
          {toggle([...p, 'double'], '양방향')}
          {num([...p, 'headSize'], '화살촉', fs * 0.43, 1, 40)}
          {num([...p, 'strokeWidth'], '화살표 두께', 1.24, 0.2, 10)}
          <Toggle
            label="광자"
            checked={!!ph}
            onChange={(on) => {
              const next = { ...t }
              if (on) next.photon = { label: { text: '*f*' } }
              else delete next.photon
              set(p, next)
            }}
          />
          {ph && (
            <>
              {text([...k, 'label', 'text'], '광자 문구')}
              {toggle([...k, 'incoming'], '입사 방향')}
              {num([...k, 'at'], '전이선 위치', 0.5, 0, 1, 0.01)}
              {num([...k, 'gap'], '간격', fs * 0.23, 0, 60)}
              {num([...k, 'angle'], '방향 (°)', 0, -180, 360)}
              {num([...k, 'length'], '길이', fs * 1.4, 2, 150)}
              {num([...k, 'cycles'], '파동 수', 3, 1, 12, 1)}
              {num([...k, 'amplitude'], '진폭', fs * 0.092, 0.1, 16)}
            </>
          )}
          {remove('전이')}
        </Section>
      )
    }
    if (kind === 'bands') {
      const band = bands[i],
        dots = band.carriers ?? [],
        above = band.side === 'above'
      return (
        <Section name={'에너지띠 ' + band.id}>
          <Pick
            label="기준 준위"
            options={names}
            value={band.level}
            change={(v) => change(updateEnergyBand(mark, i, { ...band, level: v }))}
          />
          {choose([...p, 'side'], '준위 기준', { above: '위쪽', below: '아래쪽' })}
          {num([...p, 'x'], '왼쪽 X', 0, -width, width)}
          {num([...p, 'width'], '폭', width * 0.6, 1, width * 2)}
          {num([...p, 'height'], '높이', fs, 1, height)}
          {num([...p, 'occupied'], '점유율', above ? 0 : 1, 0, 1, 0.01)}
          {optional(
            [...p, 'fill'],
            '채움색',
            { '#e5e5e5': '옅은 회색', '#ccc': '회색', '#999': '진회색' },
            '기본',
          )}
          {text([...p, 'label', 'text'], '띠 문구')}
          {num([...p, 'radius'], '전자·양공 크기', fs * 0.16, 0.1, 40)}
          <div className="science-row">
            <button
              onClick={() =>
                set(
                  [...p, 'carriers'],
                  Array.from({ length: dots.length + 1 }, (_, j) => (j + 1) / (dots.length + 2)),
                )
              }
            >
              <Plus />
              {above ? '전자' : '양공'} 균등 배치
            </button>
            <button
              disabled={!dots.length}
              onClick={() => change(updateEnergyBand(mark, i, { ...band, carriers: dots.slice(0, -1) }))}
            >
              하나 빼기
            </button>
          </div>
          {remove('띠')}
        </Section>
      )
    }
    return (
      <Section name="생략선">
        {num([...p, 'x'], '위치 X')}
        {num([...p, 'y'], '위치 Y')}
        {num([...p, 'width'], '폭', 15, 1, width * 2)}
        {num([...p, 'cycles'], '굴곡 수', 1, 1, 15, 1)}
        {num([...p, 'amplitude'], '진폭', 2.8, 0.1, 24)}
        {num([...p, 'gap'], '줄 간격', 5, 0.1, 50)}
        {remove('생략선')}
      </Section>
    )
  }
  return (
    <>
      <Section name="준위와 전이">
        <p className="science-help">
          준위선을 끌면 연결된 전이가 따라옵니다. 전이선을 선택하고 양 끝을 다른 준위로 끌거나 화살촉을 눌러 방향을
          바꾸세요.
        </p>
        <Pick label="선택" options={list} value={key} change={(v) => selectPart(v)} />
        <div className="science-row">
          <button onClick={() => add('levels')}>
            <Plus />
            준위
          </button>
          <button disabled={levels.length < 2} onClick={() => add('transitions')}>
            <Plus />
            전이
          </button>
          {!radial && (
            <button
              onClick={() =>
                selectPart('breaks:' + breaks.length, {
                  ...mark,
                  breaks: [...breaks, { x: -8, y: height * 0.5, width: 16 }],
                })
              }
            >
              <Plus />
              생략선
            </button>
          )}
        </div>
      </Section>
      {fields()}
      <Section name="표현 방식">
        {!bands.length && (
          <Toggle label="원형 궤도" checked={!!radial} onChange={(show) => change(withProjection(mark, show))} />
        )}
        {radial ? (
          <>
            {num(['radial', 'start'], '시작각 (°)', 0, -180, 360)}
            {num(['radial', 'sweep'], '호 범위 (°)', 90, 1, 360)}
            {num(['radial', 'nucleusRadius'], '원자핵 반지름', fs * 0.32, 1, 50)}
            {text(['radial', 'caption', 'text'], '원자핵 문구')}
          </>
        ) : (
          <>
            {toggle(['axis'], '에너지축', true)}
            {text(['title', 'text'], '축 제목')}
            {text(['rightTitle', 'text'], '오른쪽 제목')}
            {num(['axisWidth'], '축 두께', 1.1, 0.1, 8)}
          </>
        )}
      </Section>
      <Section name="배치와 인쇄" open={false}>
        {num(['x'], '위치 X')}
        {num(['y'], '위치 Y')}
        {!radial && num(['width'], '준위 폭', 250, 1, Math.max(width * 1.5, 500))}
        {num(['height'], '높이', 230, levels.at(-1)!.y + (radial ? 1 : 0), 900)}
        {num(['fontSize'], '기본 크기', 26, 1, 80)}
        {num(['strokeWidth'], '기본 선 두께', 1.6, 0.1, 10)}
      </Section>
    </>
  )
}
