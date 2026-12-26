import { t as tr } from '../../src/i18n/index'
import type { MathDiagramMark as Sheet } from '../../src/math/types'
import { readSource, checkWidth, maxSourceLength, setDirective } from '../../src/math/source'
import { readSharedSource } from '../../src/math/shared-source'
import { download } from '../model'
import { loadMath, peekMath, previewMath, type Output } from './math-runtime'

export function readMathFile(file: File) {
  if (file.size > maxSourceLength * 4) throw Error(tr('수학 원본은 60,000자까지 열 수 있습니다.'))
  return file.text().then((t) => t.replace(/^\uFEFF/, '').trimEnd())
}
export async function mathDocument(raw: string, shared = false) {
  const mm = checkWidth(readSource(raw).mm)
  const width = Math.round((mm * 300) / 25.4)
  const m: Sheet = { type: 'mathDiagram', x: 0, y: 0, width, dsl: raw }
  // Opening a link does not grant permission to send an unfamiliar formula
  // to Upmath. Keep the installed outlines, or use local MathJax if needed.
  if (shared && (await previewMath(m, raw)).scene.fallback)
    m.dsl = setDirective(raw, 'mathRenderer', '"mathjax"')
  const { scene, dsl } = await loadMath(m)
  m.dsl = dsl
  return { figureVersion: 1, page: { width, height: Math.round(scene.height) }, background: 'white', marks: [m] }
}
export async function sharedMathExample(hash: string) {
  const source = await readSharedSource(hash)
  const code = /^#\s*@code:\s*([A-Z]{2,4}-\d{2})\s*$/m.exec(source)?.[1]
  return { title: code ? 'KICEDraw · ' + code : 'KICEDraw', figure: await mathDocument(source, true) }
}
export async function mathExample(code: string) {
  const { mathEntry } = await import('../../src/math/library')
  const item = mathEntry(code)
  if (!item) throw Error(tr('작도 예제를 찾을 수 없습니다.'))
  return { title: item.code + ' · ' + item.title, figure: await mathDocument(item.dsl) }
}
export function exportSource(m: Sheet) {
  download(
    (m.name || tr('수학 작도')) + '.kicedraw',
    (peekMath(m)?.dsl ?? m.dsl).trimEnd() + '\n',
    'text/plain;charset=utf-8',
  )
}
export function exportSvg(m: Sheet, result: Output) {
  download((m.name || tr('수학 작도')) + '.svg', result.svg, 'image/svg+xml')
}
export async function exportPng(m: Sheet, result: Output) {
  const url = URL.createObjectURL(new Blob([result.svg], { type: 'image/svg+xml' }))
  try {
    const img = new Image()
    img.src = url
    await img.decode()
    const canvas = document.createElement('canvas')
    const w = Math.round((result.scene.widthMm * 300) / 25.4),
      h = Math.round((result.scene.heightMm * 300) / 25.4)
    if (w * h > 32e6 || Math.max(w, h) > 16384)
      throw Error(tr('PNG로 내보내기에는 너무 큽니다. 인쇄 폭을 줄이거나 SVG를 사용하세요.'))
    canvas.width = w
    canvas.height = h
    const ctx = canvas.getContext('2d')!
    ctx.fillStyle = '#fff'
    ctx.fillRect(0, 0, w, h)
    ctx.drawImage(img, 0, 0, w, h)
    const blob = await new Promise<Blob>((resolve, reject) =>
      canvas.toBlob((b) => (b ? resolve(b) : reject(new Error(tr('PNG 변환 실패')))), 'image/png'),
    )
    const a = document.createElement('a')
    a.download = (m.name || tr('수학 작도')) + '.png'
    a.href = URL.createObjectURL(blob)
    a.click()
    setTimeout(() => URL.revokeObjectURL(a.href), 2000)
  } finally {
    URL.revokeObjectURL(url)
  }
}
