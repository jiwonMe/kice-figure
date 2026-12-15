import { Slider } from '@/components/ui/slider'
import { CheckBox } from '@/components/ui/check'
import { SearchSelect } from '@/components/ui/search-select'
import {
  AlignVerticalJustifyCenter,
  AlignHorizontalJustifyCenter,
  CopyPlus,
  Trash2,
  ChevronRight,
  CornerUpLeft,
  MoveRight,
  MoveHorizontal,
  ArrowRight,
  CircleDot,
  Circle,
  Minus,
} from 'lucide-react'
import { bendNote, plateLabels } from '../../src/illustration/bitmap-edit'
import { plateTips, type PlateNote } from '../../src/illustration/bitmap-types'
import { Numeric } from '../properties/PropertyControls'
import { InkOptions } from './InkTools'
import { ImageActions } from './SourceForm'
import type { Ink } from './useInk'
import type { Art } from './useArtSource'
type Choice = readonly (readonly [string, string])[]
function Segments({
  name,
  choices,
  value,
  choose,
}: {
  name: string
  choices: Choice
  value: string
  choose: (k: string) => void
}) {
  return (
    <div className="art-segment" role="group" aria-label={name}>
      {choices.map(([k, title]) => (
        <button key={k} aria-pressed={value === k} onClick={() => choose(k)}>
          {title}
        </button>
      ))}
    </div>
  )
}
function NumberField({
  label,
  v,
  min = 0.1,
  max = 150,
  step = 0.1,
  change,
}: {
  label: string
  v: number
  min?: number
  max?: number
  step?: number
  change: (v: number, key?: string) => void
}) {
  return <Numeric name={label} value={v} bounds={[min, max, step]} change={change} />
}
export function InkInspector({ s, a }: { s: Ink; a: Art }) {
  const m = s.m!,
    n = s.current
  const first = m.notes[s.free[0]],
    letter = n && 'text' in n ? n : undefined
  const canBend = n && (n.kind === 'line' || n.kind === 'arrow' || n.kind === 'leader') ? n : undefined
  const styles = (props: Partial<PlateNote>, merge?: string) =>
    s.apply((q) => ({ ...q, ...props }) as PlateNote, s.free, merge)
  const fs = m.fontSize ?? 18
  const selectionText = s.free.map((i) => m.notes[i]).find((q) => 'text' in q)
  const exposed = n?.kind === 'point' || (canBend && canBend.kind !== 'line')
  const issues = n?.hidden
    ? '이 주석은 출력에 표시되지 않습니다.'
    : n?.locked
      ? '잠긴 주석입니다. 왼쪽에서 잠금을 풀 수 있습니다.'
      : ''
  return (
    <div className="art-stack">
      {s.ids.length ? (
        <>
          <header className="art-heading">
            <b>{n ? plateLabels[n.kind] : '주석 ' + s.ids.length + '개'}</b>
            <button data-ui-hint="" aria-label="주석 복제" disabled={!s.free.length} onClick={() => s.duplicate()}>
              <CopyPlus />
            </button>
            <button data-ui-hint="" aria-label="주석 삭제" disabled={!s.free.length} onClick={() => s.remove()}>
              <Trash2 />
            </button>
          </header>
          {issues && <p>{issues}</p>}
        </>
      ) : null}
      {!!first && (
        <>
          {s.free.length > 1 && (
            <div className="art-row">
              <button className="art-subtle" onClick={() => s.align('y')}>
                <AlignVerticalJustifyCenter />
                가로 맞춤
              </button>
              <button className="art-subtle" onClick={() => s.align('x')}>
                <AlignHorizontalJustifyCenter />
                세로 맞춤
              </button>
            </div>
          )}
          {letter && (
            <>
              <label>
                주석 문구
                <textarea
                  rows={2}
                  value={letter.text}
                  maxLength={2048}
                  onChange={(e) => styles({ text: e.target.value }, 'text')}
                />
              </label>
              <div className="art-row">
                <label>
                  글꼴
                  <SearchSelect
                    aria-label="글꼴"
                    value={letter.font ?? ''}
                    onValueChange={(next) => styles({ font: (next as typeof letter.font) || undefined })}
                  >
                    <option value="">자동</option>
                    <option value="kice:gothic">고딕</option>
                    <option value="kice:serif">명조</option>
                    <option value="kice:math">수식</option>
                  </SearchSelect>
                </label>
                <NumberField
                  label="글자 크기"
                  min={1}
                  step={1}
                  v={letter.fontSize ?? fs}
                  change={(fontSize, key) => styles({ fontSize }, key)}
                />
              </div>
              <Segments
                name="글자 테두리"
                value={letter.frame ?? 'none'}
                choices={[
                  ['none', '없음'],
                  ['rect', '네모'],
                  ['round', '둥근 칸'],
                  ['circle', '원'],
                ]}
                choose={(frame) => styles({ frame: frame as 'none' | 'circle' | 'round' | 'rect' })}
              />
              <label className="art-switch">
                <CheckBox
                  checked={!!letter.italic}
                  onCheckedChange={(checked) => styles({ italic: checked })}
                />
                기울임꼴
              </label>
            </>
          )}
          {s.free.length > 1 && selectionText && (
            <NumberField
              label="선택 글자 크기"
              v={selectionText.fontSize ?? fs}
              min={1}
              step={1}
              change={(fontSize, key) => s.apply((q) => ('text' in q ? { ...q, fontSize } : q), s.free, key)}
            />
          )}
          {canBend && (
            <>
              <b>연결선</b>
              <Segments
                name="연결선 모양"
                choices={[
                  ['straight', '직선'],
                  ['elbow', '꺾은선'],
                  ['curve', '곡선'],
                ]}
                value={canBend.via ? (canBend.curve ? 'curve' : 'elbow') : 'straight'}
                choose={(k) => s.apply((q) => bendNote(m, q, k as 'straight' | 'elbow' | 'curve'))}
              />
              <div className="art-segment" aria-label="연결선 끝" role="group">
                {plateTips.map((tip, i) => {
                  const Icon = [Minus, CircleDot, Circle, MoveRight, ArrowRight][i]
                  const title = ['기호 없음', '검은 점', '빈 원', '열린 화살촉', '채운 화살촉'][i]
                  return (
                    <button
                      key={tip}
                      aria-label={title}
                      data-ui-hint=""
                      aria-pressed={
                        (canBend.tip ??
                          (canBend.kind === 'leader' ? 'dot' : canBend.kind === 'arrow' ? 'filled' : 'none')) ===
                        tip
                      }
                      onClick={() => styles({ tip })}
                    >
                      <Icon />
                    </button>
                  )
                })}
              </div>
              {canBend.kind !== 'leader' && (
                <div className="art-row">
                  <button className="art-subtle" onClick={() => styles({ a: canBend.b, b: canBend.a })}>
                    <CornerUpLeft />
                    방향 반전
                  </button>
                  <button
                    className="art-subtle"
                    aria-pressed={!!canBend.double}
                    onClick={() => styles({ double: !canBend.double })}
                  >
                    <MoveHorizontal />
                    양쪽
                  </button>
                </div>
              )}
            </>
          )}
          {n?.kind === 'dimension' && (
            <NumberField
              label="치수선 간격"
              min={-500}
              max={500}
              step={1}
              v={n.offset ?? (n.fontSize ?? fs) * 1.24}
              change={(offset, key) => styles({ offset }, key)}
            />
          )}
          {n?.kind === 'point' && (
            <label className="art-switch">
              <CheckBox checked={!!n.hollow} onCheckedChange={(checked) => styles({ hollow: checked })} />
              빈 원
            </label>
          )}
          {(n?.kind === 'ellipse' || n?.kind === 'box') && (
            <label className="art-switch">
              <CheckBox
                checked={!!n.fill}
                onCheckedChange={(checked) => styles({ fill: checked ? '#ffffff' : undefined })}
              />
              흰 면으로 가리기
            </label>
          )}
          {n?.kind !== 'label' && n?.kind !== 'point' && (
            <Segments
              name="선 종류"
              value={!first.dash ? 'solid' : first.dash.length > 2 ? 'chain' : 'dashed'}
              choices={[
                ['solid', '실선'],
                ['dashed', '점선'],
                ['chain', '일점쇄선'],
              ]}
              choose={(k) => styles({ dash: k === 'solid' ? undefined : k === 'dashed' ? [4, 3] : [7, 3, 1, 3] })}
            />
          )}
          <div className="art-row">
            <NumberField
              label="선 굵기"
              v={first.strokeWidth ?? m.strokeWidth ?? 1.2}
              max={30}
              change={(strokeWidth, key) => styles({ strokeWidth }, key)}
            />
            <NumberField
              label="흰 여백"
              min={0}
              v={first.halo ?? 0}
              max={24}
              change={(halo, key) => styles({ halo }, key)}
            />
          </div>
          {exposed && (
            <NumberField
              label="끝 크기"
              v={first.size ?? (n?.kind === 'point' ? fs * 0.19 : n?.kind === 'arrow' ? fs * 0.42 : fs * 0.14)}
              change={(size, key) => styles({ size }, key)}
            />
          )}
          <div className="art-pills">
            {['#111111', '#727272', '#bbbbbb', '#ffffff'].map((stroke, i) => (
              <button
                key={stroke}
                onClick={() => styles({ stroke })}
                aria-label={['검정', '진한 회색', '연한 회색', '흰색'][i]}
                aria-pressed={(first.stroke ?? '#111111') === stroke}
              >
                <i style={{ background: stroke }} />
              </button>
            ))}
          </div>
          <button className="art-subtle" onClick={() => s.select([])}>
            그림 설정
            <ChevronRight />
          </button>
        </>
      )}
      {!s.ids.length && (
        <>
          <b>기본 스타일</b>
          <div className="art-row">
            <NumberField
              label="글자 크기"
              min={1}
              step={1}
              v={fs}
              change={(fontSize, key) => s.change({ ...m, fontSize }, [], key)}
            />
            <NumberField
              label="선 굵기"
              max={30}
              v={m.strokeWidth ?? 1.2}
              change={(strokeWidth, key) => s.change({ ...m, strokeWidth }, [], key)}
            />
          </div>
          <label>
            그림 불투명도 {Math.round((m.opacity ?? 1) * 100)}%
            <Slider
              aria-label="그림 불투명도"
              min={0}
              max={100}
              value={Math.round((m.opacity ?? 1) * 100)}
              onValueChange={(v) => s.change({ ...m, opacity: v / 100 }, [], 'opacity')}
            />
          </label>
          <hr />
          <ImageActions a={a} s={s} />
        </>
      )}
      <hr />
      <InkOptions s={s} />
    </div>
  )
}
