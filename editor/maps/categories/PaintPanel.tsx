import { t } from '../../../src/i18n/index'
import { PaintButton } from '../../properties/PaintPicker'
import { useRef } from 'react'
import {
  ArrowDown,
  ArrowUp,
  Check,
  ChevronDown,
  CircleDashed,
  Eraser,
  GripVertical,
  Group,
  ListFilter,
  PaintBucket,
  Pentagon,
  Pipette,
  Plus,
  Scan,
  SquareDashed,
  Trash2,
  FileSpreadsheet,
} from 'lucide-react'
import { SearchSelect } from '@/components/ui/search-select'
import { mapPalettes, type MapPalette } from '../../../src/maps/categories/palette'
import { categoryFont } from '../../../src/maps/categories/key'
import type { MapCategory } from '../../../src/maps/categories/model'
import type { Studio } from '../useMapStudio'
import { MapPattern } from '../RegionPattern'
import { Measure, Toggle } from '../MapInputs'
import { swatches } from '../../drawing/PatternFields'
import './paint.css'

export function PaintChip({ g }: { g: MapCategory }) {
  const p = g.pattern
  return (
    <i className="mp-chip" style={{ background: g.fill }} aria-hidden>
      {p && (
        <svg
          viewBox="0 0 36 20"
          preserveAspectRatio="xMidYMid slice"
          fill="none"
          opacity={p.opacity}
          stroke={p.color ?? '#222'}
          strokeWidth={1.25}
          strokeLinecap="round"
        >
          <g
            transform={
              'rotate(' + ((p.kind === 'hatch' ? 45 : 0) - (p.angle ?? (p.kind === 'hatch' ? 45 : 0))) + ' 18 10)'
            }
          >
            {swatches[p.kind]}
          </g>
        </svg>
      )}
    </i>
  )
}
const actions = [
  ['brush', t('칠하기'), PaintBucket, 'S'],
  ['erase', t('지우개'), Eraser, 'X'],
  ['sample', t('색 추출'), Pipette, 'F'],
] as const
const shapes = [
  ['free', t('연속 칠하기'), PaintBucket, 'S'],
  ['rect', t('사각형으로 칠하기'), SquareDashed, 'R'],
  ['ellipse', t('타원으로 칠하기'), CircleDashed, 'E'],
  ['polygon', t('다각형으로 칠하기'), Pentagon, 'P'],
] as const
export function PaintModes({ s }: { s: Studio }) {
  const p = s.paint
  return (
    <>
      {s.m.type === 'worldMap' && s.m.divisions?.country === 'world' && (
        <div className="mp-segment" role="group" aria-label={t('색칠 단위')}>
          <button aria-pressed={!p.whole} onClick={() => p.byCountry(false)}>
            {t('주·도')}
          </button>
          <button
            aria-pressed={p.whole}
            onClick={() => {
              s.feature('paintCountry')
              p.byCountry(true)
            }}
          >
            {t('국가 전체')}
          </button>
        </div>
      )}
      <div className="mp-segment" role="group" aria-label={t('색칠 동작')}>
        {actions.map(([id, name, Icon, k]) => (
          <button
            key={id}
            aria-pressed={p.action === id}
            data-ui-hint="" aria-description={name + ' · ' + k}
            onClick={() => {
              p.mode(id)
              if (id === 'sample') p.draw('free')
            }}
          >
            <Icon />
            {name}
          </button>
        ))}
      </div>
      <div className="mp-segment mp-shapes" role="group" aria-label={t('칠할 범위')}>
        {shapes.map(([id, name, Icon, k]) => (
          <button
            key={id}
            aria-pressed={p.shape === id && p.action !== 'sample'}
            aria-label={name}
            data-ui-hint="" aria-description={name + ' · ' + k}
            onClick={() => p.shortcut(k.toLowerCase())}
          >
            <Icon />
            <kbd>{k}</kbd>
          </button>
        ))}
      </div>
      <p className="mp-hint">
        {p.action === 'sample'
          ? t('색을 가져올 지역을 누르세요. 같은 무늬도 함께 선택합니다.')
          : p.whole && p.shape === 'free'
            ? t('한 곳을 칠하면 그 나라의 모든 주·도가 함께 바뀝니다.')
            : p.shape === 'free'
              ? t('지역 위를 끌어 칠하세요. Shift를 누르면 지웁니다.')
              : p.shape === 'polygon'
                ? t('꼭짓점을 찍고 Enter나 우클릭으로 마치세요. Esc로 취소합니다.')
                : t('원하는 범위를 끌어 지정하세요. 안에 중심점이 든 지역을 칠합니다.')}
      </p>
      <Toggle checked={p.emptyOnly} change={p.protect} tip={t('직접 색칠한 곳과 수치가 입력된 지역 건너뛰기')}>
        {t('빈 곳만 칠하기')}
      </Toggle>
    </>
  )
}
function GroupList({ s }: { s: Studio }) {
  const p = s.paint
  const ref = useRef<string>('')
  const active = p.active
  const groups = p.set.groups
  const index = groups.indexOf(active)
  const canCollect = [...s.rows.values()].some((r) => !r.category && (r.fill || r.pattern))
  return (
    <>
      <div className="mp-groups" aria-label={t('색상 분류 목록')}>
        {groups.map((g, i) => {
          const count = p.counts.get(g.id) ?? 0
          return (
            <div
              key={g.id}
              className="mp-group"
              data-current={g.id === active.id || undefined}
              onDragOver={(e) => {
                if (ref.current) {
                  e.preventDefault()
                  e.currentTarget.dataset.over = 'true'
                }
              }}
              onDragLeave={(e) => {
                delete e.currentTarget.dataset.over
              }}
              onDrop={(e) => {
                delete e.currentTarget.dataset.over
                if (!ref.current) return
                e.preventDefault()
                p.move(ref.current, i)
                ref.current = ''
              }}
              onKeyDown={(e) => {
                if (e.altKey && (e.key === 'ArrowUp' || e.key === 'ArrowDown')) {
                  e.preventDefault()
                  e.stopPropagation()
                  p.move(g.id, i + (e.key === 'ArrowUp' ? -1 : 1))
                }
              }}
            >
              <button
                className="mp-grab"
                data-ui-hint="" aria-description={t('끌어 순서 변경 · Alt ↑↓')}
                aria-label={t('{0} 순서 변경', g.text)}
                draggable
                onDragStart={(e) => {
                  ref.current = g.id
                  e.dataTransfer.effectAllowed = 'move'
                  e.dataTransfer.setData('text/plain', g.text)
                }}
                onDragEnd={() => {
                  ref.current = ''
                }}
              >
                <GripVertical />
              </button>
              <button
                aria-pressed={g.id === active.id}
                data-ui-hint="" aria-description={t('{0} 색으로 칠하기', g.text)}
                aria-label={t('{0} 분류 선택', g.text)}
                className="mp-select"
                onClick={() => p.pick(g.id)}
                onContextMenu={(e) => {
                  e.preventDefault()
                  p.pick(g.id)
                }}
              >
                <PaintChip g={g} />
                {i < 10 && <kbd>{(i + 1) % 10}</kbd>}
              </button>
              <input
                className="ms-input"
                aria-label={t('분류 이름 {0}', (i + 1))}
                value={g.text}
                placeholder={t('분류 이름')}
                onFocus={() => {
                  if (active !== g) p.pick(g.id)
                }}
                onChange={(e) => p.update(g.id, { text: e.target.value }, 'text')}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && !e.nativeEvent.isComposing) e.currentTarget.blur()
                }}
              />
              <button
                aria-label={t('{0} 지역 모두 선택', g.text)}
                data-ui-hint="" aria-description={t('{0}곳 선택', count)}
                className="mp-count"
                disabled={!count}
                onClick={() => {
                  p.selectGroup(g.id)
                  s.setTool('select')
                }}
              >
                {count}
              </button>
            </div>
          )
        })}
      </div>
      <div className="mp-manage">
        <button className="ms-field" onClick={() => p.add()} disabled={groups.length >= 64}>
          <Plus />
          {t('분류 추가')}
        </button>
        <button aria-label={t('분류 위로')} data-ui-hint="" aria-description={t('위로')} onClick={() => p.move(active.id, index - 1)} disabled={!index}>
          <ArrowUp />
        </button>
        <button
          aria-label={t('분류 아래로')}
          data-ui-hint="" aria-description={t('아래로')}
          onClick={() => p.move(active.id, index + 1)}
          disabled={index === groups.length - 1}
        >
          <ArrowDown />
        </button>
        <button aria-label={t('분류 삭제')} data-ui-hint="" aria-description={t('분류를 삭제하고 아래 표시 복원')} onClick={() => p.drop(active.id)}>
          <Trash2 />
        </button>
      </div>
      {canCollect && (
        <button className="ms-field" onClick={p.collect}>
          <Group />
          {t('기존 음영으로 분류 만들기')}
        </button>
      )}
      {!!s.regions.length && (
        <button
          className="ms-field primary"
          onClick={() =>
            p.assign(
              s.regions.map((id) => ({ id })),
              p.action === 'erase',
            )
          }
        >
          {t('{0}곳에 {1} 적용', s.regions.length, p.action === 'erase' ? t('지우개') : active.text)}
        </button>
      )}
      <h3>
        <PaintChip g={active} />
        {active.text || t('선택한 분류')}
      </h3>
      <div className="ms-row">
        <span>{t('채우기')}</span>
        <PaintButton
          className="mp-color"
          title={t('분류 색 변경 · C')}
          label={t('분류 색')}
          triggerRef={p.colorFocus}
          value={active.fill}
          change={(fill) => p.update(active.id, { fill }, 'color')}
        >
          <PaintChip g={active} />
          <span>{active.fill.toUpperCase()}</span>
        </PaintButton>
      </div>
      <MapPattern s={s} p={active.pattern} apply={(pattern, k) => p.update(active.id, { pattern }, k)} />
      <details className="ms-detail">
        <summary>
          <ChevronDown />
          {t('분류 전체 색상')}
        </summary>
        <div className="mp-palettes">
          {(Object.keys(mapPalettes) as MapPalette[]).map((id) => {
            const theme = mapPalettes[id]
            return (
              <button key={id} data-ui-hint="" aria-description={t('{0} 팔레트로 일괄 변경', t(theme.name))} onClick={() => p.applyPreset(id)}>
                {t(theme.name)}
                <span>
                  {theme.colors.slice(0, 4).map((fill, i) => (
                    <i key={i} style={{ background: fill }} />
                  ))}
                </span>
              </button>
            )
          })}
        </div>
        {groups.length > 1 && (
          <SearchSelect
            aria-label={t('다른 분류로 합치기')}
            value=""
            onValueChange={(id) => {
              if (id) p.drop(active.id, id)
            }}
          >
            <option value="">{t('다른 분류로 합치기…')}</option>
            {groups
              .filter((g) => g !== active)
              .map((g) => (
                <option key={g.id} value={g.id}>
                  {t('{0}에 합치기', g.text)}
                </option>
              ))}
          </SearchSelect>
        )}
      </details>
    </>
  )
}

