import { t } from '../../../src/i18n/index'
import { Plus, Trash2, ArrowLeft, ArrowRight, CopyPlus } from 'lucide-react'
import { Numeric, Section, InspectorText } from '../../properties/PropertyControls'
import { controls, Pick, type ScienceProps } from '../../properties/ScienceFields'
import { Spreadsheet } from '../../charts/Spreadsheet'
import type { Path } from '../../model'
import { type Sheet, columnName } from '../../../src/workspace/sheet'
import { gridLayout } from '../../../src/maps/grid/layout'
import { addPanel, gridPart, panelKey, reorderPanel, writeGrid, resizeGrid } from '../../../src/maps/grid/edit'
import {
  maxGridSide,
  maxPanels,
  type GridMapMark as Grid,
  type GridKey,
  type GridSymbol,
} from '../../../src/maps/grid/types'
import { symbols } from './GridPalette'

export const panelNames = (m: Grid): [string, string][] =>
  m.panels.map((p, i) => [String(i), i + 1 + ' · ' + (p.title || t('지도'))])
export function GridPanels(props: ScienceProps<Grid>) {
  const { mark: m, focusPart, selectPart, base, update, dataTab } = props
  const { text, num, change } = controls(props)
  const i = gridPart(m, focusPart)?.i ?? 0,
    p = m.panels[i],
    path = ['panels', i]
  const g = gridLayout(m)
  const add = (n?: number) => selectPart(panelKey(m.panels.length), addPanel(m, n))
  const move = (to?: number) =>
    selectPart(panelKey(to ?? Math.min(i, m.panels.length - 2)), reorderPanel(m, i, to))
  const sheet: Sheet = {
    headers: Array.from({ length: m.columns }, (_, i) => columnName(i)),
    rows: Array.from({ length: m.rows }, (_, r) =>
      Array.from({ length: m.columns }, (_, c) => ({ value: p.values?.[r]?.[c] ?? '' })),
    ),
    write: ({ row, col }, matrix) => [[base, writeGrid(m, { i, r: row, c: col }, matrix)]],
    append: m.rows < maxGridSide ? () => [[base, resizeGrid(m, m.rows + 1, m.columns)]] : undefined,
  }
  return (
    <Section name={t('비교 지도 · {0}장', m.panels.length)}>
      <Pick
        label={t('편집할 지도')}
        value={String(i)}
        options={panelNames(m)}
        change={(v) => selectPart(panelKey(Number(v)))}
      />
      <div className="grid-map-actions">
        <button aria-label={t('앞으로 이동')} data-ui-hint="" aria-description={t('왼쪽으로')} disabled={!i} onClick={() => move(i - 1)}>
          <ArrowLeft />
        </button>
        <button
          aria-label={t('빈 지도 추가')}
          data-ui-hint="" aria-description={t('같은 범위의 빈 지도 추가')}
          disabled={m.panels.length === maxPanels}
          onClick={() => add()}
        >
          <Plus />
          {t('추가')}
        </button>
        <button aria-label={t('선택 지도 복제')} disabled={m.panels.length === maxPanels} onClick={() => add(i)}>
          <CopyPlus />
          {t('복제')}
        </button>
        <button
          aria-label={t('뒤로 이동')}
          data-ui-hint="" aria-description={t('오른쪽으로')}
          disabled={i === m.panels.length - 1}
          onClick={() => move(i + 1)}
        >
          <ArrowRight />
        </button>
        <button
          data-danger
          aria-label={t('선택 지도 삭제')}
          data-ui-hint=""
          disabled={m.panels.length === 1}
          onClick={() => move()}
        >
          <Trash2 />
        </button>
      </div>
      {text([...path, 'title'], t('지도 제목'))}
      {text([...path, 'unit'], t('단위 표기'))}
      {i > 0 && num([...path, 'gap'], t('앞 지도와 간격'), g.gap, 0, 500)}
      {m.panels.length > 1 && (
        <button
          className="grid-link"
          onClick={() =>
            change({ ...m, gap: g.panels[i || 1].before, panels: m.panels.map(({ gap: _, ...p }) => p) })
          }
        >
          {t('모든 지도 간격 맞추기')}
        </button>
      )}
      {dataTab ? (
        <>
          <Spreadsheet title={t('{0} · 칸 값', (p.title || t('{0}번 지도', i + 1)))} sheet={sheet} update={update} />
          <p className="grid-map-note">
            {t('표를 복사해 붙여넣으면 범위가 자동으로 늘어납니다. 모든 지도는 같은 행과 열을 씁니다.')}
          </p>
        </>
      ) : (
        <p className="grid-map-note">
          {t('제목과 칸을 더블클릭해 직접 입력하세요. ')}<strong>{t('데이터')}</strong>{t('에서 표 전체를 편집할 수 있습니다.')}
        </p>
      )}
    </Section>
  )
}

