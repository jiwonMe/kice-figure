import { t } from '../../../src/i18n/index'
import type { LinkedGroup } from '../../../src/authoring/custom/object'
import { roadPanel, type RoadDraft as Lab } from '../../../src/integrated/road'
import { updateRoad } from '../../../src/integrated/linked'
import { responseCSV, type Experiment } from '../../../src/physics/suspension/model'
import { paperHeight } from '../../../src/physics/suspension/render'
import { download } from '../../model'
import { draw, exportSVG, type Drawing } from '../../render'

export function saveCSV(m: Lab, result: Experiment) {
  download(t('노면 응답-{0}.csv', (m.view === 'time' ? t('시간') : t('주파수'))),
    responseCSV(m, result), 'text/csv;charset=utf-8')
}

export function roadPrintPanel(m: Lab, existing?: LinkedGroup) {
  const panel = roadPanel(m), scale = existing?.parameters.scale ?? 1
  const marks = existing ? updateRoad(existing, m).marks : panel.marks
  return {width: Math.ceil(panel.width * scale), height: Math.ceil(panel.height * scale), marks}
}

/** Render through the same print pipeline as the editor. Use a fixed
 * resolution even when the selected layer is very small on the board. */
export async function saveFigure(m: Lab, kind: 'png' | 'svg', existing?: LinkedGroup) {
  const name = t('노면 응답-{0}', (m.view === 'time' ? t('시간') : t('주파수')))
  if (m.layout) {
    const {marks, ...page} = roadPrintPanel(m, existing)
    const drawing = await draw({figureVersion: 1, page, typography: 'kice-print', background: 'white', marks})
    return saveDrawing(name, drawing, kind)
  }
  const inset = m.width / 30
  const page = {width: m.width + 2 * inset, height: paperHeight(m) * m.width / 600 + 2 * inset}
  const drawing = await draw({figureVersion: 1, page, background: 'white', marks: [{...m, x: inset, y: inset}]})
  return saveDrawing(name, drawing, kind)
}

export async function saveDrawing(name: string, drawing: Drawing, kind: 'png' | 'svg') {
  const svg = exportSVG(drawing, new Set())
  if (kind === 'svg') return download(name + '.svg', svg, 'image/svg+xml')
  const url = URL.createObjectURL(new Blob([svg], {type: 'image/svg+xml'}))
  try {
    const image = new Image()
    image.src = url
    await image.decode()
    const canvas = document.createElement('canvas')
    canvas.width = 2400
    canvas.height = Math.round(canvas.width * drawing.height / drawing.width)
    const context = canvas.getContext('2d')
    if (!context) throw Error(t('PNG 변환을 시작할 수 없습니다.'))
    context.fillStyle = 'white'
    context.fillRect(0, 0, canvas.width, canvas.height)
    context.drawImage(image, 0, 0, canvas.width, canvas.height)
    const blob = await new Promise<Blob | null>(resolve => canvas.toBlob(resolve))
    if (!blob) throw Error(t('PNG를 만들 수 없습니다.'))
    const a = document.createElement('a')
    a.download = name + '.png'
    a.href = URL.createObjectURL(blob)
    a.click()
    setTimeout(() => URL.revokeObjectURL(a.href), 2000)
  } finally {
    URL.revokeObjectURL(url)
  }
}
