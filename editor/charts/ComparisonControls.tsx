import { t } from '../../src/i18n/index'
import { Columns2, Columns3, Grid2X2, Rows2, Scaling } from 'lucide-react'
import {
  comparisonSheet,
  panelSheet,
  panelTitle,
  comparableAxes,
  syncScales,
  type ChartPanels,
  type Panel,
} from '../../src/charts/comparison-sheet'
import { reflowPanels, repeatPanel } from '../../src/workspace/chart-panels'
import { parentOrigin } from '../../src/workspace/layer-resize'
import { printPage } from '../../src/workspace/artboard'
import { type Document, type Path, type Update } from '../model'
import { Spreadsheet } from './Spreadsheet'
import { Section, InspectorText } from '../properties/PropertyControls'
import type { FigureMark } from '../../src/types'

type Scope = { doc: Document; id: string }
function limits({ doc, id }: Scope) {
  const origin = parentOrigin(doc, id)
  if (!origin || !doc.page || !printPage(doc)) return
  const { width, height } = doc.page
  return { x: width * 0.02 - origin.x, y: height * 0.02 - origin.y, width: width * 0.96, height: height * 0.96 }
}
export function RepeatChart({
  mark,
  selectPart,
  ...scope
}: Scope & {
  mark: Panel
  selectPart: (part: string, next?: FigureMark) => void
}) {
  const repeat = (n: number) => selectPart('', repeatPanel(mark, n, limits(scope)))
  return (
    <Section name={t('비교 그래프 만들기')}>
      <div className="science-row">
        <button data-ui-hint="" aria-description={t('같은 크기와 축으로 2개 나란히')} onClick={() => repeat(2)}>
          <Columns2 />
          {t('2개')}
        </button>
        <button data-ui-hint="" aria-description={t('같은 크기와 축으로 3개 나란히')} onClick={() => repeat(3)}>
          <Columns3 />
          {t('3개')}
        </button>
        <button data-ui-hint="" aria-description={t('같은 크기와 축으로 네 칸에 배치')} onClick={() => repeat(4)}>
          <Grid2X2 />2 × 2
        </button>
      </div>
    </Section>
  )
}

export function ComparisonControls({
  mark,
  base,
  update,
  dataTab,
  ...scope
}: Scope & {
  mark: ChartPanels
  base: Path
  update: Update
  dataTab: boolean
}) {
  const { marks } = mark
  const sheet = comparisonSheet(mark, base)
  if (dataTab)
    return sheet ? (
      <>
        <Spreadsheet title={t('비교 그래프 데이터')} sheet={sheet} update={update} />
        <p className="science-help">
          {t('첫 열의 범주는 모든 그래프에 적용됩니다. 표를 확대하면 여러 열을 한 번에 붙여넣을 수 있습니다.')}
        </p>
      </>
    ) : (
      <>
        {marks.map((m, j) => (
          <Spreadsheet
            key={j}
            title={panelTitle(m, j)}
            sheet={panelSheet(m, [...base, 'marks', j])}
            update={update}
          />
        ))}
      </>
    )
  const reflow = (columns: number) => update([[base, reflowPanels(mark, columns, limits(scope))]])
  const canSync = comparableAxes(marks)
  return (
    <>
      <Section name={t('비교 그래프')}>
        <div className="science-row">
          <button data-ui-hint="" aria-description={t('가로로 나란히')} onClick={() => reflow(marks.length)}>
            <Columns2 />
            {t('가로')}
          </button>
          <button data-ui-hint="" aria-description={t('세로로 나란히')} onClick={() => reflow(1)}>
            <Rows2 />
            {t('세로')}
          </button>
          {marks.length > 2 && (
            <button data-ui-hint="" aria-description={t('두 열로 배치')} onClick={() => reflow(2)}>
              <Grid2X2 />
              {t('2열')}
            </button>
          )}
        </div>
        {canSync && (
          <div className="science-row">
            <button onClick={() => update([[[...base, 'marks'], syncScales(marks, true)]])}>
              <Scaling />
              {t('같은 눈금으로 맞추기')}
            </button>
          </div>
        )}
        <p className="science-help">
          {t('{0} Ctrl/⌘를 누른 채 클릭하면 한 그래프만 선택됩니다.', sheet
            ? t('데이터 탭에서 여러 그래프의 값을 한 표에 붙여넣으세요.')
            : t('데이터 탭에서 그래프별로 값을 고칠 수 있습니다.'))}
        </p>
      </Section>
      <Section name={t('그래프 제목')}>
        {marks.map((q, j) => (
          <InspectorText
            key={j}
            name={t('{0}번 제목', String(j + 1))}
            value={q.title?.text ?? ''}
            change={(v) =>
              update(
                [[[...base, 'marks', j, 'title'], { ...q.title, text: v }]],
                'panel-title-' + scope.id + '-' + j,
              )
            }
          />
        ))}
      </Section>
    </>
  )
}