function LegendSettings({ s }: { s: Studio }) {
  const p = s.paint,
    l = p.set.legend
  const fs = categoryFont(s.m)
  return (
    <>
      <p>{t('분류와 범례가 연결됩니다. 이름이나 색을 바꾸면 지도에도 함께 반영됩니다.')}</p>
      {l && (
        <>
          <label className="ms-row">
            <span>{t('제목')}</span>
            <input
              aria-label={t('분류 범례 제목')}
              placeholder={t('제목 없음')}
              className="ms-input"
              value={l.title ?? ''}
              onChange={(e) => p.legend({ title: e.target.value }, 'title')}
            />
          </label>
          <div className="mp-segment">
            <button aria-pressed={!l.horizontal} onClick={() => p.legend({ horizontal: false })}>
              {t('세로 배치')}
            </button>
            <button aria-pressed={!!l.horizontal} onClick={() => p.legend({ horizontal: true })}>
              {t('가로 배치')}
            </button>
          </div>
          <Measure
            name={t('범례 글자 크기')}
            value={fs}
            onChange={(fontSize, k) => p.legend({ fontSize }, k)}
            min={1}
          />
          <Measure
            name={t('항목 사이')}
            value={l.spacing ?? fs * (l.horizontal ? 0.96 : 0.36)}
            onChange={(spacing, k) => p.legend({ spacing }, k)}
            min={0}
          />
          <Measure
            name={t('견본 너비')}
            value={l.swatchWidth ?? fs * 1.35}
            onChange={(swatchWidth, k) => p.legend({ swatchWidth }, k)}
            min={1}
          />
          <Measure
            name={t('견본 높이')}
            value={l.swatchHeight ?? fs * 0.85}
            onChange={(swatchHeight, k) => p.legend({ swatchHeight }, k)}
            min={1}
          />
          <Toggle checked={!!l.frame} change={(frame) => p.legend({ frame })}>
            {t('흰 배경과 테두리')}
          </Toggle>
          <Toggle checked={!!l.includeEmpty} change={(includeEmpty) => p.legend({ includeEmpty })}>
            {t('사용하지 않은 분류 표시')}
          </Toggle>
          <Toggle checked={!!l.other} change={(v) => p.legend({ other: v ? { text: '기타' } : undefined })}>
            {t('미분류 지역 표시')}
          </Toggle>
          {l.other && (
            <input
              aria-label={t('미분류 항목 이름')}
              className="ms-input"
              value={l.other.text}
              onChange={(e) => p.legend({ other: { text: e.target.value } }, 'other')}
            />
          )}
          <button className="ms-field" onClick={p.fitLegend}>
            <Scan />{t('빈 공간에 배치')}
          </button>
          {!l.includeEmpty && !l.other && !p.counts.size && (
            <p className="ms-note">{t('첫 지역을 칠하면 범례가 나타납니다.')}</p>
          )}
        </>
      )}
      <button className="ms-field" onClick={() => p.panel('palette')}>
        <ListFilter />
        {t('분류 이름과 순서 편집')}
      </button>
    </>
  )
}

