import { Check, ClipboardPaste, Copy, CornerUpLeft, Eye, EyeOff, Scan, Spline, Trash2, X } from 'lucide-react'
import { SearchSelect } from '@/components/ui/search-select'
import { edgeIds, inScope, pairId } from '../../../src/maps/boundaries/network'
import { StartBoundary } from './DrawBoundary'
import { worldInk } from '../../../src/maps/boundaries/lines'
import type { WorldMapMark } from '../../../src/maps/world-types'
import { Toggle } from '../MapInputs'
import type { Studio } from '../useMapStudio'
import { StrokePreview, StrokeEditor } from './StrokeEditor'
import { getOverride } from '../../../src/maps/boundaries/edit'

type Props = { m: WorldMapMark; s: Studio }
function PickEdges({ s, m }: Props) {
  const b = s.border
  const selected = new Set(b.edges)
  const show = !!selected.size
  const current = b.edges.at(-1) ?? ''
  const blocked = b.edges.some((id) => !inScope(m, edgeIds(id)))
  const count = m.borderOverrides?.length ?? 0
  return (
    <>
      <div className="ms-row">
        <Toggle checked={!!m.borders} change={(v) => s.change({ ...m, borders: v, fillOnly: true })}>
          국경선 표시
        </Toggle>
        {show && (
          <button className="mb-link" onClick={() => b.select('borders')}>
            <CornerUpLeft />
            기본선 편집
          </button>
        )}
      </div>
      <div className="ms-row">
        <SearchSelect
          value={current}
          aria-label="두 나라 사이 국경선"
          onValueChange={(id) => (id ? b.choose(id, s.additive) : b.select('borders'))}
        >
          <option value="">국가명으로 국경선 찾기</option>
          {b.pairs.map((p) => (
            <option key={p.id} value={p.id}>
              {p.name}
            </option>
          ))}
        </SearchSelect>
        {show && (
          <button title="두 나라가 보이도록 이동" aria-label="선택 국경선에 맞춤" onClick={b.fit}>
            <Scan />
          </button>
        )}
      </div>
      {show ? (
        <div className="mb-chips">
          {b.edges.map((id) => (
            <button key={id} onClick={() => b.choose(id, true)} title={b.title(id) + ' 선택 해제'}>
              {b.title(id)} <X />
            </button>
          ))}
        </div>
      ) : (
        <p>지도에서 국경선을 누르면 그 선만 편집합니다. Shift를 누르고 여러 선을 고를 수 있습니다.</p>
      )}
      {show && (
        <div className="ms-row">
          <Toggle checked={!b.active?.hidden} change={(v) => b.patch({ hidden: !v })}>
            선택 국경선 표시
          </Toggle>
          <button aria-label="선택 국경선 모양 복사" title="선 모양 복사 · Ctrl/⌘ Shift C" onClick={b.copy}>
            <Copy />
          </button>
          <button
            aria-label="선택 국경선 모양 붙여넣기"
            title="선 모양 붙여넣기 · Ctrl/⌘ Shift V"
            disabled={!b.clipboard}
            onClick={b.paste}
          >
            <ClipboardPaste />
          </button>
        </div>
      )}
      {(blocked || m.borderScope) && (
        <div className="ms-note">
          <p>{blocked ? '지금 국경선 표시 범위에서 제외된 선이 있습니다.' : '일부 국경선만 표시하는 중입니다.'}</p>
          <button onClick={b.showAll}>전체 국경선 복원</button>
        </div>
      )}
      {!!count && (
        <Toggle
          checked={!!m.borderOverridesOnly}
          change={(v) => s.change({ ...m, borderOverridesOnly: v || undefined, borders: true })}
        >
          따로 설정한 국경선만 표시
        </Toggle>
      )}
    </>
  )
}

