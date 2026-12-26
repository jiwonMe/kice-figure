import { t } from '../../src/i18n/index'
import { useEffect, useMemo, useState } from 'react'
import { AlignEndHorizontal, AlignEndVertical, AlignStartHorizontal, AlignStartVertical, Scan } from 'lucide-react'
import { planCards, type CardPlacement } from '../../src/maps/card-plan'
import { keepPrintedMapOnPage } from '../../src/maps/fit-paper'
import type { Studio } from './useMapStudio'
import { Toggle } from './MapInputs'
import './card-layout.css'

const bulk = [
  [
    'columns',
    t('양옆'),
    [
      [2, 3],
      [2, 13],
      [22, 3],
      [22, 13],
    ],
  ],
  [
    'rows',
    t('위아래'),
    [
      [5, 1],
      [19, 1],
      [5, 15],
      [19, 15],
    ],
  ],
  [
    'around',
    t('둘레'),
    [
      [2, 8],
      [22, 8],
      [12, 1],
      [12, 15],
    ],
  ],
] as const
const edge = [
  ['left', t('왼쪽'), AlignStartVertical],
  ['right', t('오른쪽'), AlignEndVertical],
  ['top', t('위쪽'), AlignStartHorizontal],
  ['bottom', t('아래쪽'), AlignEndHorizontal],
] as const

export function CardLayoutTools({ s }: { s: Studio }) {
  const [outside, setOutside] = useState(false)
  const { m, items, ids, previewCards, paths, page } = s
  const all = useMemo(() => items.filter((q) => q.row.card).map((q) => q.id), [items])
  const fit = useMemo(() => keepPrintedMapOnPage(m, page, paths), [m, page, paths])
  const multiple = ids.length > 1
  useEffect(() => () => previewCards(undefined), [previewCards])
  function controls(placement: CardPlacement, title: string) {
    const plan = () => planCards(m, items, ids, { placement, outside })
    const sample = () => previewCards({ source: m, map: plan() })
    const clear = () => previewCards(undefined)
    return {
      'aria-label': t('설명 카드 {0} 배치', title),
      title: t('{0} 배치 · 올려서 미리 보기', title),
      onMouseEnter: sample,
      onMouseLeave: clear,
      onFocus: (e: React.FocusEvent<HTMLButtonElement>) => {
        if (e.currentTarget.matches(':focus-visible')) sample()
      },
      onBlur: clear,
      onClick: () => {
        const next = plan()
        clear()
        s.change(next)
        s.notify(t('설명 카드 {0}개를 {1}에 배치했습니다.', ids.length, title))
      },
    }
  }
  return (
    <div className="ms-card-plan" role="group" aria-label={t('설명 카드 정렬')}>
      <div>
        <span>{t('카드 배치')}</span>
        {all.length > ids.length && (
          <button onClick={() => s.select(all)} aria-label={t('설명 카드 모두 선택')}>
            {t('모두 선택 · {0}', all.length)}
          </button>
        )}
      </div>
      {multiple && (
        <div className="ms-card-compositions">
          {bulk.map(([id, title, rects]) => (
            <button key={id} {...controls(id, title)}>
              <svg aria-hidden="true" viewBox="0 0 32 22">
                <rect x="6" y="4" width="20" height="14" stroke="currentColor" fill="none" opacity=".75" />
                {rects.map(([x, y]) => (
                  <rect
                    key={x + '-' + y}
                    x={x}
                    y={y}
                    width="8"
                    height="6"
                    rx="1"
                    stroke="currentColor"
                    fill="var(--ms-dim, #333)"
                  />
                ))}
              </svg>
              {title}
            </button>
          ))}
        </div>
      )}
      <div className="ms-card-edge">
        {edge.map(([id, title, Icon]) => (
          <button key={id} {...controls(id, title)}>
            <Icon aria-hidden="true" />
            {!multiple && <small>{title}</small>}
          </button>
        ))}
      </div>
      <div>
        <Toggle checked={outside} change={setOutside} tip={t('다음 배치에서 지도 바깥쪽에 여백을 둡니다')}>
          {t('도곽 밖에 배치')}
        </Toggle>
        {fit !== m && (
          <button
            aria-label={t('설명 카드까지 용지에 맞추기')}
            data-ui-hint="" aria-description={t('지도와 모든 설명이 용지 안에 들어가게 조정')}
            onClick={() => {
              s.change(fit)
              s.notify(t('지도와 카드를 용지 안에 맞췄습니다.'))
            }}
          >
            <Scan />
            {t('용지 맞춤')}
          </button>
        )}
      </div>
    </div>
  )
}