export function GridKeys({ props, shared }: { props: ScienceProps<Grid>; shared: boolean }) {
  const { mark: m, focusPart } = props
  const { set, num } = controls(props),
    g = gridLayout(m)
  const i = gridPart(m, focusPart)?.i ?? 0
  const list = (shared ? m.legend : m.panels[i].key) ?? []
  const path: Path = shared ? ['legend'] : ['panels', i, 'key']
  const change = (index: number, patch: Partial<GridKey>) =>
    set(
      path,
      list.map((item, j) => (index === j ? { ...item, ...patch } : item)),
      true,
    )
  const add = (symbol: GridSymbol) => set(path, [...list, { symbol, text: symbols[symbol] }])
  const title = shared ? t('공통 범례') : t('{0}번 지도 범례', i + 1)
  return (
    <Section name={title} open={!!list.length && props.dataTab}>
      {list.map((key, j) => (
        <div className="grid-map-entry" key={j}>
          <div className="grid-map-item">
            <Pick
              label={t('기호 {0}', (j + 1))}
              value={key.symbol}
              options={Object.entries(symbols)}
              change={(v) => change(j, { symbol: v as GridSymbol })}
            />
            <button
              aria-label={t('{0} {1} 삭제', title, (j + 1))}
              onClick={() =>
                set(
                  path,
                  list.filter((_, k) => k !== j),
                )
              }
            >
              <Trash2 />
            </button>
          </div>
          <InspectorText name={t('설명 {0}', (j + 1))} value={key.text} change={(text) => change(j, { text })} />
        </div>
      ))}
      <div className="science-row">
        <button
          aria-label={t('{0} 항목 추가', title)}
          disabled={list.length >= 24}
          onClick={() => add(list.length ? 'hatch' : 'gray')}
        >
          <Plus />
          {t('항목 추가')}
        </button>
        {!list.length && (
          <button
            onClick={() => {
              const items = new Set<GridSymbol>()
              for (const panel of shared ? m.panels : [m.panels[i]]) {
                for (const fill of (panel.fills ?? []).flat()) if (fill) items.add(fill)
                if (panel.dots?.length) items.add('dot')
              }
              if (m.targets?.length) items.add('target')
              if (m.road) items.add('road')
              if (!items.size) items.add('white')
              set(
                path,
                [...items].map((symbol) => ({ symbol, text: symbols[symbol] })),
              )
            }}
          >
            {t('사용한 기호 가져오기')}
          </button>
        )}
      </div>
      {!!list.length &&
        (shared ? (
          num(['legendGap'], t('아래 간격'), g.keySize * 0.9)
        ) : (
          <>
            {num(['panels', i, 'keyX'], t('범례 X'), 0)}
            {num(['panels', i, 'keyGap'], t('범례 Y'), g.keySize * 1.04)}
          </>
        ))}
    </Section>
  )
}

export function GridSize(props: ScienceProps<Grid>) {
  const { mark: m, base, update } = props
  const { num, change } = controls(props),
    g = gridLayout(m)
  const count = (rows: boolean) => (
    <Numeric
      name={rows ? t('행 수') : t('열 수')}
      value={rows ? m.rows : m.columns}
      bounds={[1, maxGridSide, 1]}
      change={(v, k) => {
        update([[base, resizeGrid(m, rows ? v : m.rows, rows ? m.columns : v)]], k)
      }}
    />
  )
  return (
    <Section name={t('공통 격자')} summary={t('{0}행 · {1}열', m.rows, m.columns)}>
      {count(true)}
      {count(false)}
      <div className="grid-pair">
        <Numeric
          name={t('칸 너비')}
          value={g.w}
          bounds={[1, 500, 0.1]}
          change={(cellWidth, key) => update([[base, { ...m, cellWidth, cellHeight: g.h }]], key)}
        />
        {num(['cellHeight'], t('칸 높이'), g.h, 1, 500)}
      </div>
      {g.w !== g.h && (
        <button className="grid-link" onClick={() => change({ ...m, cellHeight: g.w })}>
          {t('정사각형 칸으로 맞추기')}
        </button>
      )}
      {m.panels.length > 1 && num(['gap'], t('지도 간격'), g.gap, 0, 500)}
      {num(['fontSize'], t('글자 크기'), g.fs, 1, 150)}
      <p className="grid-map-note">
        {t('행·열을 줄이면 범위 밖의 값과 점이 지워집니다. 실행 취소로 복구할 수 있습니다.')}
      </p>
    </Section>
  )
}
