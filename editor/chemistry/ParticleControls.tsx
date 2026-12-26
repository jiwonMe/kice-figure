import { localizedSheet } from '../physics/localized-sheet'
import { t as tr } from '../../src/i18n/index'
import { Plus, Trash2, Copy, RotateCw, Ungroup } from 'lucide-react'
import { Toggle } from '../properties/DialFields'
import type { ParticleSceneMark } from '../../src/chemistry/particle-types'
import { atomSelection, rotateCluster } from '../../src/chemistry/clusters'
import { particleLayout } from '../../src/chemistry/particle-geometry'
import { nextId } from '../../src/science-edit'
import {
  particlePart,
  removeParticlePart,
  addParticle,
  attachParticle,
  particleSheet,
} from '../../src/chemistry/particle-edit'
import { Pick, controls, type ScienceProps } from '../properties/ScienceFields'
import { OffsetFields } from '../properties/OffsetFields'
import { MeasurementFields } from '../properties/MeasurementFields'
import { Section, InspectorText } from '../properties/PropertyControls'
import { Spreadsheet } from '../charts/Spreadsheet'

export function ParticleControls(props: ScienceProps<ParticleSceneMark>) {
  const { mark: m, base, dataTab, focusPart, selectPart, update } = props
  const key = focusPart && particlePart(m, focusPart) ? focusPart : 'diagram'
  const { kind, i } = particlePart(m, key)!,
    fields = controls(props)
  const { num, clear, set, change, text, choose, toggle } = fields
  const { particles, frames, guides, resolve, fs, sw } = particleLayout(m)
  const options: [string, string][] = [['diagram', tr('전체 배치')]]
  const styleOptions = m.species.map((s, j): [string, string] => {
    const label = tr('{0} · {1}개', s.id, particles.filter((t) => t.style === s).length)
    options.push(['species:' + j, tr('종류 {0}', label)])
    return [s.id, label]
  })
  const frameOptions: [string, string][] = [['', tr('구역 밖')]]
  for (const [j, f] of frames.entries()) {
    options.push(['frames:' + j, tr('구역 {0}', f.q.id)])
    frameOptions.push([f.q.id, f.q.id])
  }
  const ids = particles.map(({ q, i }): [string, string] => {
    const t = q.id + ' · ' + q.species + (q.cluster ? ' (' + q.cluster + ')' : '')
    options.push(['particles:' + i, t])
    return [q.id, t]
  })
  for (const { guide: g, i } of guides)
    options.push(['guides:' + i, (g.dots ? tr('점선 결합 ') : tr('보조선 ')) + (i + 1) + (g.label ? ' · ' + g.label : '')])
  const apply = ({ key, next }: { key: string; next: ParticleSceneMark }) => selectPart(key, next)
  const current = kind === 'particles' ? particles[i].q : undefined
  const add = (id = current?.species ?? m.species[0].id) =>
    apply(addParticle(m, id, kind === 'frames' ? frames[i].q.id : current?.frame, current))
  function addStyle() {
    const s = { id: nextId(m.species, 'S'), radius: m.species[0].radius, fill: '#c9c9c9' }
    selectPart('species:' + m.species.length, { ...m, species: [...m.species, s] })
  }
  const steps = (
    <div className="science-row">
      <button onClick={() => add(kind === 'species' ? m.species[i].id : undefined)}>
        <Plus />
        {tr('입자 추가')}
      </button>
      <button onClick={addStyle}>
        <Plus />
        {tr('종류 추가')}
      </button>
      <button
        onClick={() => {
          const frames = m.frames ?? []
          selectPart('frames:' + frames.length, {
            ...m,
            frames: [...frames, { id: nextId(frames, 'F'), x: 0, y: 0, width: fs * 7, height: fs * 6 }],
          })
        }}
      >
        <Plus />
        {tr('구역 추가')}
      </button>
      <button
        onClick={() => {
          const to = { x: (current ? particles[i].x : 0) + fs * 3.5, y: (current ? particles[i].y : 0) - fs * 2.5 }
          const from = current?.id ?? { x: -fs * 3, y: -fs * 2.5 }
          selectPart('guides:' + guides.length, {
            ...m,
            guides: [...(m.guides ?? []), { from, to, kind: 'arrow', surface: !!current }],
          })
        }}
      >
        <Plus />
        {tr('경로 추가')}
      </button>
    </div>
  )
  if (dataTab)
    return (
      <>
        {steps}
        <Spreadsheet title={tr('입자와 위치')} sheet={localizedSheet(particleSheet(m, base))} update={update} />
        <p className="science-help">
          {tr('가로와 세로는 구역 중심을 기준으로 합니다. 반지름을 비우면 종류별 크기를 따릅니다.')}
        </p>
        {styleOptions.map(([id, label]) => (
          <p key={id} className="science-help">
            {label}
          </p>
        ))}
      </>
    )
  const remove = (title: string, disabled = false) => (
    <div className="science-row">
      <button onClick={() => selectPart('diagram')}>{tr('전체 배치')}</button>
      <button
        className="remove"
        disabled={disabled}
        onClick={() => selectPart('diagram', removeParticlePart(m, key))}
      >
        <Trash2 />
        {tr('{0} 삭제', title)}
      </button>
    </div>
  )
  function style() {
    const s = m.species[i],
      p = ['species', i]
    const count = particles.filter((t) => t.style === s).length
    return (
      <>
        <p className="science-help">
          {tr('종류 {0}에 속하는 입자 {1}개의 모양을 조절합니다.', s.id, count)}
        </p>
        {choose([...p, 'shape'], tr('기호'), {
          circle: tr('원'),
          square: tr('정사각형'),
          triangle: tr('삼각형'),
          positive: tr('양전하'),
          negative: tr('음전하'),
          point: tr('점'),
          star: tr('별'),
        })}
        {num([...p, 'radius'], tr('기본 반지름'), s.radius, 0.1, 180)}
        {text([...p, 'fill'], tr('채우기'), s.shape === 'point' ? 'black' : 'white')}
        {text([...p, 'stroke'], tr('윤곽선 색상'), 'black')}
        {num([...p, 'strokeWidth'], tr('윤곽선 두께'), s.shape === 'point' ? 0 : sw, 0, 12, 0.05)}
        {(s.shape === 'positive' || s.shape === 'negative') &&
          num([...p, 'signWidth'], tr('부호 굵기'), Math.max(0.5, s.radius * 0.18), 0.01, 15, 0.05)}
        <Toggle
          label={tr('입체 음영')}
          checked={!!s.highlight}
          onChange={(v) => (v ? set([...p, 'highlight'], 'white') : clear([...p, 'highlight']))}
        />
        {s.highlight && text([...p, 'highlight'], tr('밝은 색'), 'white')}
        <Toggle
          label={tr('중심점')}
          checked={!!s.centerDot}
          onChange={(v) => (v ? set([...p, 'centerDot'], s.radius * 0.18) : clear([...p, 'centerDot']))}
        />
        {s.centerDot && num([...p, 'centerDot'], tr('중심점 반지름'), s.radius * 0.18, 0.1, 28)}
        <Toggle
          label={tr('전자 궤도')}
          checked={!!s.orbit}
          onChange={(v) =>
            v ? set([...p, 'orbit'], { radius: s.radius * 2.2, dot: s.radius * 0.32 }) : clear([...p, 'orbit'])
          }
        />
        {s.orbit && (
          <>
            {num([...p, 'orbit', 'radius'], tr('궤도 반지름'), s.orbit.radius, 0.1, 300)}
            {num([...p, 'orbit', 'dot'], tr('전자 반지름'), s.orbit.dot, 0.1, 80)}
            {num([...p, 'orbit', 'strokeWidth'], tr('궤도 굵기'), s.strokeWidth ?? sw, 0.1, 10, 0.05)}
          </>
        )}
        {remove(tr('종류'), count > 0 || m.species.length === 1)}
      </>
    )
  }
  function body() {
    const active = atomSelection(m, ['particles:' + i])!
    const { q, style: s, r } = particles[i],
      p = ['particles', i]
    return (
      <>
        <Pick
          label={tr('입자 종류')}
          options={styleOptions}
          value={q.species}
          change={(v) => set([...p, 'species'], v)}
        />
        <div className="science-row">
          <button onClick={() => selectPart('species:' + m.species.indexOf(s))}>{tr('종류별 모양 편집')}</button>
          <button
            onClick={() => {
              const { keys, next } = active.duplicate()
              selectPart(keys[0], next)
            }}
          >
            <Copy />
            {active.grouped ? tr('묶음 복제') : tr('복제')}
          </button>
        </div>
        {active.canRelease && (
          <div className="science-row">
            <button onClick={() => set(['particles'], rotateCluster(m, i, -15))}>
              <RotateCw />
              {tr('15° 회전')}
            </button>
            <button onClick={() => change(active.group(true).next)}>
              <Ungroup />
              {tr('묶음 해제')}
            </button>
          </div>
        )}
        {particles.length > 1 && (
          <Pick
            label={tr('점선 결합')}
            value=""
            options={[['', tr('입자 선택')], ...ids.filter(([id]) => id !== q.id)]}
            change={(id) => {
              const j = m.particles.findIndex((t) => t.id === id)
              if (j < 0) return
              const result = atomSelection(m, ['particles:' + i, 'particles:' + j])?.bond()
              if (result) selectPart(result.keys[0], result.next)
            }}
          />
        )}
        <Pick
          label={tr('구역')}
          options={frameOptions}
          value={q.frame ?? ''}
          change={(v) => change(attachParticle(m, i, v))}
        />
        <InspectorText
          name={tr('묶음 이름')}
          value={q.cluster ?? ''}
          change={(v) => (v.trim() ? set([...p, 'cluster'], v, true) : clear([...p, 'cluster']))}
        />
        <p className="science-help">
          {active.grouped
            ? tr('원형 화살표로 묶음을 돌리고 십자 손잡이로 원자 하나만 옮겨요.')
            : tr('Shift로 여러 입자를 고른 뒤 ⌘/Ctrl + G로 묶을 수 있어요.')}
        </p>
        {num([...p, 'x'], tr('가로 위치'))}
        {num([...p, 'y'], tr('세로 위치'))}
        <Toggle
          label={tr('개별 크기')}
          checked={q.radius !== undefined}
          onChange={(v) => (v ? set([...p, 'radius'], r) : clear([...p, 'radius']))}
        />
        {q.radius
          ? num([...p, 'radius'], tr('이 입자 반지름'), r, 0.1, 320)
          : num(['species', m.species.indexOf(s), 'radius'], tr('종류별 반지름'), r, 0.1, 320)}
        <Toggle
          label={tr('이동선')}
          checked={!!q.trail}
          onChange={(v) => (v ? set([...p, 'trail'], { length: r * 1.34 }) : clear([...p, 'trail']))}
        />
        {(q.trail || s.orbit) && num([...p, 'angle'], tr('방향'), 0, -360, 360)}
        {q.trail && (
          <>
            {num([...p, 'trail', 'length'], tr('이동선 길이'), r, 0.1, 150)}
            {num([...p, 'trail', 'gap'], tr('이동선 간격'), r * 0.46, 0, 80)}
            <Toggle
              label={tr('잔상 그라데이션')}
              checked={!!q.trail.soft}
              onChange={(v) => set([...p, 'trail'], { ...q.trail, soft: v, strokeWidth: v ? r * 2 : 0.76 })}
            />
            {num(
              [...p, 'trail', 'strokeWidth'],
              tr('이동선 굵기'),
              q.trail.soft ? r * 2 : 0.76,
              0.1,
              Math.max(12, r * 4),
              0.05,
            )}
          </>
        )}
        <OffsetFields
          label={tr('입자 표기')}
          fields={fields}
          p={[...p, 'label']}
          value={q.label}
          fs={fs}
          dy={r + fs * 0.78}
          circle
          leader
        />
        {remove(tr('입자'))}
      </>
    )
  }
  function frame() {
    const { q, oval } = frames[i],
      p = ['frames', i]
    return (
      <>
        {choose([...p, 'shape'], tr('구역 모양'), { box: tr('사각형과 판'), ellipse: tr('원과 타원') })}
        {num([...p, 'width'], tr('너비'), q.width, 0.1, 1500)}
        {num([...p, 'height'], tr('높이'), q.height, 0.1, 1500)}
        {!oval && num([...p, 'skew'], tr('윗변 기울기'))}
        {num([...p, 'x'], tr('중심 X'))}
        {num([...p, 'y'], tr('중심 Y'))}
        {toggle([...p, 'clip'], tr('구역 밖 입자 자르기'))}
        {num([...p, 'strokeWidth'], tr('테두리'), sw, 0, 15, 0.05)}
        <InspectorText
          name={tr('채우기')}
          value={q.fill ?? ''}
          change={(v) => (v.trim() ? set([...p, 'fill'], v, true) : clear([...p, 'fill']))}
        />
        <Toggle
          label={tr('점선')}
          checked={!!q.dash}
          onChange={(v) => (v ? set([...p, 'dash'], [4, 3]) : clear([...p, 'dash']))}
        />
        <OffsetFields
          label={tr('안쪽 표기')}
          value={q.label}
          fields={fields}
          fs={fs}
          p={[...p, 'label']}
          circle
          leader
        />
        <OffsetFields
          label={tr('제목')}
          value={q.caption}
          fields={fields}
          fs={fs}
          p={[...p, 'caption']}
          dy={fs * 0.94}
          circle
        />
        {remove(tr('구역'))}
      </>
    )
  }
  function track() {
    const { guide: g } = guides[i],
      p = ['guides', i]
    return (
      <>
        {(!g.kind || g.kind === 'line') && !g.wave && (
          <Toggle
            label={tr('점선 결합')}
            checked={!!g.dots}
            onChange={(on) =>
              on ? set([...p, 'dots'], { radius: fs * 0.065, spacing: fs * 0.26 }) : clear([...p, 'dots'])
            }
          />
        )}
        {g.dots && (!g.kind || g.kind === 'line') && (
          <>
            {num([...p, 'dots', 'radius'], tr('점 반지름'), fs * 0.065, 0.1, 32, 0.1)}
            <Toggle
              label={tr('점 개수 고정')}
              checked={!!g.dots.count}
              onChange={(on) =>
                on
                  ? set([...p, 'dots', 'count'], guides[i].dots?.points.length || 3)
                  : clear([...p, 'dots', 'count'])
              }
            />
            {g.dots.count
              ? num([...p, 'dots', 'count'], tr('점 개수'), 3, 1, 128, 1)
              : num([...p, 'dots', 'spacing'], tr('점 간격'), g.dots.radius * 4, 0.1, 160, 0.1)}
            <OffsetFields
              fields={fields}
              p={[...p, 'dots', 'tag']}
              label={tr('결합 표기')}
              value={g.dots.tag}
              fs={fs}
              dx={fs * 2}
              dy={-fs * 2}
              leader
              circle
            />
          </>
        )}
        <MeasurementFields
          value={g}
          p={p}
          fs={fs}
          fields={fields}
          ids={ids}
          position={resolve}
          extra={(point, path) =>
            typeof point === 'string' || !frames.length ? null : (
              <Pick
                label={path.at(-1) === 'from' ? tr('시작점 구역') : tr('끝점 구역')}
                value={point.frame ?? ''}
                options={frameOptions}
                change={(id) => {
                  const frame = frames.find((f) => f.q.id === id)?.q
                  const at = resolve(point)
                  set(path, {
                    x: at.x - (frame?.x ?? 0),
                    y: at.y - (frame?.y ?? 0),
                    ...(frame ? { frame: id } : {}),
                  })
                }}
              />
            )
          }
        />
        {toggle([...p, 'foreground'], tr('입자 앞에 그리기'), g.kind === 'dimension')}
        {g.kind !== 'dimension' && (
          <>
            {toggle([...p, 'surface'], tr('입자 가장자리에서 시작'))}
            {num([...p, 'startGap'], tr('시작 여백'), 0, 0, 500)}
            {num([...p, 'endGap'], tr('끝 여백'), 0, 0, 500)}
            {!g.dots && (!g.kind || g.kind === 'line' || g.kind === 'arrow') && (
              <>
                <Toggle
                  label={tr('물결 경로')}
                  checked={!!g.wave}
                  onChange={(v) =>
                    v ? set([...p, 'wave'], { cycles: 3, amplitude: fs * 0.15 }) : clear([...p, 'wave'])
                  }
                />
                {g.wave && (
                  <>
                    {num([...p, 'wave', 'cycles'], tr('물결 수'), 3, 1, 128, 1)}
                    {num([...p, 'wave', 'amplitude'], tr('진폭'), 3, 0.1, 100)}
                  </>
                )}
              </>
            )}
          </>
        )}
        {remove(tr('보조선'))}
      </>
    )
  }
  return (
    <Section name={tr('입자 모형과 경로')}>
      <Pick label={tr('편집 대상')} value={key} options={options} change={selectPart} />
      {steps}
      {kind === 'particles' ? (
        body()
      ) : kind === 'species' ? (
        style()
      ) : kind === 'frames' ? (
        frame()
      ) : kind === 'guides' ? (
        track()
      ) : (
        <>
          <p className="science-help">
            {tr('입자를 선택하면 크기와 움직임을 조절할 수 있습니다. 구역의 테두리를 끌면 구역에 속한 입자들이 함께 움직입니다.')}
          </p>
          <div className="science-row">
            {styleOptions.map(([id, v], i) => (
              <button key={id} onClick={() => selectPart('species:' + i)}>
                {v}
              </button>
            ))}
          </div>
          {num(['fontSize'], tr('글자 크기'), fs, 1, 120)}
          {num(['strokeWidth'], tr('선 굵기'), sw, 0.1, 15, 0.05)}
          {num(['x'], tr('전체 X'))}
          {num(['y'], tr('전체 Y'))}
        </>
      )}
    </Section>
  )
}
