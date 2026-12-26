import { t as tr } from '../../src/i18n/index'
import { Slider } from '@/components/ui/slider'
import { SearchSelect } from '@/components/ui/search-select'
import { useMemo, useRef, useState } from 'react'
import { ArrowUp, ArrowDown, Check, Columns3, GripVertical, Globe2, X } from 'lucide-react'
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '../components/ui/dialog'
import {
  choiceDefaults,
  choiceGroups,
  choiceTemplate,
  mapChoices,
  validPanelCount,
  type ChoiceOptions,
} from '../../src/maps/map-choices'
import type { FigureGroupMark } from '../../src/types'
import type { MapBox } from '../../src/maps/map-labels'
import { ChoiceSheet } from './choices/ChoiceSheet'
import { cameraKey, fittedCamera, type ChoiceCamera } from '../../src/maps/choice-camera'
import type { Studio } from './useMapStudio'
import { Toggle } from './MapInputs'
import './map-choices.css'

type Props = { s: Studio; box: MapBox; creating?: boolean; apply: (group: FigureGroupMark) => void }
const arrangements = [
  ['letter', tr('ㄱ. ㄴ. ㄷ.')],
  ['korean', tr('(가) (나) (다)')],
  ['jamo', '㉠ ㉡ ㉢'],
  ['circle', '① ② ③'],
  ['latin', 'A B C'],
]
export function MapChoices({ s, box, creating, apply }: Props) {
  const grouped = useMemo(() => choiceGroups(s.m, s.regions), [s.m, s.ids])
  const [merged, merge] = useState(!validPanelCount(s.regions.length))
  const [groups, order] = useState(() => (merged ? grouped : s.regions.map((id) => [id])))
  const [options, set] = useState(() => choiceDefaults(groups.length))
  const [over, highlight] = useState(-1)
  const drag = useRef(-1)
  const patch = (p: Partial<ChoiceOptions>) => set((t) => ({ ...t, ...p }))
  const count = groups.length
  const layout = useMemo(() => mapChoices(s.m, groups, box, options), [s.m, groups, box, options])
  const [selected, select] = useState('')
  const active = groups.findIndex((g) => cameraKey(g) === selected)
  const names = groups.map((ids) => ids.map((id) => s.title(id)).join(' · '))
  function adjust(key: string, by: (camera: ChoiceCamera) => ChoiceCamera) {
    set((t) => {
      const cameras = { ...t.cameras }
      const value = by(cameras[key] ?? fittedCamera)
      if (!value.x && !value.y && value.zoom === 1) delete cameras[key]
      else cameras[key] = value
      return { ...t, cameras }
    })
  }
  const move = (i: number, j: number) => {
    if (i === j || i < 0 || j < 0 || j >= count) return
    const after = groups.slice()
    after.splice(j, 0, ...after.splice(i, 1))
    order(after)
  }
  function submit() {
    if (!s.atlas.ready) return
    s.feature('choices')
    apply(layout.group)
  }
  return (
    <Dialog open onOpenChange={(v) => !v && s.choices(false)}>
      <DialogContent
        className="map-data-dialog ms-choice-dialog"
        showCloseButton={false}
        onKeyDown={(e) => {
          e.stopPropagation()
          if ((e.metaKey || e.ctrlKey) && e.key === 'Enter' && !e.nativeEvent.isComposing) submit()
        }}
      >
        <DialogTitle>
          <Columns3 />
          {tr('지역 비교 보기')}
          <button aria-label={tr('보기 설정 닫기')} onClick={() => s.choices(false)}>
            <X />
          </button>
        </DialogTitle>
        <DialogDescription>
          {tr('선택한 지역마다 지도를 한 장씩 만듭니다. 보기 순서와 각 지도의 구도를 조정하세요.')}
        </DialogDescription>
        <div className="ms-choice-presets ms-segments" role="group" aria-label={tr('보기 형식')}>
          {(
            [
              ['list', tr('ㄱ. ㄴ. 보기')],
              ['number', tr('① ② 선택지')],
              ['coordinates', tr('위경도 선택지')],
            ] as const
          )
            .filter(([id]) => id !== 'coordinates' || s.m.type === 'worldMap')
            .map(([id, text]) => {
              const next = choiceTemplate(count, id)
              const current =
                options.sequence === next.sequence &&
                !!options.title === !!next.title &&
                !!options.coordinates === !!next.coordinates
              return (
                <button
                  key={id}
                  aria-pressed={current}
                  onClick={() => patch({ ...next, coordinates: next.coordinates, regional: next.regional })}
                >
                  {id === 'coordinates' && <Globe2 />}
                  {text}
                </button>
              )
            })}
        </div>
        <ChoiceSheet
          layout={layout}
          groups={groups}
          names={names}
          options={options}
          over={over}
          active={active}
          activate={(i) => select(cameraKey(groups[i]))}
          update={adjust}
        />
        <div className="ms-choice-setup">
          <div className="ms-choice-order" onMouseLeave={() => highlight(-1)}>
            <strong>
              {tr('보기 순서 ')}<small>{tr('드래그 · Alt ↑ ↓')}</small>
            </strong>
            {groups.map((ids, i) => {
              const name = names[i]
              return (
                <div
                  className="ms-row"
                  key={ids[0]}
                  draggable
                  data-selected={active === i || undefined}
                  onClick={() => select(cameraKey(ids))}
                  tabIndex={0}
                  onDragStart={(e) => {
                    drag.current = i
                    e.dataTransfer.setData('text/plain', String(i + 1))
                    e.dataTransfer.effectAllowed = 'move'
                  }}
                  onDragOver={(e) => {
                    if (drag.current >= 0) {
                      e.preventDefault()
                      highlight(i)
                    }
                  }}
                  onDrop={(e) => {
                    e.preventDefault()
                    move(drag.current, i)
                    drag.current = -1
                  }}
                  onDragEnd={() => {
                    drag.current = -1
                    highlight(-1)
                  }}
                  onMouseEnter={() => highlight(i)}
                  onFocus={() => {
                    highlight(i)
                    select(cameraKey(ids))
                  }}
                  onBlur={() => highlight(-1)}
                  onKeyDown={(e) => {
                    if (e.altKey && (e.key === 'ArrowDown' || e.key === 'ArrowUp')) {
                      e.preventDefault()
                      move(i, i + (e.key === 'ArrowUp' ? -1 : 1))
                    }
                  }}
                >
                  <GripVertical />
                  <b>{layout.tiles[i].symbol}</b>
                  <span data-ui-hint={name}>{name}</span>
                  <button aria-label={tr('{0} 앞으로', name)} disabled={!i} onClick={() => move(i, i - 1)}>
                    <ArrowUp />
                  </button>
                  <button aria-label={tr('{0} 뒤로', name)} disabled={i === count - 1} onClick={() => move(i, i + 1)}>
                    <ArrowDown />
                  </button>
                </div>
              )
            })}
          </div>
          <div className="ms-choice-style">
            <label>
              {tr('제목')}
              <input
                aria-label={tr('보기 제목')}
                placeholder={tr('비우면 테두리 없음')}
                maxLength={32}
                value={options.title}
                onChange={(e) => patch({ title: e.target.value })}
              />
            </label>
            <label>
              {tr('기호')}
              <SearchSelect
                aria-label={tr('보기 기호')}
                value={options.sequence}
                onValueChange={(next) => patch({ sequence: next as ChoiceOptions['sequence'] })}
              >
                {arrangements.map(([id, name]) => (
                  <option key={id} value={id}>
                    {name}
                  </option>
                ))}
              </SearchSelect>
            </label>
            <label>
              {tr('한 줄에')}
              <SearchSelect
                aria-label={tr('한 줄에 놓을 지도 수')}
                value={options.columns}
                onValueChange={(next) => patch({ columns: +next })}
              >
                {groups.map((_, i) => (
                  <option key={i} value={i + 1}>
                    {tr('{0}개', i + 1)}
                  </option>
                ))}
              </SearchSelect>
            </label>
            <label>
              {tr('전체 배율')}
              <Slider
                aria-label={tr('보기 지도 확대')}
                min={60}
                max={125}
                step={5}
                value={Math.round(100 * options.zoom)}
                onValueChange={(v) => patch({ zoom: v / 100 })}
              />
              <output>{Math.round(options.zoom * 100)}%</output>
            </label>
            {s.m.type === 'worldMap' && (
              <div className="ms-choice-coords">
                <span>{tr('위경도')}</span>
                <div className="ms-segments" role="group" aria-label={tr('위경도 표시')}>
                  {(
                    [
                      ['none', tr('없음')],
                      ['ticks', tr('눈금')],
                      ['line', tr('점선')],
                    ] as const
                  ).map(([k, name]) => (
                    <button
                      key={k}
                      aria-pressed={(options.coordinates ?? 'none') === k}
                      onClick={() => patch({ coordinates: k === 'none' ? undefined : k })}
                    >
                      {name}
                    </button>
                  ))}
                </div>
              </div>
            )}
            {validPanelCount(grouped.length) &&
              grouped.length < s.regions.length &&
              grouped.flat().length === s.regions.length && (
                <Toggle
                  disabled={!validPanelCount(s.regions.length)}
                  checked={merged}
                  change={(v) => {
                    const next = v ? grouped : s.regions.map((id) => [id])
                    order(next)
                    merge(v)
                    patch({ columns: choiceDefaults(next.length).columns })
                  }}
                >
                  {tr('같은 색·무늬끼리 묶기')}
                </Toggle>
              )}
            <Toggle checked={options.context} change={(context) => patch({ context })}>
              {s.m.type === 'worldMap' ? tr('주변 국가 표시') : tr('주변 지역 표시')}
            </Toggle>
            {s.m.type === 'worldMap' && options.context && (
              <Toggle
                checked={!!options.regional}
                change={(regional) => patch({ regional })}
                tip={tr('작은 나라와 주·도는 주변 지형이 더 잘 보이도록 배율을 조정합니다')}
              >
                {tr('주변 지형 넓게 보기')}
              </Toggle>
            )}
            <Toggle checked={options.uniform} change={(uniform) => patch({ uniform })}>
              {tr('음영 한 가지로 통일')}
            </Toggle>
          </div>
        </div>
        <footer className="ms-row">
          <small>
            {creating
              ? tr('지명과 지점, 범례를 뺀 지도와 기호를 한 그룹으로 추가합니다.')
              : tr('현재 지도를 교체합니다. 지명·지점·범례는 빠지고, 실행 취소로 이전 지도를 복원할 수 있습니다.')}
          </small>
          <button onClick={() => s.choices(false)}>{tr('취소')}</button>
          <button className="ms-primary" disabled={!s.atlas.ready} onClick={submit}>
            <Check />
            {creating ? tr('보기 추가') : tr('보기로 교체')}
          </button>
        </footer>
      </DialogContent>
    </Dialog>
  )
}
