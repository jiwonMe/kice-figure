import { t as tr } from '../../src/i18n/index'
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
        title={tr('에너지 준위')}
        update={update}
        sheet={scienceSheet(
          mark.levels,
          [...base, 'levels'],
          [
            { key: 'id', name: tr('준위'), locked: true },
            { key: 'y', name: tr('높이 Y'), numeric: true },
            { key: 'n', name: tr('양자수'), optional: true, numeric: true },
            { key: 'strokeWidth', name: tr('선 두께'), numeric: true, optional: true },
          ],
          (levels) => energyLayout({ ...mark, levels }),
        )}
      />
      {!!mark.transitions?.length && (
        <Spreadsheet
          title={tr('전이')}
          update={update}
          sheet={scienceSheet(
            mark.transitions,
            [...base, 'transitions'],
            [
              { key: 'id', name: tr('전이'), locked: true },
              { key: 'from', name: tr('출발') },
              { key: 'to', name: tr('도착') },
              {
                key: mark.radial ? 'angle' : 'x',
                name: mark.radial ? tr('각도') : tr('위치 X'),
                numeric: true,
                optional: true,
              },
              { key: 'headSize', name: tr('화살촉'), numeric: true, optional: true },
            ],
            (transitions) => energyLayout({ ...mark, transitions }),
          )}
        />
      )}
      {!!mark.bands?.length && (
        <Spreadsheet
          title={tr('에너지띠')}
          update={update}
          sheet={scienceSheet(
            mark.bands,
            [...base, 'bands'],
            [
              { key: 'id', name: tr('띠'), locked: true },
              { key: 'level', name: tr('준위') },
              { key: 'x', name: tr('위치 X'), numeric: true },
              { key: 'width', name: tr('폭'), numeric: true },
              { key: 'height', name: tr('높이'), numeric: true },
              { key: 'occupied', name: tr('점유율'), numeric: true, optional: true },
            ],
            (bands) => energyLayout({ ...mark, bands }),
          )}
        />
      )}
      <p className="science-help px-4">
        {tr('위에서 아래 순서로 준위를 입력합니다. 전이의 출발과 도착에는 준위 ID를 사용하세요.')}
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
    ...levels.map((l): [string, string] => ['levels:' + l.id, tr('준위 {0}', l.id)]),
    ...transitions.map((t): [string, string] => [
      'transitions:' + t.id,
      tr('전이 {0} · {1} → {2}', t.id, t.from, t.to),
    ]),
    ...bands.map((b): [string, string] => ['bands:' + b.id, tr('띠 {0}', b.id)]),
    ...breaks.map((_, i): [string, string] => ['breaks:' + i, tr('생략선 {0}', (i + 1))]),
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
          {tr('{0} 삭제', label)}
        </button>
      </div>
    )
  }
  function placement(k: Path, dx: number, dy: number) {
    return (
      <Section name={tr('문구 배치')} open={false}>
        {num([...k, 'dx'], tr('가로 보정'), dx, -180, 180)}
        {num([...k, 'dy'], tr('세로 보정'), dy, -200, 200)}
        {num([...k, 'fontSize'], tr('글자 크기'), fs, 1, 90)}
        {toggle([...k, 'leader'], tr('지시선'))}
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
        <Section name={tr('준위 {0}', l.id)}>
          {radial ? (
            <>
              {num([...p, 'y'], tr('위쪽에서 거리'), 0, limits.min, limits.max)}
              <p className="science-help">{tr('반지름 {0}', Number((height - l.y).toFixed(2)))}</p>
            </>
          ) : (
            num([...p, 'y'], tr('높이 Y'), 0, limits.min, limits.max)
          )}
          <Toggle
            label={tr('양자수 표시')}
            checked={l.n !== undefined}
            onChange={(on) => {
              const next = { ...l }
              if (on) next.n = levels.length - i
              else delete next.n
              set(p, next)
            }}
          />
          {l.n !== undefined && num([...p, 'n'], tr('양자수 n'), 1, 1, 32, 1)}
          {text([...p, 'energy', 'text'], tr('왼쪽 문구'))}
          {l.energy && placement([...p, 'energy'], -fs, 0)}
          {text([...p, 'state', 'text'], tr('오른쪽 문구'), state?.text)}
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
                {tr('양자수로 자동 표기')}
              </button>
            </div>
          )}
          {choose([...p, 'pattern'], tr('준위선'), { solid: tr('실선'), dash: tr('점선'), hidden: tr('숨김') })}
          {num([...p, 'strokeWidth'], tr('선 두께'), mark.strokeWidth ?? 1.6, 0.1, 8)}
          {radial ? (
            <>
              <Toggle
                label={tr('궤도 전자')}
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
                  {num([...p, 'electron', 'angle'], tr('전자 위치각'), 0, -180, 540)}
                  {num([...p, 'electron', 'radius'], tr('전자 크기'), fs * 0.21, 0.1, 32)}
                  <Toggle
                    label={tr('회전 화살표')}
                    checked={l.electron.clockwise !== undefined}
                    onChange={(on) => {
                      const next = { ...l.electron! }
                      if (on) next.clockwise = false
                      else delete next.clockwise
                      set([...p, 'electron'], next)
                    }}
                  />
                  {l.electron.clockwise !== undefined && toggle([...p, 'electron', 'clockwise'], tr('시계 방향'))}
                </>
              )}
            </>
          ) : (
            <>
              <div className="science-row">
                <button onClick={() => addBand(i, 'above')}>
                  <Plus />
                  {tr('위쪽 띠')}
                </button>
                <button onClick={() => addBand(i, 'below')}>
                  <Plus />
                  {tr('아래쪽 띠')}
                </button>
              </div>
              <Section name={tr('선 구간')} open={false}>
                {num([...p, 'start'], tr('시작 X'), 0, -width, (l.end ?? width) - 1)}
                {num([...p, 'end'], tr('끝 X'), width, (l.start ?? 0) + 1, width * 2)}
                {l.step && (
                  <>
                    {num([...p, 'step', 'x'], tr('굽힘 X'))}
                    {num([...p, 'step', 'y'], tr('연결 Y'))}
                  </>
                )}
              </Section>
            </>
          )}
          {transitions.some((t) => t.from === l.id || t.to === l.id) || bands.some((b) => b.level === l.id) ? (
            <p className="science-help">{tr('준위를 지우면 여기에 연결된 전이와 띠도 지워집니다.')}</p>
          ) : null}
          {remove(tr('준위'), levels.length === 1)}
        </Section>
      )
    }
    if (kind === 'transitions') {
      const t = transitions[i],
        ph = t.photon,
        k = [...p, 'photon']
      return (
        <Section name={tr('전이 {0}', t.id)}>
          <Pick
            label={tr('출발')}
            options={names.filter(([id]) => id !== t.to)}
            value={t.from}
            change={(v) => set(p, connectTransition(t, 'from', v))}
          />
          <Pick
            label={tr('도착')}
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
                label={end === 'from' ? tr('출발 입자') : tr('도착 입자')}
                value={String(selected)}
                options={[
                  ['-1', tr('준위선')],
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
              {tr('방향 반전')}
            </button>
          </div>
          {radial
            ? num(
                [...p, 'angle'],
                tr('각도'),
                transitionAngle(mark, t),
                radial.start ?? 0,
                (radial.start ?? 0) + (radial.sweep ?? 90),
              )
            : (!t.fromCarrier || !t.toCarrier) && num([...p, 'x'], tr('위치 X'), width / 2, 0, width)}
          {text([...p, 'label', 'text'], tr('전이 문구'))}
          {t.label && placement([...p, 'label'], fs * 0.51, 0)}
          {t.endLabel && text([...p, 'endLabel', 'text'], tr('끝점 문구'))}
          {toggle([...p, 'double'], tr('양방향'))}
          {num([...p, 'headSize'], tr('화살촉'), fs * 0.43, 1, 40)}
          {num([...p, 'strokeWidth'], tr('화살표 두께'), 1.24, 0.2, 10)}
          <Toggle
            label={tr('광자')}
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
              {text([...k, 'label', 'text'], tr('광자 문구'))}
              {toggle([...k, 'incoming'], tr('입사 방향'))}
              {num([...k, 'at'], tr('전이선 위치'), 0.5, 0, 1, 0.01)}
              {num([...k, 'gap'], tr('간격'), fs * 0.23, 0, 60)}
              {num([...k, 'angle'], tr('방향 (°)'), 0, -180, 360)}
              {num([...k, 'length'], tr('길이'), fs * 1.4, 2, 150)}
              {num([...k, 'cycles'], tr('파동 수'), 3, 1, 12, 1)}
              {num([...k, 'amplitude'], tr('진폭'), fs * 0.092, 0.1, 16)}
            </>
          )}
          {remove(tr('전이'))}
        </Section>
      )
    }
    if (kind === 'bands') {
      const band = bands[i],
        dots = band.carriers ?? [],
        above = band.side === 'above'
      return (
        <Section name={tr('에너지띠 {0}', band.id)}>
          <Pick
            label={tr('기준 준위')}
            options={names}
            value={band.level}
            change={(v) => change(updateEnergyBand(mark, i, { ...band, level: v }))}
          />
          {choose([...p, 'side'], tr('준위 기준'), { above: tr('위쪽'), below: tr('아래쪽') })}
          {num([...p, 'x'], tr('왼쪽 X'), 0, -width, width)}
          {num([...p, 'width'], tr('폭'), width * 0.6, 1, width * 2)}
          {num([...p, 'height'], tr('높이'), fs, 1, height)}
          {num([...p, 'occupied'], tr('점유율'), above ? 0 : 1, 0, 1, 0.01)}
          {optional(
            [...p, 'fill'],
            tr('채움색'),
            { '#e5e5e5': tr('옅은 회색'), '#ccc': tr('회색'), '#999': tr('진회색') },
            tr('기본'),
          )}
          {text([...p, 'label', 'text'], tr('띠 문구'))}
          {num([...p, 'radius'], tr('전자·양공 크기'), fs * 0.16, 0.1, 40)}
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
              {tr('{0} 균등 배치', above ? tr('전자') : tr('양공'))}
            </button>
            <button
              disabled={!dots.length}
              onClick={() => change(updateEnergyBand(mark, i, { ...band, carriers: dots.slice(0, -1) }))}
            >
              {tr('하나 빼기')}
            </button>
          </div>
          {remove(tr('띠'))}
        </Section>
      )
    }
    return (
      <Section name={tr('생략선')}>
        {num([...p, 'x'], tr('위치 X'))}
        {num([...p, 'y'], tr('위치 Y'))}
        {num([...p, 'width'], tr('폭'), 15, 1, width * 2)}
        {num([...p, 'cycles'], tr('굴곡 수'), 1, 1, 15, 1)}
        {num([...p, 'amplitude'], tr('진폭'), 2.8, 0.1, 24)}
        {num([...p, 'gap'], tr('줄 간격'), 5, 0.1, 50)}
        {remove(tr('생략선'))}
      </Section>
    )
  }
  return (
    <>
      <Section name={tr('준위와 전이')}>
        <p className="science-help">
          {tr('준위선을 끌면 연결된 전이가 따라옵니다. 전이선을 선택하고 양 끝을 다른 준위로 끌거나 화살촉을 눌러 방향을 바꾸세요.')}
        </p>
        <Pick label={tr('선택')} options={list} value={key} change={(v) => selectPart(v)} />
        <div className="science-row">
          <button onClick={() => add('levels')}>
            <Plus />
            {tr('준위')}
          </button>
          <button disabled={levels.length < 2} onClick={() => add('transitions')}>
            <Plus />
            {tr('전이')}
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
              {tr('생략선')}
            </button>
          )}
        </div>
      </Section>
      {fields()}
      <Section name={tr('표현 방식')}>
        {!bands.length && (
          <Toggle label={tr('원형 궤도')} checked={!!radial} onChange={(show) => change(withProjection(mark, show))} />
        )}
        {radial ? (
          <>
            {num(['radial', 'start'], tr('시작각 (°)'), 0, -180, 360)}
            {num(['radial', 'sweep'], tr('호 범위 (°)'), 90, 1, 360)}
            {num(['radial', 'nucleusRadius'], tr('원자핵 반지름'), fs * 0.32, 1, 50)}
            {text(['radial', 'caption', 'text'], tr('원자핵 문구'))}
          </>
        ) : (
          <>
            {toggle(['axis'], tr('에너지축'), true)}
            {text(['title', 'text'], tr('축 제목'))}
            {text(['rightTitle', 'text'], tr('오른쪽 제목'))}
            {num(['axisWidth'], tr('축 두께'), 1.1, 0.1, 8)}
          </>
        )}
      </Section>
      <Section name={tr('배치와 인쇄')} open={false}>
        {num(['x'], tr('위치 X'))}
        {num(['y'], tr('위치 Y'))}
        {!radial && num(['width'], tr('준위 폭'), 250, 1, Math.max(width * 1.5, 500))}
        {num(['height'], tr('높이'), 230, levels.at(-1)!.y + (radial ? 1 : 0), 900)}
        {num(['fontSize'], tr('기본 크기'), 26, 1, 80)}
        {num(['strokeWidth'], tr('기본 선 두께'), 1.6, 0.1, 10)}
      </Section>
    </>
  )
}