export function PaintPanel({ s }: { s: Studio }) {
  const p = s.paint
  return (
    <section className="ms-section mp-panel">
      <h3>
        <PaintBucket />
        {t('지역 색칠')}
        <button onClick={() => s.setTool('select')}>
          <Check />
          {t('완료')}
        </button>
      </h3>
      <div className="mp-segment" role="group" aria-label={t('분류 편집')}>
        <button aria-pressed={p.page === 'palette'} onClick={() => p.panel('palette')}>
          {t('색과 무늬')}
        </button>
        <button aria-pressed={p.page === 'legend'} onClick={() => p.panel('legend')}>
          {t('범례')}
        </button>
      </div>
      {p.page === 'palette' && <PaintModes s={s} />}
      <Toggle
        checked={!!p.set.legend}
        change={(on) => {
          if (on) s.feature('categoryKey')
          p.toggleLegend(on)
        }}
      >
        {t('지도에 분류 범례 표시')}
      </Toggle>
      {p.page === 'palette' && (
        <button className="ms-field" onClick={() => s.data(true)}>
          <FileSpreadsheet />
          {t('분류표 붙여넣기')}
        </button>
      )}
      {p.page === 'palette' ? <GroupList s={s} /> : <LegendSettings s={s} />}
    </section>
  )
}
