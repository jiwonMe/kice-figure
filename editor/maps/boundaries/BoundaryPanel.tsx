import {
  Check,
  ClipboardPaste,
  Copy,
  CornerUpLeft,
  Eye,
  EyeOff,
  Scan,
  Search,
  Spline,
  Trash2,
  X,
} from 'lucide-react'
import { SearchSelect } from '@/components/ui/search-select'
import { edgeIds, inScope, pairId } from '../../../src/maps/boundaries/network'
import { StartBoundary } from './DrawBoundary'
import { worldInk } from '../../../src/maps/boundaries/lines'
import type { WorldMapMark } from '../../../src/maps/world-types'
import { Toggle } from '../MapInputs'
import type { Studio } from '../useMapStudio'
import { StrokePreview, StrokeEditor } from './StrokeEditor'
import { useRowWindow } from '../useRowWindow'
import { changeBoundary, clearBoundary, overridesFor } from '../../../src/maps/boundaries/edit'

type Props = { m: WorldMapMark; s: Studio }
function PickEdges({ s, m }: Props) {
  const b = s.border
  const { category, local, listLayer } = b
  const show = !!b.edges.length
  const current = b.edges.at(-1) ?? ''
  const blocked = !local && b.edges.some((id) => !inScope(m, edgeIds(id)))
  const d = m.divisions
  const only = local ? d?.borderOverridesOnly : m.borderOverridesOnly
  const label = '선택 ' + category
  const openSearch = () => {
    s.side('regions')
    requestAnimationFrame(() => s.search.current?.focus())
  }
  return (
    <>
      {local && d ? (
        <div className="ms-segments" role="group" aria-label={category + ' 표시'}>
          {(
            [
              ['all', '전체'],
              ['contrast', '다른 색만'],
              ['none', '없음'],
            ] as const
          ).map(([id, text]) => (
            <button
              key={id}
              aria-pressed={(d.boundaries ?? 'all') === id && !d.borderOverridesOnly}
              onClick={() =>
                s.change({ ...m, divisions: { ...d, boundaries: id, borderOverridesOnly: undefined } })
              }
            >
              {text}
            </button>
          ))}
        </div>
      ) : (
        <div className="ms-row">
          <Toggle checked={!!m.borders} change={(v) => s.change({ ...m, borders: v, fillOnly: true })}>
            국경선 표시
          </Toggle>
          {show && (
            <button className="mb-link" onClick={() => b.select(listLayer)}>
              <CornerUpLeft />
              기본선 편집
            </button>
          )}
        </div>
      )}
      <div className="ms-row">
        {local ? (
          <button className="ms-field" aria-label={category + ' 찾기'} onClick={openSearch}>
            <Search />
            {category} 찾기 <kbd>/</kbd>
          </button>
        ) : (
          <SearchSelect
            value={current}
            aria-label="두 나라 사이 국경선"
            onValueChange={(id) => (id ? b.choose(id, s.additive) : b.select(listLayer))}
          >
            <option value="">국가명으로 국경선 찾기</option>
            {b.pairs.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </SearchSelect>
        )}
        {show && (
          <button
            data-ui-hint="" aria-description={local ? '두 지역이 보이도록 이동' : '두 나라가 보이도록 이동'}
            aria-label={label + '에 맞춤'}
            onClick={b.fit}
          >
            <Scan />
          </button>
        )}
        {local && show && (
          <button data-ui-hint="" aria-description="기본선 편집" aria-label={category + ' 기본선 편집'} onClick={() => b.select(listLayer)}>
            <CornerUpLeft />
          </button>
        )}
      </div>
      {show ? (
        <div className="mb-chips">
          {local && b.edges.length > 12 && (
            <button onClick={() => b.select(listLayer)}>
              {b.edges.length}개 선택 해제
              <X />
            </button>
          )}
          {(local ? b.edges.slice(-12) : b.edges).map((id) => (
            <button key={id} onClick={() => b.choose(id, true)} data-ui-hint="" aria-description={b.title(id) + ' 선택 해제'}>
              <span>{b.title(id)}</span>
              <X />
            </button>
          ))}
        </div>
      ) : (
        <p>
          {!b.pairs.length && s.atlas.ready
            ? '현재 지도에는 맞닿은 지역이 없습니다.'
            : '지도에서 선을 누르세요. Shift를 누르면 여러 선을 함께 고릅니다.'}
        </p>
      )}
      {show && (
        <div className="ms-row">
          <Toggle checked={!b.selectionHidden} change={(v) => b.patch({ hidden: !v })}>
            {label} 표시
          </Toggle>
          <button aria-label={label + ' 모양 복사'} data-ui-hint="" aria-description="선 모양 복사 · Ctrl/⌘ Shift C" onClick={b.copy}>
            <Copy />
          </button>
          <button
            aria-label={label + ' 모양 붙여넣기'}
            data-ui-hint="" aria-description="선 모양 붙여넣기 · Ctrl/⌘ Shift V"
            disabled={!b.clipboard}
            onClick={b.paste}
          >
            <ClipboardPaste />
          </button>
        </div>
      )}
      {local && b.hiddenCount > 0 && b.hiddenCount < b.edges.length && (
        <small>{b.hiddenCount}개는 인쇄에서 숨겨져 있습니다. 표시를 켜면 선택한 선이 모두 나타납니다.</small>
      )}
      {!local && (blocked || m.borderScope) && (
        <div className="ms-note">
          <p>{blocked ? '지금 국경선 표시 범위에서 제외된 선이 있습니다.' : '일부 국경선만 표시하는 중입니다.'}</p>
          <button onClick={b.showAll}>전체 국경선 복원</button>
        </div>
      )}
      {!!b.edits.size && (
        <Toggle
          checked={!!only}
          change={(v) =>
            s.change(
              local && d
                ? {
                    ...m,
                    divisions: {
                      ...d,
                      borderOverridesOnly: v || undefined,
                      boundaries: d.boundaries === 'none' ? 'all' : d.boundaries,
                    },
                  }
                : { ...m, borderOverridesOnly: v || undefined, borders: true },
            )
          }
        >
          따로 설정한 {category}만 표시
        </Toggle>
      )}
    </>
  )
}

function OverrideList({ s, m }: Props) {
  const b = s.border
  const rows = overridesFor(m, b.listLayer) ?? []
  const w = useRowWindow(rows.length, 32, 40)
  if (!rows.length) return null
  const selected = new Set(b.edges)
  return (
    <>
      <h3>
        따로 설정한 {b.category} <small>{rows.length}</small>
      </h3>
      <div className="mb-custom" ref={w.ref}>
        {!!w.before && <div style={{ height: w.before }} />}
        {rows.slice(w.first, w.end).map((row) => {
          const id = pairId(...row.ids)
          const name = b.title(id),
            allowed = b.index.has(id)
          const pick = { layer: b.listLayer, edges: [id] }
          return (
            <div key={id} className="ms-row" data-current={selected.has(id) || undefined}>
              <button
                data-ui-hint="" aria-description={allowed ? name + ' 선택' : name + ' · 지도 범위 밖'}
                disabled={!allowed}
                onClick={(e) => b.choose(id, e.shiftKey || e.ctrlKey || e.metaKey || s.additive)}
              >
                <span className="mb-mini">
                  <StrokePreview ink={worldInk(m, b.listLayer, row)} width={54} zoom={2} />
                </span>
                <span>{name}</span>
              </button>
              <button
                data-ui-hint=""
                aria-label={name + (row.hidden ? ' 표시' : ' 숨기기')}
                onClick={() => s.change(changeBoundary(m, pick, { hidden: !row.hidden }))}
              >
                {row.hidden ? <EyeOff /> : <Eye />}
              </button>
              <button
                data-ui-hint="" aria-description="개별 설정 삭제"
                aria-label={name + ' 개별 설정 삭제'}
                onClick={() => s.change(clearBoundary(m, pick))}
              >
                <Trash2 />
              </button>
            </div>
          )
        })}
        {!!w.after && <div style={{ height: w.after }} />}
      </div>
    </>
  )
}

export function BoundaryPanel({ s, m }: Props) {
  const b = s.border,
    layer = b.layer,
    ink = b.ink!
  const selected = !!b.edges.length
  const name = layer === 'frame' ? '도곽' : layer === 'coast' ? '해안선' : (selected ? '선택 ' : '') + b.category
  const d = m.divisions
  const mixed =
    selected &&
    b.edges.length > 1 &&
    b.edges.some((id) => JSON.stringify(worldInk(m, layer, b.edits.get(id))) !== JSON.stringify(ink))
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
      {layer === b.listLayer ? (
        <PickEdges m={m} s={s} />
      ) : layer === 'frame' ? (
        <>
          <Toggle checked={m.frame !== false} change={(v) => s.change({ ...m, frame: v })}>
            도곽 표시
          </Toggle>
          <p>지도를 둘러싼 테두리입니다. 원형 또는 타원형 지도에서는 지도의 외곽선을 따라갑니다.</p>
        </>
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
      {layer === b.listLayer && (
        <>
          {selected && (
            <button className="ms-field" onClick={b.reset} disabled={!b.edges.some((id) => b.edits.has(id))}>
              <CornerUpLeft />
              {b.local ? '기본 경계로 되돌리기' : '기본 국경선으로 되돌리기'}
            </button>
          )}
          <OverrideList m={m} s={s} />
        </>
      )}
    </section>
  )
}
