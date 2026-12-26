import { t } from '../../src/i18n/index'
import { TableSizePicker } from '../charts/TableSizePicker'
import { scaleTool } from '../../src/charts/number-line-edit'
import { axesTool } from '../../src/charts/plot-compose'
import { flowTool } from '../../src/diagrams/flow-compose'
import { PaintField } from '../properties/PaintField'
import { Numeric, Section, PropertyPanel, PropertyTools } from '../properties/PropertyControls'
import {
  connectorTool,
  defaults,
  definitions,
  painted,
  shapeTool,
  writingTool,
  type DrawingStyle,
} from './drawing-tools'
import type { DrawTool } from '../model'
import { RotateCcw, X } from 'lucide-react'

export function DrawingInspector({
  tool,
  style,
  change,
  cancel,
}: {
  tool: DrawTool
  style: DrawingStyle
  change: (style: DrawingStyle) => void
  cancel: () => void
}) {
  const [name, Icon, key, tip] = definitions[tool]
  const set = (values: Partial<DrawingStyle>) => change({ ...style, ...values })
  const columns = tool === 'plotColumns'
  const ruler = scaleTool(tool),
    power = tool === 'powerRuler'
  const axis = axesTool(tool) || columns
  const free = tool === 'pen' || tool === 'pencil'
  const fills = shapeTool(tool) || tool === 'rect' || tool === 'circle'
  const toggle = (
    field:
      | 'dashed'
      | 'filled'
      | 'fillPaths'
      | 'repeat'
      | 'grid'
      | 'ticks'
      | 'tableHeader'
      | 'tableDiagonal'
      | 'lineTicks'
      | 'lineTitle'
      | 'lineOrigin'
      | 'axisTitles'
      | 'showZero'
      | 'numbers'
      | 'columnsStack'
      | 'columnsHorizontal'
      | 'verticalParens',
    label: string,
  ) => (
    <button
      className="draw-switch" data-property-name={label} data-property-kind="flag" data-inspector-field=""
      role="checkbox"
      aria-checked={style[field]}
      onClick={() => set({ [field]: !style[field] })}
    >
      {label}
      <span aria-hidden="true" />
    </button>
  )
  return (
    <PropertyPanel className="draw-inspector">
      <div className="object">
        <span>
          <Icon />
        </span>
        <b>{name}</b>
        <small>{key}</small>
        <PropertyTools />
        <button data-ui-hint="" aria-label={t('선택 도구로 돌아가기')} onClick={cancel}>
          <X />
        </button>
      </div>
      <div className="scroll">
        <Section name={t('그리는 방법')}>
          <p>{tip}</p>
          {flowTool(tool) && (
            <>
              <p>{t('선택한 순서도에 도형을 추가합니다. 별도 순서도는 Alt를 누르고 그리세요.')}</p>
              <p>{t('연결점을 눌러 옆에 추가하거나 빈 곳으로 드래그하세요. Shift를 누르면 직각으로 꺾입니다.')}</p>
            </>
          )}
          {tool === 'pen' && (
            <p>
              {t('선택한 선의 양 끝에서 이어 그릴 수 있습니다. Alt를 누르고 클릭하면 새 선이 시작됩니다. Backspace로 마지막 점을 지우고 Esc로 취소하세요.')}
            </p>
          )}
          {(tool === 'dimension' || connectorTool(tool)) && (
            <p>
              {t('빗면의 두 점에 맞추면 점을 옮길 때 선이 따라옵니다. Ctrl 또는 ⌘을 누르고 그리면 연결하지 않습니다.')}
            </p>
          )}
          {tool === 'formula' && (
            <p>
              {t('분수는 \\frac{a}{b}, 벡터는 \\vec{v}처럼 입력합니다.')}
            </p>
          )}
        </Section>
        {tool === 'tableGrid' && (
          <Section name={t('표 크기')}>
            <TableSizePicker
              rows={style.tableRows}
              columns={style.tableColumns}
              onPick={(tableRows, tableColumns) => set({ tableRows, tableColumns })}
            />
            <Numeric
              name={t('행 수')}
              value={style.tableRows}
              bounds={[1, 100, 1]}
              change={(tableRows) => set({ tableRows })}
            />
            <Numeric
              name={t('열 수')}
              value={style.tableColumns}
              bounds={[1, 100, 1]}
              change={(tableColumns) => set({ tableColumns })}
            />
            {toggle('tableDiagonal', t('첫 칸 대각선 머리글'))}
            {toggle('tableHeader', t('첫 행에 배경색'))}
            {style.tableHeader && <PaintField name={t('첫 행')} value={style.fill} change={(fill) => set({ fill })} />}
            <PaintField name={t('표 테두리')} value={style.stroke} change={(stroke) => set({ stroke })} />
            <p>{t('Shift 정사각형 셀 · Alt 중심 기준')}</p>
          </Section>
        )}
        {ruler && (
          <Section name={t('수직선 설정')}>
            <Numeric
              name={power ? t('최소 지수') : t('시작값')}
              value={power ? style.powerMin : style.lineMin}
              bounds={power ? [-100, style.powerMax - 1, 1] : [-1e9, style.lineMax - 0.0001, 0.1]}
              change={(n) => set(power ? { powerMin: n } : { lineMin: n })}
            />
            <Numeric
              name={power ? t('최대 지수') : t('끝값')}
              value={power ? style.powerMax : style.lineMax}
              bounds={power ? [style.powerMin + 1, 100, 1] : [style.lineMin + 0.0001, 1e9, 0.1]}
              change={(n) => set(power ? { powerMax: n } : { lineMax: n })}
            />
            {!power && toggle('lineOrigin', t('시작값 표시'))}
            {!power && toggle('lineTicks', t('눈금과 숫자'))}
            {(power || style.lineTicks) && (
              <>
                <Numeric
                  name={t('눈금 구간 수')}
                  value={style.lineDivisions}
                  bounds={[1, 100, 1]}
                  change={(lineDivisions) => set({ lineDivisions })}
                />
                {!power && (
                  <Numeric
                    name={t('한 구간의 칸 수')}
                    value={style.minorDivisions}
                    bounds={[1, 10, 1]}
                    change={(minorDivisions) => set({ minorDivisions })}
                  />
                )}
              </>
            )}
            {toggle('lineTitle', t('축 제목'))}
          </Section>
        )}
        {axis && (
          <Section name={t('그래프 범위')}>
            {columns ? (
              <>
                <Numeric
                  name={t('범주 수')}
                  value={style.categoryCount}
                  bounds={[1, 100, 1]}
                  change={(categoryCount) => set({ categoryCount })}
                />
                <Numeric
                  name={t('계열 수')}
                  value={style.seriesCount}
                  bounds={[1, 24, 1]}
                  change={(seriesCount) => set({ seriesCount })}
                />
                <Numeric
                  name={t('축 최댓값')}
                  value={style.columnMaximum}
                  bounds={[1e-5, 1e9, 0.1]}
                  change={(columnMaximum) => set({ columnMaximum })}
                />
                {style.seriesCount > 1 && toggle('columnsStack', t('값 누적'))}
                {toggle('columnsHorizontal', t('가로 막대'))}
                {toggle('numbers', t('막대에 값 표시'))}
              </>
            ) : (
              <>
                <Numeric
                  name={t('가로축 최대')}
                  value={style.maxX}
                  bounds={[0.00001, 1e9, 0.1]}
                  change={(maxX) => set({ maxX })}
                />
                <Numeric
                  name={t('세로축 최대')}
                  value={style.maxY}
                  bounds={[0.00001, 1e9, 0.1]}
                  change={(maxY) => set({ maxY })}
                />
              </>
            )}
            {toggle('ticks', t('눈금과 숫자'))}
            {toggle('grid', t('격자선'))}
            {!columns && toggle('axisTitles', t('축 제목'))}
            {!columns && toggle('showZero', t('원점 표기'))}
            {(style.ticks || style.grid) && (
              <Numeric
                name={t('눈금 구간 수')}
                value={style.divisions}
                bounds={[1, 24, 1]}
                change={(divisions) => set({ divisions })}
              />
            )}
            {tool === 'plotPlane' && <p>{t('원점 양쪽으로 같은 범위를 표시합니다.')}</p>}
          </Section>
        )}
        <Section name={t('새 요소')}>
          {(tool === 'spring' || tool === 'waveLine') && (
            <>
              {tool === 'spring' ? (
                <Numeric
                  name={t('감은 횟수')}
                  value={style.coils}
                  bounds={[1, 128, 1]}
                  change={(coils) => set({ coils })}
                />
              ) : (
                <Numeric
                  name={t('파동 수')}
                  value={style.cycles}
                  bounds={[1, 128, 1]}
                  change={(cycles) => set({ cycles })}
                />
              )}
              <Numeric
                name={tool === 'spring' ? t('용수철 반지름') : t('진폭')}
                value={style.amplitude}
                bounds={[0.05, 500, 0.1]}
                change={(amplitude) => set({ amplitude })}
              />
              <Numeric
                name={t('양 끝 직선 길이')}
                value={tool === 'spring' ? style.springLead : style.waveLead}
                bounds={[0, 500, 0.1]}
                change={(v) => set(tool === 'spring' ? { springLead: v } : { waveLead: v })}
              />
            </>
          )}
          {tool === 'strataBox' && (
            <Numeric
              name={t('처음 나눌 층 수')}
              value={style.strataCount}
              bounds={[1, 32, 1]}
              change={(strataCount) => set({ strataCount })}
            />
          )}
          {tool === 'swing' && (
            <Numeric
              name={t('추 반지름')}
              value={style.swingRadius}
              bounds={[0.1, 100, 0.1]}
              change={(swingRadius) => set({ swingRadius })}
            />
          )}
          {tool === 'roundArc' && (
            <Numeric
              name={t('중심각 (°)')}
              value={style.circleSweep}
              bounds={[1, 359, 1]}
              change={(circleSweep) => set({ circleSweep })}
            />
          )}
          {tool === 'polygon' && (
            <Numeric name={t('꼭짓점 수')} value={style.sides} bounds={[3, 32, 1]} change={(sides) => set({ sides })} />
          )}
          {(tool === 'tableGrid' ||
            tool === 'motionArc' ||
            tool === 'roundArc' ||
            tool === 'strataBox' ||
            tool === 'swing' ||
            tool === 'slope' ||
            axis ||
            ruler ||
            writingTool(tool) ||
            tool === 'angle' ||
            tool === 'dimension') && (
            <Numeric
              name={t('글자 크기')}
              value={style.fontSize}
              bounds={[1, 140, 0.1]}
              change={(fontSize) => set({ fontSize })}
            />
          )}
          {tool === 'verticalText' && toggle('verticalParens', t('괄호로 감싸기'))}
          {tool !== 'text' && tool !== 'verticalText' && tool !== 'formula' && (
            <>
              <Numeric
                name={t('선 굵기')}
                value={tool === 'lengthArc' ? style.arcWidth : style.strokeWidth}
                bounds={[0.05, 32, 0.05]}
                change={(v) => set(tool === 'lengthArc' ? { arcWidth: v } : { strokeWidth: v })}
              />
              {painted(tool) && (
                <>
                  <PaintField name={t('선 색상')} value={style.stroke} change={(stroke) => set({ stroke })} />
                  {tool !== 'dashedLine' && tool !== 'lengthArc' && toggle('dashed', t('점선'))}
                </>
              )}
            </>
          )}
          {(tool === 'text' || tool === 'verticalText' || tool === 'fraction') && (
            <PaintField name={t('글자 색상')} value={style.stroke} change={(stroke) => set({ stroke })} />
          )}
          {flowTool(tool) && toggle('dashed', t('점선'))}
          {fills && toggle('filled', t('채우기'))}
          {free && toggle('fillPaths', t('닫힌 경로 채우기'))}
          {((fills && style.filled) || (free && style.fillPaths)) && (
            <PaintField name={t('채움 색')} value={style.fill} change={(fill) => set({ fill })} />
          )}
          {!axis &&
            !ruler &&
            tool !== 'tableGrid' &&
            tool !== 'motionArc' &&
            tool !== 'strataBox' &&
            tool !== 'swing' &&
            tool !== 'roundArc' &&
            tool !== 'slope' &&
            !writingTool(tool) &&
            toggle('repeat', t('이 도구로 계속 그리기'))}
          <button className="style-reset" onClick={() => change(defaults)}>
            <RotateCcw />
            {t('기본값으로 재설정')}
          </button>
        </Section>
      </div>
    </PropertyPanel>
  )
}
