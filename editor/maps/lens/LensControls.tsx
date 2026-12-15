import { Trash2, ZoomIn } from 'lucide-react'
import { SearchSelect } from '@/components/ui/search-select'
import type { KoreaMapMark } from '../../../src/maps/korea-map'
import type { MapLens } from '../../../src/maps/lens/model'
import { lensSource } from '../../../src/maps/lens/geometry'
import { patchLens, removeLens } from '../../../src/maps/lens/edit'
import type { Studio } from '../useMapStudio'
import { Measure, Toggle } from '../MapInputs'

export function LensControls({ s, m }: { s: Studio; m: KoreaMapMark }) {
  const list = m.lenses ?? []
  const i = Math.max(0, Math.min(s.detailIndex, list.length - 1))
  const q = list[i]
  if (!q) return null
  const update = (v: Partial<MapLens>, key?: string) =>
    s.change(patchLens(m, i, v), [], key && 'lens-' + i + '-' + key)
  return (
    <section className="ms-section">
      <h3>
        <ZoomIn />
        원형 확대도
        <button
          aria-label="원형 확대도 삭제"
          title="원형 확대도 삭제"
          onClick={() => {
            s.change(removeLens(m, i), [])
            s.focusDetail(Math.min(i, list.length - 2))
          }}
        >
          <Trash2 />
        </button>
      </h3>
      {list.length > 1 && (
        <SearchSelect aria-label="편집할 확대도" value={String(i)} onValueChange={(v) => s.focusDetail(Number(v))}>
          {list.map((p, j) => (
            <option key={j} value={j}>
              원형 확대도 {j + 1} · {p.zoom.toFixed(1)}배
            </option>
          ))}
        </SearchSelect>
      )}
      <p>테두리를 끌어 창을 옮기세요. 원 안에서 클릭하면 지역이 선택되고, 끌면 지도가 이동합니다.</p>
      {!lensSource(m, q).visible && <p className="ms-note">원본 위치가 지도 밖에 있어 연결선을 숨겼습니다.</p>}
      <Measure
        name="확대 배율"
        min={1}
        max={40}
        value={q.zoom}
        unit="×"
        onChange={(zoom, k) => update({ zoom }, k)}
      />
      <Measure
        name="확대도 지름"
        min={1}
        max={4000}
        value={q.radius * 2}
        unit="px"
        onChange={(d, k) => update({ radius: d / 2 }, k)}
      />
      <div className="ms-row">
        <span>연결선</span>
        <SearchSelect
          aria-label="확대도 연결선"
          value={q.links ?? 'tangent'}
          onValueChange={(v) => update({ links: v as MapLens['links'] })}
        >
          <option value="tangent">양쪽 접선</option>
          <option value="center">가운데 한 줄</option>
          <option value="none">없음</option>
        </SearchSelect>
      </div>
      <Measure
        name="원 테두리 굵기"
        value={q.frameWidth ?? 1.1}
        onChange={(frameWidth, k) => update({ frameWidth }, k)}
      />
      {q.links !== 'none' && (
        <Measure
          name="연결선 굵기"
          value={q.linkWidth ?? 0.85}
          onChange={(linkWidth, k) => update({ linkWidth }, k)}
        />
      )}
      <Toggle checked={!!q.dash?.length} change={(v) => update({ dash: v ? [5, 2.5] : undefined })}>
        점선 테두리
      </Toggle>
      <Toggle checked={q.sourceFrame !== false} change={(sourceFrame) => update({ sourceFrame })}>
        원본에 범위 표시
      </Toggle>
      <Toggle checked={q.labels !== false} change={(labels) => update({ labels })}>
        지역 기호와 지시선
      </Toggle>
    </section>
  )
}
