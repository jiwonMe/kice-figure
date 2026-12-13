import { Plus, Trash2 } from 'lucide-react'
import type { FiberFeature, FiberLabel, NerveDiagramMark } from '../../src/biology/nerve-types'
import { nerveLayout } from '../../src/biology/nerve-geometry'
import { addFiber, addFiberFeature, addSite, nervePart, nerveSheets, removeNervePart } from '../../src/biology/nerve-edit'
import { featureNames } from './nerve-handles'
import type { Path } from '../model'
import { controls, Pick, type ScienceProps } from '../properties/ScienceFields'
import { Numeric, Section } from '../properties/PropertyControls'
import { OffsetFields } from '../properties/OffsetFields'
import { Spreadsheet } from '../charts/Spreadsheet'

export function NerveControls(props: ScienceProps<NerveDiagramMark>) {
  const { mark: m, focusPart, selectPart, dataTab, base, update } = props,
    fields = controls(props)
  const { num, clear, set, toggle } = fields
  const { rows, fs, sites, scale: sz, bottom, value } = nerveLayout(m)
  const key = focusPart && nervePart(m, focusPart) ? focusPart : 'diagram'
  const { kind, i, j } = nervePart(m, key)!
  const options: [string, string][] = [['diagram', '전체 배치']]
  const fibers: [string, string][] = m.fibers.map((q) => [q.id, q.id])
  const ids: [string, string][] = m.sites.map((q) => [q.id, q.id + ' · ' + q.at])
  m.fibers.forEach((q, i) => {
    options.push(['fibers:' + q.id, q.id + ' 섬유'])
    q.features?.forEach((g, j) =>
      options.push(['features:' + i + ':' + j, q.id + ' · ' + featureNames[g.kind] + ' ' + (j + 1)]),
    )
  })
  m.sites.forEach((q) => options.push(['sites:' + q.id, q.id + ' 기준점']))
  if (m.ruler) options.push(['ruler', '거리 눈금'])
  m.distances?.forEach((q, i) => options.push(['distances:' + i, q.from + '–' + q.to + ' 구간']))
  const apply = ({ next, key }: { next: NerveDiagramMark; key: string }) => selectPart(key, next)
  const add = (
    <div className="science-row">
      <button onClick={() => apply(addFiber(m))}>
        <Plus />
        섬유
      </button>
      <button onClick={() => apply(addSite(m))}>
        <Plus />
        기준점
      </button>
    </div>
  )
  if (dataTab) {
    const { sites, rows } = nerveSheets(m, base)
    return (
      <>
        {add}
        <Spreadsheet sheet={sites} title="기준점 거리" update={update} />
        <p className="science-help">눈금이 자동이면 거리와 숫자가 함께 바뀝니다. 위아래 여백은 도판 단위입니다.</p>
        <Spreadsheet sheet={rows} title="섬유 위치와 범위" update={update} />
      </>
    )
  }
  function drop(label: string, disabled = false, target = 'diagram') {
    return (
      <div className="science-row">
        <button onClick={() => selectPart(target)}>{target === 'diagram' ? '전체 배치' : '섬유 편집'}</button>
        <button className="remove" disabled={disabled} onClick={() => selectPart(target, removeNervePart(m, key))}>
          <Trash2 />
          {label} 삭제
        </button>
      </div>
    )
  }
  function label(p: Path, label: string, q?: FiberLabel, dx = 0, dy = 0, circle = false) {
    return <OffsetFields fields={fields} p={p} value={q} label={label} fs={fs} dx={dx} dy={dy} circle={circle} />
  }
  const selected = kind === 'fibers' || kind === 'features' ? i : 0
  const addFeature = (
    <Pick
      label="섬유에 추가"
      value=""
      options={[['', '선택…'], ...(Object.entries(featureNames) as [string, string][])]}
      change={(v) => v && apply(addFiberFeature(m, selected, v as FiberFeature['kind']))}
    />
  )
  function layout() {
    return (
      <>
        <p className="science-help">
          가로선을 끌어 행 간격을 바꾸고 세로선을 끌어 기준점을 옮깁니다. 기준선 위 표시를 선택하면 연결된 구간을
          확인할 수 있습니다.
        </p>
        {num(['unit'], '단위 길이', m.unit, 0.1, 500)}
        {num(['scale'], '기호 크기 배율', sz, 0.1, 10, 0.01)}
        {num(['strokeWidth'], '섬유 굵기', 2, 0.1, 20)}
        {num(['lineWidth'], '기준선 굵기', 0.82, 0.1, 15)}
        {num(['fontSize'], '글자 크기', fs, 1, 100)}
        {num(['x'], '가로 원점')}
        {num(['y'], '세로 원점')}
        <div className="science-row">
          <button
            onClick={() =>
              selectPart(
                'ruler',
                m.ruler ? undefined : { ...m, ruler: { y: bottom + fs * 3, label: { text: '(cm)' } } },
              )
            }
          >
            {m.ruler ? '눈금 편집' : '눈금 추가'}
          </button>
          <button
            disabled={ids.length < 2}
            onClick={() => {
              const list = m.distances ?? []
              const d = {
                row: fibers[0][0],
                from: ids[0][0],
                to: ids[1][0],
                offset: -fs * 0.72,
                label: { text: '1 cm' },
              }
              selectPart('distances:' + list.length, { ...m, distances: [...list, d] })
            }}
          >
            <Plus />
            구간 치수
          </button>
        </div>
        <Pick
          label="섬유 편집"
          value=""
          options={[['', '행 선택…'], ...fibers]}
          change={(v) => v && selectPart('fibers:' + v)}
        />
      </>
    )
  }
  function row() {
    const { spec: f, sw, labelX, scale, variant } = rows[i],
      p = ['fibers', i]
    return (
      <>
        {addFeature}
        {label([...p, 'label'], '섬유 이름', f.label, labelX)}
        {num([...p, 'y'], '행 위치', f.y, -1500, 1500)}
        {num([...p, 'start'], '시작 위치', f.start, -100, f.end - 0.001, 0.01)}
        {num([...p, 'end'], '말단 위치', f.end, f.start + 0.001, 100, 0.01)}
        {toggle([...p, 'plain'], '선만 표시')}
        {!f.plain && (
          <>
            <Pick
              label="가지 모양"
              value={String(variant)}
              options={['첫째', '둘째', '셋째', '방사형'].map((t, i) => [String(i + 1), t])}
              change={(v) => set([...p, 'variant'], Number(v))}
            />
            {num([...p, 'scale'], '세포체 배율', scale, 0.1, 8, 0.01)}
            {toggle([...p, 'hollow'], '세포체 중심 윤곽')}
          </>
        )}
        {num([...p, 'strokeWidth'], '섬유 굵기', sw, (f.coreWidth ?? 0) + 0.01, 16)}
        {num([...p, 'coreWidth'], '안쪽 흰 선', 0, 0, Math.max(0, sw - 0.01))}
        {drop('섬유', rows.length === 1)}
      </>
    )
  }
  function feature() {
    const f = m.fibers[i],
      q = f.features![j],
      p = ['fibers', i, 'features', j],
      a = q.at,
      k = [...p, 'at']
    const linked = typeof a === 'object',
      pos = value(a)
    return (
      <>
        <p className="science-help">
          끌어서 기준점이나 두 지점의 가운데에 맞춥니다. Shift를 누르면 자동 맞춤을 잠시 끕니다.
        </p>
        <Pick
          label="위치 기준"
          value={linked ? 'interval' : typeof a === 'number' ? 'free' : 'site'}
          options={[
            ['free', '직접 지정'],
            ['site', '기준점'],
            ...(ids.length >= 2 ? [['interval', '두 기준점 사이'] as [string, string]] : []),
          ]}
          change={(v) => {
            const sorted = [...m.sites].sort((a, b) => Math.abs(a.at - pos) - Math.abs(b.at - pos))
            set(k, v === 'free' ? pos : v === 'site' ? sorted[0].id : { from: sorted[0].id, to: sorted[1].id })
          }}
        />
        {typeof a === 'number' ? (
          num(k, '거리', a, -100, 100, 0.01)
        ) : typeof a === 'string' ? (
          <Pick label="기준점" options={ids} value={a} change={(v) => set(k, v)} />
        ) : (
          <>
            <Pick
              label="구간 시작"
              options={ids.filter(([v]) => v !== a.to)}
              value={a.from}
              change={(v) => set([...k, 'from'], v)}
            />
            <Pick
              label="구간 끝"
              options={ids.filter(([v]) => v !== a.from)}
              value={a.to}
              change={(v) => set([...k, 'to'], v)}
            />
            {num([...k, 'fraction'], '구간 내 위치', 0.5, 0, 1, 0.001)}
          </>
        )}
        {q.kind === 'stimulus' ? (
          <>
            {num([...p, 'length'], '화살표 길이', fs * 0.98, 0.1, 600)}
            {num([...p, 'headSize'], '화살촉 크기', fs * 0.47, 0.1, 150)}
            {label([...p, 'label'], '윗글', q.label, 0, -fs * 0.59)}
            {label([...p, 'caption'], '아랫글', q.caption, 0, fs * 0.84)}
          </>
        ) : q.kind === 'relay' ? (
          <>
            {num([...p, 'scale'], '세포체 배율', rows[i].scale, 0.1, 8, 0.01)}
            {label([...p, 'label'], '이름', q.label, 0, (q.scale ?? rows[i].scale) * 36)}
          </>
        ) : q.kind === 'break' ? (
          <>
            {num([...p, 'size'], '생략 기호 크기', fs * 0.48, 0.1, 120)}
            {toggle([...p, 'onRuler'], '눈금에도 표시')}
          </>
        ) : (
          <>
            {label([...p, 'label'], '상자 내용', q.label, 0, 0, true)}
            {num([...p, 'width'], '상자 너비', q.width, 1, 300)}
            {num([...p, 'height'], '상자 높이', q.height, 1, 300)}
            {num([...p, 'corner'], '둥근 모서리', 0, 0, Math.min(q.width, q.height) / 2)}
            {num([...p, 'strokeWidth'], '테두리 굵기', 1.48, 0.1, 15)}
          </>
        )}
        {addFeature}
        {drop(featureNames[q.kind], false, 'fibers:' + f.id)}
      </>
    )
  }
  function site() {
    const { spec: q, display } = sites[i],
      p = ['sites', i],
      k = [...p, 'value']
    return (
      <>
        {num([...p, 'at'], '거리', q.at, -100, 100, 0.01)}
        {label([...p, 'label'], '기준점 이름', q.label, 0, fs * 0.52)}
        {toggle([...p, 'hidden'], '기준선 숨기기')}
        {(['from', 'to'] as const).map((w) => (
          <Pick
            key={w}
            label={w === 'from' ? '첫 행' : '끝 행'}
            value={q[w] ?? ''}
            options={[['', '자동'], ...fibers]}
            change={(v) => (v ? set([...p, w], v) : clear([...p, w]))}
          />
        ))}
        {num([...p, 'above'], '위 여백', fs * 0.64, 0, 600)}
        {num([...p, 'below'], '아래 여백', fs * 0.64, 0, 600)}
        <Pick
          label="눈금 숫자"
          value={!q.value ? 'off' : q.value.text === 'auto' ? 'auto' : 'fixed'}
          options={[
            ['auto', '거리에 맞춤'],
            ['fixed', '직접 입력'],
            ['off', '숨기기'],
          ]}
          change={(v) =>
            v === 'off'
              ? clear(k)
              : set(k, { ...display, text: v === 'auto' ? 'auto' : display?.text || String(q.at) })
          }
        />
        {q.value?.text === 'auto' ? (
          <>
            {num([...k, 'dy'], '숫자 세로 이동', fs * 0.62, -300, 300)}
            {num([...k, 'fontSize'], '숫자 크기', fs, 0.1, 120)}
          </>
        ) : (
          q.value && label(k, '고정 눈금', q.value, 0, fs * 0.62, true)
        )}
        {drop('기준점', m.sites.length <= 1)}
      </>
    )
  }
  function distance() {
    const d = m.distances![i],
      p = ['distances', i]
    return (
      <>
        <Pick label="기준 행" options={fibers} value={d.row} change={(v) => set([...p, 'row'], v)} />
        {(['from', 'to'] as const).map((w) => (
          <Pick
            key={w}
            label={w === 'from' ? '시작점' : '끝점'}
            options={ids}
            value={d[w]}
            change={(v) => set([...p, w], v)}
          />
        ))}
        {num([...p, 'offset'], '행에서 거리', d.offset, -300, 300)}
        {num([...p, 'headSize'], '화살촉 크기', fs * 0.47, 0.1, 150)}
        {label([...p, 'label'], '구간 표기', d.label, 0, -fs * 0.62)}
        {drop('구간 치수')}
      </>
    )
  }
  const r = m.ruler
  return (
    <>
      <Section name="신경 섬유와 거리 눈금">
        <Pick label="편집할 부분" value={key} options={options} change={(v) => selectPart(v)} />
        {add}
      </Section>
      <Section key={key} name={options.find(([id]) => id === key)![1]}>
        {kind === 'diagram'
          ? layout()
          : kind === 'fibers'
            ? row()
            : kind === 'features'
              ? feature()
              : kind === 'sites'
                ? site()
                : kind === 'distances'
                  ? distance()
                  : r && (
                      <>
                        {num(['ruler', 'y'], '눈금선 위치', r.y, -1500, 1500)}
                        {num(['ruler', 'height'], '눈금 길이', fs * 0.34, 0.1, 100)}
                        {num(['ruler', 'strokeWidth'], '선 굵기', 0.84, 0.1, 15)}
                        {label(['ruler', 'label'], '단위 표기', r.label, fs * 1.32, fs * 0.57)}
                        {(r.ticks ?? []).map((v, i) => (
                          <div key={i}>
                            <Numeric
                              name={'보조 눈금 ' + (i + 1)}
                              value={v}
                              bounds={[-100, 100, 0.01]}
                              change={(x) => set(['ruler', 'ticks', i], x, true)}
                            />
                            <div className="science-row">
                              <button
                                onClick={() =>
                                  set(
                                    ['ruler', 'ticks'],
                                    r.ticks!.filter((_, j) => j !== i),
                                  )
                                }
                              >
                                <Trash2 />
                                보조 눈금 삭제
                              </button>
                            </div>
                          </div>
                        ))}
                        <div className="science-row">
                          <button
                            onClick={() => set(['ruler', 'ticks'], [...(r.ticks ?? []), m.sites[0].at + 0.5])}
                          >
                            <Plus />
                            보조 눈금
                          </button>
                        </div>
                        {drop('눈금')}
                      </>
                    )}
      </Section>
    </>
  )
}