function OverrideList({ s, m }: Props) {
  const b = s.border
  if (!m.borderOverrides?.length) return null
  const overrides = m.borderOverrides
  return (
    <>
      <h3>
        따로 설정한 국경선 <small>{overrides.length}</small>
      </h3>
      <div className="mb-custom">
        {overrides.map((row) => {
          const id = pairId(...row.ids)
          const name = b.title(id)
          const active = b.edges.includes(id)
          const allowed = b.index.has(id)
          return (
            <div key={id} className="ms-row" data-current={active || undefined}>
              <button
                title={allowed ? name + ' 선택' : name + ' · 지도 범위 밖'}
                disabled={!allowed}
                onClick={(e) => b.choose(id, e.shiftKey || e.ctrlKey || e.metaKey || s.additive)}
              >
                <span className="mb-mini">
                  <StrokePreview ink={worldInk(m, 'borders', row)} width={54} zoom={2} />
                </span>
                <span>{name}</span>
              </button>
              <button
                title={name + (row.hidden ? ' 표시' : ' 숨기기')}
                aria-label={name + (row.hidden ? ' 표시' : ' 숨기기')}
                onClick={() => {
                  s.change({
                    ...m,
                    borders: true,
                    borderOverrides: overrides.map((q) => (q === row ? { ...q, hidden: !q.hidden } : q)),
                  })
                }}
              >
                {row.hidden ? <EyeOff /> : <Eye />}
              </button>
              <button
                title="개별 설정 삭제"
                aria-label={name + ' 개별 설정 삭제'}
                onClick={() => {
                  const rows = overrides.filter((q) => q !== row)
                  s.change({
                    ...m,
                    borderOverrides: rows.length ? rows : undefined,
                    borderOverridesOnly: rows.length ? m.borderOverridesOnly : undefined,
                  })
                }}
              >
                <Trash2 />
              </button>
            </div>
          )
        })}
      </div>
    </>
  )
}

export function BoundaryPanel({ s, m }: Props) {
  const b = s.border,
    layer = b.layer,
    ink = b.ink!
  const selected = !!b.edges.length
  const name =
    layer === 'frame'
      ? '도곽'
      : layer === 'coast'
        ? '해안선'
        : layer === 'divisions'
          ? m.divisions?.scheme
            ? '권역 경계'
            : '주·도 경계'
          : selected
            ? '선택 국경선'
            : '국경선'
  const d = m.divisions
  const mixed =
    selected &&
    b.edges.length > 1 &&
    b.edges.some((id) => JSON.stringify(worldInk(m, 'borders', getOverride(m, id))) !== JSON.stringify(ink))
  return (
    <section className="ms-section mb-panel">
      <h3>
        <Spline />
        경계선 편집
        <button className="mb-link" onClick={() => s.setTool('select')}>
          <Check />
          완료
        </button>
      </h3>
      <StartBoundary s={s} />
      <div className="ms-segments" role="group" aria-label="경계선 종류">
        {!b.solo && (
          <button aria-pressed={layer === 'borders'} onClick={() => b.select('borders')}>
            국경선
          </button>
        )}
        {d && (
          <button aria-pressed={layer === 'divisions'} onClick={() => b.select('divisions')}>
            {d.scheme ? '권역' : '주·도'}
          </button>
        )}
        <button aria-pressed={layer === 'coast'} onClick={() => b.select('coast')}>
          해안선
        </button>
        <button aria-pressed={layer === 'frame'} onClick={() => b.select('frame')}>
          도곽
        </button>
      </div>
      {layer === 'borders' ? (
        <PickEdges m={m} s={s} />
      ) : layer === 'frame' ? (
        <>
          <Toggle checked={m.frame !== false} change={(v) => s.change({ ...m, frame: v })}>
            도곽 표시
          </Toggle>
          <p>지도를 둘러싼 테두리입니다. 원형 또는 타원형 지도에서는 지도의 외곽선을 따라갑니다.</p>
        </>
      ) : layer === 'divisions' && d ? (
        <div className="ms-segments" role="group" aria-label="주·도 경계 표시">
          {(
            [
              ['all', '전체'],
              ['contrast', '다른 색만'],
              ['none', '없음'],
            ] as const
          ).map(([id, text]) => (
            <button
              key={id}
              aria-pressed={(d.boundaries ?? 'all') === id}
              onClick={() => s.change({ ...m, divisions: { ...d, boundaries: id } })}
            >
              {text}
            </button>
          ))}
        </div>
      ) : (
        <>
          <Toggle
            checked={ink.strokeWidth > 0}
            change={(v) => b.patch({ strokeWidth: v ? m.strokeWidth || 0.65 : 0 })}
          >
            해안선 표시
          </Toggle>
          <p>육지와 바다가 만나는 선입니다. 일부 국가만 남긴 지도에서는 보이는 영역의 외곽까지 적용합니다.</p>
        </>
      )}
      <h3 className="mb-heading">
        {b.caption}
        <small>{selected ? '개별 설정' : '공통 설정'}</small>
      </h3>
      {mixed && <small>서로 다른 선이 섞여 있습니다. 바꾼 속성만 함께 적용됩니다.</small>}
      <StrokeEditor key={layer} name={name} ink={ink} patch={b.patch} reset={b.reset} selected={selected} />
      {layer === 'borders' && (
        <>
          {selected && (
            <button className="ms-field" onClick={b.reset} disabled={!b.edges.some((id) => getOverride(m, id))}>
              <CornerUpLeft />
              기본 국경선으로 되돌리기
            </button>
          )}
          <OverrideList m={m} s={s} />
        </>
      )}
    </section>
  )
}
