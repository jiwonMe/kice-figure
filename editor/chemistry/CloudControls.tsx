import { useState } from 'react'
import { Plus, Trash2 } from 'lucide-react'
import type { PointCloudMark } from '../../src/chemistry/cloud-types'
import { cloudLayout } from '../../src/chemistry/cloud-geometry'
import { cloudPart, removeCloudPart, cloudSheet } from '../../src/chemistry/cloud-edit'
import { Pick, controls, type ScienceProps } from '../properties/ScienceFields'
import { OffsetFields } from '../properties/OffsetFields'
import { Section } from '../properties/PropertyControls'
import { Spreadsheet } from '../charts/Spreadsheet'

export function CloudControls(props: ScienceProps<PointCloudMark>) {
  const { mark: m, base, focusPart, selectPart, update, dataTab } = props
  const [page, setPage] = useState(0)
  const key = focusPart && cloudPart(m, focusPart) ? focusPart : 'diagram'
  const { kind, i } = cloudPart(m, key)!
  const f = controls(props),
    { num, choose, text, clear } = f
  const { layers, axes, fs, sw, dot } = cloudLayout(m)
  const options: [string, string][] = [['diagram', '전체 배치']]
  for (const [j, g] of layers.entries()) options.push(['layer:' + j, j + 1 + '번 분포 · ' + g.count + '개'])
  for (const { q, i } of axes) options.push(['axis:' + i, i + 1 + '번 좌표축 · ' + (q.label?.text ?? '')])
  if (m.caption) options.push(['caption', '제목'])
  const [selectedLayer, selectLayer] = useState(kind === 'layer' ? i : 0)
  const index = dataTab ? Math.min(layers.length - 1, selectedLayer) : kind === 'layer' ? i : 0
  const { q, count } = layers[index],
    p = ['layers', index]
  if (dataTab) {
    const pages = Math.ceil(count / 250),
      n = Math.min(page, pages - 1)
    return (
      <>
        <Pick
          label="점 분포"
          options={options.slice(1, 1 + layers.length)}
          value={'layer:' + index}
          change={(v) => {
            setPage(0)
            selectLayer(+v.slice(6))
          }}
        />
        {pages > 1 && (
          <Pick
            label="행 범위"
            options={Array.from({ length: pages }, (_, i) => [
              String(i),
              i * 250 + 1 + ' – ' + Math.min(count, (i + 1) * 250),
            ])}
            value={String(n)}
            change={(v) => setPage(+v)}
          />
        )}
        <p className="science-help">
          위치는 중심에서 각 반경을 기준으로 한 비율입니다. 셀을 수정하면 자동 분포가 고정 좌표로 전환됩니다.
        </p>
        <Spreadsheet key={n} title="점 좌표" sheet={cloudSheet(m, base, index, n * 250)} update={update} />
      </>
    )
  }
  const caption = <OffsetFields label="제목" fields={f} p={['caption']} value={m.caption} fs={fs} dy={fs * 0.89} />
  const remove = (label: string, disabled = false) => (
    <div className="science-row">
      <button onClick={() => selectPart('diagram')}>전체 배치</button>
      <button
        className="remove"
        disabled={disabled}
        onClick={() => selectPart('diagram', removeCloudPart(m, key))}
      >
        <Trash2 />
        {label} 삭제
      </button>
    </div>
  )
  function axis() {
    const { q, normal, head } = axes[i],
      p = ['axes', i]
    return (
      <>
        <OffsetFields
          label="축 이름"
          fields={f}
          p={[...p, 'label']}
          value={q.label}
          fs={fs}
          dx={normal.x}
          dy={normal.y}
        />
        {num([...p, 'angle'], '방향', q.angle, -360, 360)}
        {num([...p, 'length'], '축 길이', q.length, 0.1, 1200)}
        {num([...p, 'back'], '반대 방향 길이', 0, 0, 1200)}
        {num([...p, 'strokeWidth'], '축 두께', sw, 0.1, 12, 0.05)}
        {num([...p, 'headSize'], '화살촉 길이', head, 0.1, 120)}
        {remove('축')}
      </>
    )
  }
  return (
    <Section name="점 분포와 전자 구름">
      <Pick label="편집 대상" value={key} options={options} change={selectPart} />
      {kind === 'axis' ? (
        axis()
      ) : kind === 'caption' ? (
        caption
      ) : (
        <>
          <p className="science-help">
            타원을 끌어 점의 중심을 옮깁니다. 반경을 바꿀 때 Shift를 누르면 비율이 유지됩니다. 안쪽 원으로 퍼짐을
            조절합니다.
          </p>
          {q.samples ? (
            <>
              <p className="science-help">고정 좌표 {count}개 · 데이터 탭에서 좌표를 편집하세요.</p>
              <div className="science-row">
                <button onClick={() => clear([...p, 'samples'])}>고정 좌표를 자동 분포로 교체</button>
              </div>
            </>
          ) : (
            <>
              {choose([...p, 'profile'], '분포 모양', {
                normal: '정규 분포',
                central: '중심 집중',
                uniform: '균일 분포',
                pair: '두 갈래',
                ring: '고리',
              })}
              {num([...p, 'count'], '점 개수', count, 1, 20000, 1)}
              {q.profile !== 'uniform' && num([...p, 'spread'], '퍼짐', 0.255, 0.005, 1, 0.005)}
              {num([...p, 'seed'], '난수 시드', 1, 0, 100000, 1)}
            </>
          )}
          {num([...p, 'dot'], '점 반지름', dot, 0.01, 40, 0.01)}
          {text([...p, 'fill'], '점 색상', 'black')}
          {num([...p, 'rx'], '가로 반경', q.rx, 0.1, 1200)}
          {num([...p, 'ry'], '세로 반경', q.ry, 0.1, 1200)}
          {num([...p, 'angle'], '회전', 0, -360, 360)}
          {num([...p, 'x'], '중심 X')}
          {num([...p, 'y'], '중심 Y')}
          <OffsetFields
            label="분포 표기"
            value={q.label}
            fields={f}
            p={[...p, 'label']}
            fs={fs}
            dy={fs * 0.8}
            leader
          />
          {kind === 'layer' ? (
            remove('분포', layers.length === 1)
          ) : (
            <>
              {caption}
              {num(['x'], '원점 X')}
              {num(['y'], '원점 Y')}
              {num(['fontSize'], '글자 크기', fs, 1, 120)}
            </>
          )}
        </>
      )}
      <div className="science-row">
        <button
          onClick={() =>
            selectPart('layer:' + layers.length, {
              ...m,
              layers: [
                ...m.layers,
                { x: q.x + q.rx, y: q.y, rx: q.rx * 0.6, ry: q.ry * 0.6, seed: layers.length + 1, count: 640 },
              ],
            })
          }
        >
          <Plus />
          분포 추가
        </button>
        <button
          onClick={() =>
            selectPart('axis:' + axes.length, {
              ...m,
              axes: [...(m.axes ?? []), { angle: axes.length * 45, length: q.rx * 1.2 }],
            })
          }
        >
          <Plus />축 추가
        </button>
      </div>
    </Section>
  )
}
