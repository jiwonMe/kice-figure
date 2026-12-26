import { t } from '../../src/i18n/index'
import { ArrowLeftRight, ArrowDown01, FlipHorizontal2, RotateCcw, RotateCw, Trash2 } from 'lucide-react'
import { sharedOffset } from '../../src/workspace/layer-selection'
import { kitNames } from '../../src/probability/presets'
import { kitLayout } from '../../src/probability/layout'
import { chairGeometry } from '../../src/probability/chair-geometry'
import { applyKitAction, colorItems, type KitAction } from '../../src/probability/operations'
import { shades } from '../../src/probability/tokens'
import type { Kit, Shade } from '../../src/probability/types'
import type { Path, Update } from '../model'
import { InspectorText, Numeric, Section } from '../properties/PropertyControls'
import { shadeNames } from './options'
import './kit.css'

type Props = {
  mark: Kit
  base: Path
  items: number[]
  update: Update
  remove?: () => void
}

export function KitItemControls({ mark: m, base, items, update, remove }: Props) {
  if (!items.length || items.some((i) => !m.items[i])) return null
  const i = items[0],
    q = m.items[i],
    many = items.length > 1
  const text = (key: 'text' | 'caption', name: string) => {
    const path = [...base, 'items', i, key]
    return (
      <InspectorText name={name} value={q[key] ?? ''} change={(v) => update([[path, v]], JSON.stringify(path))} />
    )
  }
  const layout = kitLayout(m)
  const dice = m.kind === 'die',
    coin = m.kind === 'coin'
  const name = t(kitNames[m.kind])
  const act = (action: KitAction) => update([[base, applyKitAction(m, items, action)]])
  const shade = (key?: Shade) => update([[base, colorItems(m, items, key)]])
  const chosen = (key?: Shade) => items.every((j) => m.items[j].shade === key)
  const field = (
    prop: 'size' | 'fontSize' | 'angle' | 'dx' | 'dy',
    title: string,
    fallback: number | ((index: number) => number),
    min: number,
    max: number,
    step = 0.1,
  ) => {
    const values = items.map((j) => m.items[j][prop] ?? (typeof fallback === 'number' ? fallback : fallback(j)))
    const range: [number, number] = [Math.min(...values), Math.max(...values)]
    return (
      <Numeric
        name={title}
        value={values[0]}
        bounds={[min, max, step]}
        mixed={
          range[0] === range[1]
            ? undefined
            : {
                range,
                shift(delta, token) {
                  const offset = sharedOffset(range, delta, min, max)
                  // Restore entire original items on Escape, including inherited sizes.
                  update(
                    items.map((j, k) => [
                      [...base, 'items', j],
                      offset ? { ...m.items[j], [prop]: Number((values[k] + offset).toFixed(10)) } : m.items[j],
                    ]),
                    token,
                  )
                },
              }
        }
        change={(value, token) =>
          update(
            items.map((j) => [[...base, 'items', j, prop], value]),
            token,
          )
        }
      />
    )
  }
  return (
    <Section
      name={many ? t('{0} 공통 속성', name) : t('{0} {1} · 선택', name, (i + 1))}
      summary={many ? t('{0}개', items.length) : undefined}
    >
      <div className={many ? 'science-row kit-pair' : 'science-row'}>
        {m.kind === 'chair' && (
          <button onClick={() => act('turn')} data-ui-hint={t('의자 180° 돌리기')}>
            <RotateCw />
            {t('180° 회전')}
          </button>
        )}
        {(coin || m.kind === 'card' || m.kind === 'tile') && (
          <button onClick={() => act('flip')} aria-pressed={many ? undefined : !!q.back}>
            <FlipHorizontal2 />
            {many ? t('뒤집기') : q.back ? t('앞면으로') : t('뒷면으로')}
          </button>
        )}
        <button onClick={() => act('reset')} data-ui-hint={t('크기와 위치, 각도 초기화')}>
          <RotateCcw />
          {t('초기화')}
        </button>
        {remove && (
          <button className="remove" onClick={remove} aria-label={t('항목 삭제')}>
            <Trash2 />
          </button>
        )}
      </div>
      {many && !dice && !coin && (
        <div className="science-row kit-pair">
          <button
            onClick={() => act(items.length === 2 ? 'swap' : 'reverse')}
            data-ui-hint={t('선택한 순서를 기준으로 내용만 바꿉니다')}
          >
            <ArrowLeftRight />
            {items.length === 2 ? t('자리 바꾸기') : t('순서 뒤집기')}
          </button>
          <button onClick={() => act('number')} data-ui-hint={t('선택한 순서대로 1부터 번호를 붙입니다')}>
            <ArrowDown01 />
            {t('연속 번호')}
          </button>
        </div>
      )}
      {!many && !dice && text('text', t('내용'))}
      {!many && m.kind === 'chair' && q.text && chairGeometry(m, layout, layout.cells[i]).rear && (
        <p className="kit-back-note">{t('등받이 뒤쪽입니다. 의자를 돌리면 번호가 보입니다.')}</p>
      )}
      {!many && text('caption', t('아래 설명'))}
      {!dice && !coin && (
        <div className="science-row kit-shades" role="group" aria-label={t('선택 채우기')}>
          {(Object.keys(shadeNames) as Shade[]).map((key) => (
            <button
              className="kit-color"
              key={key}
              data-ui-hint={shadeNames[key]}
              aria-label={shadeNames[key]}
              aria-pressed={chosen(key)}
              onClick={() => shade(key)}
            >
              <i className="kit-spot" style={{ background: shades[key] }} />
            </button>
          ))}
          <button onClick={() => shade()} aria-pressed={chosen()}>
            {t('자동')}
          </button>
        </div>
      )}
      {field('size', t('선택 크기'), m.size, 1, 999)}
      {!dice &&
        field(
          'fontSize',
          t('선택 글자'),
          (j) => (coin ? (m.items[j].back ? 0.44 : 0.145) * layout.cells[j].width : layout.fs),
          1,
          440,
        )}
      {!dice && !coin && field('angle', t('회전'), 0, -360, 360, 1)}
      {field('dx', t('가로 이동'), 0, -500, 1000)}
      {field('dy', t('세로 이동'), 0, -500, 1000)}
    </Section>
  )
}
