import { t } from '../../src/i18n/index'
import { TileEditor } from './TileEditor'
import { minTileStep } from '../../src/drawing/pattern-tile'
import { SlidersHorizontal, X } from 'lucide-react'
import {
  hasColumns,
  inkAngle,
  inkPitch,
  inkKinds,
  inkLength,
  motifPath,
  type InkPattern,
  type InkKind,
} from '../../src/drawing/pattern-motifs'
import { Pick } from '../properties/ScienceFields'
import type { CommonFields } from '../properties/OffsetFields'
import type { Path } from '../model'

const names: Record<InkKind, string> = {
  hatch: t('평행선'),
  dots: t('점'),
  grain: t('불규칙한 점'),
  fibers: t('섬유'),
  brick: t('벽돌'),
  crosses: t('십자'),
  chevron: t('V자'),
  bars: t('짧은 선'),
  pebbles: t('자갈'),
  tile: t('기호 타일'),
}
export const swatches: Record<InkKind, React.ReactNode> = {
  tile: (
    <g>
      <path d="M2 6h6m-3-3v6m12-3h6m-3-3v6m12-3h6m-3-3v6" />
      <path d="M12 12l3.5 3.5L12 19l-3.5-3.5ZM27 12l3.5 3.5L27 19l-3.5-3.5Z" />
    </g>
  ),
  hatch: <path d="M-4 23L23-4M4 23L31-4M12 23L39-4M20 23L47-4M-12 23L15-4M-20 23L7-4" />,
  dots: <path strokeWidth={2.25} strokeDasharray=".1 6.9" d="M5 3H40M1.5 8H40M5 13H40M1.5 18H40" />,
  grain: (
    <path
      strokeWidth={1.85}
      strokeDasharray=".1 5 .1 3 .1 8 .1 6 .1 4"
      d="M2 2L34 4M0 8L37 6M5 11L35 13M2 16L38 17M6 19L36 20"
    />
  ),
  fibers: (
    <path d="M3 4Q9 6 12-2M0 17Q3 10 10 9M4 18L18 13M15 4L23 2M22 14L33 6M21 16L17 20M30 16L35 15M26 20L40 13M16 7L10 19M27 0L20 10M27 5L33 1" />
  ),
  ...(Object.fromEntries(
    (['brick', 'crosses', 'chevron', 'pebbles', 'bars'] as const).map((kind) => [
      kind,
      <path d={motifPath({ kind, spacing: kind === 'brick' ? 6 : 7 }, { x: 18, y: 10 }, 24)} />,
    ]),
  ) as Record<'brick' | 'crosses' | 'chevron' | 'pebbles' | 'bars', React.ReactNode>),
}
export function PatternSwatches({ value, onPick }: { value?: InkKind; onPick: (kind?: InkKind) => void }) {
  return (
    <div className="ink-swatches" role="group" aria-label={t('무늬 견본')}>
      <button data-ui-hint="" aria-label={t('무늬 없음')} aria-pressed={!value} onClick={() => onPick()}>
        <svg viewBox="0 0 36 20">
          <path d="M-4 22L40-2" stroke="#fa4545" strokeWidth="2" />
        </svg>
      </button>
      {inkKinds.map((kind) => (
        <button
          key={kind}
          data-ui-hint="" aria-description={names[kind]}
          aria-label={t('{0} 무늬', names[kind])}
          aria-pressed={value === kind}
          onClick={() => onPick(kind)}
        >
          <svg
            viewBox="0 0 36 20"
            preserveAspectRatio="xMidYMid slice"
            fill="none"
            stroke="#37373a"
            strokeWidth={1.25}
            strokeLinecap="round"
          >
            {swatches[kind]}
          </svg>
        </button>
      ))}
    </div>
  )
}

