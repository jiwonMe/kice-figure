import { inkBounds, prepareInk, type Tone } from '../../src/illustration/pixels'
import { fitPlate, type Size } from '../../src/illustration/bitmap-edit'
import { onPage, onImage } from '../../src/illustration/bitmap-geometry'
import type { BitmapPlateMark as Plate, DiagramPoint as Point } from '../../src/types'
import { assertFigureSchema } from '../../src/validate'

export type Bitmap = Size & { url: string }
export const supported = 'image/png,image/jpeg,image/webp'
export async function imageCanvas(input: string | Blob, limit = 4096) {
  const url = typeof input === 'string' ? input : URL.createObjectURL(input)
  try {
    if (typeof input === 'string' && !/^data:image\/(png|jpeg|webp);base64,/.test(url))
      throw Error('내장된 그림만 열 수 있습니다.')
    if (typeof input !== 'string' && (input.size > 20 * 1024 * 1024 || !supported.split(',').includes(input.type)))
      throw Error('20MB 이하의 PNG, JPEG, WebP를 넣어 주세요.')
    const image = new Image()
    image.src = url
    await image.decode().catch(() => {
      throw Error('그림 파일을 읽을 수 없습니다.')
    })
    const w = image.naturalWidth,
      h = image.naturalHeight
    if (w * h > 50000000 || w < 1 || h < 1) throw Error('이미지 해상도를 낮춰 주세요.')
    const k = Math.min(1, limit / Math.max(w, h), Math.sqrt(12_000_000 / (w * h)))
    const canvas = document.createElement('canvas')
    canvas.width = Math.max(1, Math.round(w * k))
    canvas.height = Math.max(1, Math.round(h * k))
    const ctx = canvas.getContext('2d', { willReadFrequently: true })
    if (!ctx) throw Error('그림을 준비할 수 없습니다.')
    ctx.imageSmoothingQuality = 'high'
    ctx.drawImage(image, 0, 0, canvas.width, canvas.height)
    return { canvas, ctx }
  } finally {
    if (typeof input !== 'string') URL.revokeObjectURL(url)
  }
}
export function exportPixels(canvas: HTMLCanvasElement, alpha = true): Bitmap {
  let url = canvas.toDataURL('image/png')
  if (url.length > 4_800_000 && !alpha) url = canvas.toDataURL('image/jpeg', 0.96)
  if (!url.startsWith('data:image/') || url.length > 16_000_000)
    throw Error('이미지가 너무 큽니다. 해상도를 낮춰 주세요.')
  return { url, width: canvas.width, height: canvas.height }
}
export async function prepareImage(input: string | Blob, exam = false, limit?: number): Promise<Bitmap> {
  const { canvas, ctx } = await imageCanvas(input, limit)
  // Re-encode file pixels locally. Never pass camera metadata or a filename on to a provider.
  const pixels = ctx.getImageData(0, 0, canvas.width, canvas.height)
  if (exam) {
    prepareInk(pixels, 'gray')
    ctx.putImageData(pixels, 0, 0)
  }
  const alpha = pixels.data.some((v, i) => i % 4 === 3 && v !== 255)
  return exportPixels(canvas, alpha)
}
export async function processArt(m: Plate, mode: Tone | 'trim'): Promise<Plate> {
  const { canvas, ctx } = await imageCanvas(m.url)
  const pixels = ctx.getImageData(0, 0, canvas.width, canvas.height)
  if (mode === 'trim') {
    const rect = inkBounds(pixels)
    if (!rect || (rect.width === canvas.width && rect.height === canvas.height))
      throw Error('더 줄일 흰 여백이 없습니다.')
    const sw = m.width / canvas.width,
      sh = m.height / canvas.height
    const crop = ctx.getImageData(rect.x, rect.y, rect.width, rect.height)
    canvas.width = rect.width
    canvas.height = rect.height
    ctx.putImageData(crop, 0, 0)
    const { url } = exportPixels(canvas)
    const next = {
      ...m,
      url,
      x: m.x + sw * rect.x,
      y: m.y + sh * rect.y,
      width: sw * rect.width,
      height: sh * rect.height,
    }
    return remapPlate(m, next)
  }
  if (!prepareInk(pixels, mode))
    throw Error(mode === 'cutout' ? '가장자리에 제거할 흰 배경이 없습니다.' : '이미 처리된 그림입니다.')
  ctx.putImageData(pixels, 0, 0)
  return { ...m, url: exportPixels(canvas).url }
}
export function remapPlate(before: Plate, after: Plate): Plate {
  const move = (p: Point) => {
    const v = onPage(before, p)
    return onImage(after, { x: v.x + before.x - after.x, y: v.y + before.y - after.y })
  }
  return {
    ...after,
    notes: before.notes.map((n) =>
      'a' in n
        ? { ...n, a: move(n.a), b: move(n.b), ...('via' in n && n.via && { via: move(n.via) }) }
        : { ...n, ...move(n) },
    ),
    ...(before.annotations && {
      annotations: before.annotations.map((q) => ({
        ...q,
        x: q.x + before.x - after.x,
        y: q.y + before.y - after.y,
        ...('x2' in q && { x2: q.x2 + before.x - after.x, y2: q.y2 + before.y - after.y }),
      })),
    }),
  }
}
export const samples = [
  { name: '해안 침식 지형', id: 'coast', item: 0 },
  { name: '역학 수레 · 생성', id: 'cart', item: 0 },
  { name: '역학 수레 · 수정', id: 'cart', item: 1 },
] as const
export async function readSample(index: number, page: Size, at?: Point) {
  const sample = samples[index]
  const res = await fetch('/library/' + sample.id + '.figure.json')
  if (!res.ok) throw Error('예시 파일을 열지 못했습니다.')
  const m = assertFigureSchema(await res.json()).marks?.[sample.item]
  if (m?.type !== 'bitmapPlate') throw Error('삽화 예시를 확인하세요.')
  const fit = fitPlate(page, m, m.url, at)
  const k = fit.width / m.width
  return {
    ...m,
    ...fit,
    name: m.name,
    notes: m.notes.map((n) => ({
      ...n,
      ...('fontSize' in n && n.fontSize ? { fontSize: n.fontSize * k } : {}),
      ...('offset' in n && n.offset ? { offset: n.offset * k } : {}),
      ...(n.size && { size: n.size * k }),
      ...(n.halo && { halo: n.halo * k }),
      ...(n.dash && { dash: n.dash.map((v) => v * k) }),
      ...(n.strokeWidth && { strokeWidth: n.strokeWidth * k }),
    })),
    fontSize: (m.fontSize ?? 18) * k,
    strokeWidth: (m.strokeWidth ?? 1.2) * k,
  }
}