export function PatternFields({
  fields,
  path: q,
  value: v,
  radius: r,
  onEdit,
  editing,
  onDone,
  onPattern,
}: {
  fields: CommonFields
  path: Path
  value?: InkPattern
  radius: number
  onEdit?: () => void
  editing?: boolean
  onDone?: () => void
  onPattern?: (pattern?: InkPattern) => void
}) {
  const { set, num, text, clear } = fields
  const minimum = (kind: InkKind) =>
    kind === 'tile'
      ? minTileStep(v ?? { kind, spacing: 24 }, r)
      : Math.max(0.1, r / (kind === 'hatch' ? 4090 : 177))
  const assign = (kind?: InkKind) => {
    const next = kind ? { ...v, spacing: Math.max(v?.spacing ?? 7, minimum(kind)), kind } : undefined
    if (next?.kind === 'tile' && v?.kind !== 'tile' && !v?.symbols) {
      next.pitch = next.spacing = Math.max(24, minimum('tile'))
      next.size = 1
      delete next.length
    }
    if (next?.pitch && hasColumns(next.kind)) next.pitch = Math.max(next.pitch, minimum(kind!))
    if (onPattern) return onPattern(next)
    if (next) set(q, next)
    else if (v) clear(q)
  }
  return (
    <>
      <Pick
        label={t('무늬')}
        value={v?.kind ?? ''}
        options={[['', t('없음')], ...inkKinds.map((kind): [string, string] => [kind, names[kind]])]}
        change={(kind) => assign(kind ? (kind as InkKind) : undefined)}
      />
      <PatternSwatches value={v?.kind} onPick={assign} />
      {v && (
        <>
          {v.kind === 'tile' && (
            <TileEditor
              value={v}
              radius={r}
              save={(next) => {
                if (onPattern) onPattern(next)
                else set(q, next)
              }}
            />
          )}
          {onEdit && (
            <div className="science-row">
              <button onClick={editing ? onDone : onEdit}>
                {editing ? (
                  <>
                    <X />
                    {t('무늬 편집 완료')}
                  </>
                ) : (
                  <>
                    <SlidersHorizontal />
                    {t('캔버스에서 무늬 조절')}
                  </>
                )}
              </button>
            </div>
          )}
          {editing && (
            <p className="science-help">
              {t('가운데를 끌어 시작점을 옮기고 양쪽 화살표로 간격을 맞춥니다. 원을 돌리면 방향이 바뀝니다. Shift로 15°씩 회전합니다.')}
            </p>
          )}
          {num(
            [...q, 'spacing'],
            hasColumns(v.kind) ? t('세로 간격') : t('간격'),
            7,
            minimum(v.kind),
            Math.max(150, r / 177),
          )}
          {hasColumns(v.kind) &&
            num([...q, 'pitch'], t('가로 간격'), inkPitch(v), minimum(v.kind), Math.max(300, r / 177))}
          {num([...q, 'angle'], t('기울기'), inkAngle(v), -360, 360)}
          {num([...q, 'phase'], hasColumns(v.kind) ? t('세로 시작 위치') : t('시작 위치'), 0, -200, 200)}
          {hasColumns(v.kind) && num([...q, 'offset'], t('가로 시작 위치'), 0, -200, 200)}
          {num(
            [...q, 'size'],
            v.kind === 'tile'
              ? t('점 반지름 · 선 굵기')
              : v.kind === 'dots' || v.kind === 'grain'
                ? t('점 반지름')
                : t('선 굵기'),
            1,
            0.01,
            16,
            0.05,
          )}
          {['tile', 'fibers', 'bars', 'crosses', 'pebbles', 'chevron'].includes(v.kind) &&
            num([...q, 'length'], v.kind === 'fibers' ? t('섬유 길이') : t('기호 길이'), inkLength(v), 0.1, 250)}
          {['grain', 'fibers', 'pebbles'].includes(v.kind) && (
            <div className="science-row">
              <button onClick={() => set([...q, 'seed'], (v.seed ?? 17) + 1)}>{t('무늬 새로 섞기')}</button>
            </div>
          )}
          {num([...q, 'opacity'], t('무늬 불투명도'), 1, 0, 1, 0.01)}
          {text([...q, 'color'], t('무늬 색'), 'black')}
        </>
      )}
    </>
  )
}
