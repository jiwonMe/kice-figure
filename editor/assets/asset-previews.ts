import type { Plugin } from 'vite'
import { Resvg } from '@resvg/resvg-js'
import { renderSVG } from '../../src/index'
import { compileFigureInput } from '../../src/compile'
import { createObject, type ObjectKind } from '../objects'
import { hasPreview, previewPath, sections } from './asset-groups'

// Calculate a reusable crop at build time. A library of unrelated Vega views
// should never be instantiated in the editor just to display the palette.
async function thumbnail(kind: ObjectKind) {
  const page = { width: 660, height: 353 }
  const mark = createObject(kind, page, 0)
  const svg = (await renderSVG(compileFigureInput({ figureVersion: 1, page, marks: [mark] }))).replace(
    /<rect width="660" height="353" fill="[^"]+"\s*\/>/,
    '',
  )
  // Resvg in CI may have no installed fonts. Include conservative text
  // bounds for the crop and leave the real text intact in the thumbnail.
  const measured = svg.replace(/<text\b([^>]*)>([\s\S]*?)<\/text>/g, (_, attrs: string, body: string) => {
    const transform = /transform="[^"]+"/.exec(attrs)?.[0] ?? ''
    const size = Number(/font-size="([\d.]+)/.exec(attrs)?.[1] ?? 16)
    const label = body.replace(/<[^>]+>/g, '').replace(/&[^;]+;/g, 'x')
    const width = Array.from(label).reduce((sum, c) => sum + size * (/[ -~]/.test(c) ? 0.76 : 1), 0)
    const x = attrs.includes('anchor="end"') ? -width : attrs.includes('anchor="middle"') ? -width / 2 : 0
    return (
      '<rect ' +
      transform +
      ' x="' +
      x +
      '" y="' +
      -size +
      '" width="' +
      width +
      '" height="' +
      size * 1.35 +
      '" fill="#222"/>'
    )
  })
  const { pixels, width, height } = new Resvg(measured, {
    font: { loadSystemFonts: false },
    background: 'white',
  }).render()
  let x1 = width,
    y1 = height,
    x2 = 0,
    y2 = 0
  for (let i = 0; i < pixels.length; i += 4) {
    if (pixels[i] > 237 && pixels[i + 1] > 237 && pixels[i + 2] > 237) continue
    const x = (i / 4) % width,
      y = Math.floor(i / 4 / width)
    x1 = Math.min(x1, x)
    y1 = Math.min(y1, y)
    x2 = Math.max(x2, x)
    y2 = Math.max(y2, y)
  }
  if (x2 < x1) return svg
  const pad = Math.max(6, Math.min(23, Math.round(Math.max(x2 - x1, y2 - y1) * 0.08)))
  const w = x2 - x1 + 2 * pad,
    h = y2 - y1 + 2 * pad
  // A line at the real print weight can be thinner than 0.2 px in a
  // tall graph thumbnail. Keep the prepared sheet and its output intact.
  const unit = Math.max(w / 120, h / 84)
  const ink =
    mark.type === 'mathDiagram'
      ? svg.replace(/stroke-width="([\d.]+)"/g, (raw, value) =>
          +value > 0
            ? 'stroke-width="' + Math.max(+value, 0.62 * unit + 0.35 * Number(value)).toFixed(3) + '"'
            : raw,
        )
      : svg
  return ink.replace(
    'width="660" height="353" viewBox="0 0 660 353"',
    'width="' + w + '" height="' + h + '" viewBox="' + [x1 - pad, y1 - pad, w, h].join(' ') + '"',
  )
}
export function assetPreviews(): Plugin {
  const names = new Map<string, ObjectKind>()
  for (const [, kinds] of sections)
    for (const kind of kinds) if (hasPreview(kind)) names.set(previewPath(kind), kind)
  return {
    name: 'figure-asset-previews',
    configureServer(server) {
      const cache = new Map<string, Promise<string>>()
      server.middlewares.use((req, res, next) => {
        const key = req.url?.split('?')[0] ?? ''
        const kind = names.get(key)
        if (!kind) return next()
        const result = cache.get(kind) ?? thumbnail(kind)
        cache.set(kind, result)
        void result
          .then((svg) => {
            res.setHeader('Content-Type', 'image/svg+xml')
            res.end(svg)
          })
          .catch(next)
      })
    },
    async generateBundle() {
      for (const [url, kind] of names) {
        try {
          this.emitFile({ type: 'asset', fileName: url.slice(1), source: await thumbnail(kind) })
        } catch (e) {
          throw Error('Failed to render ' + kind + ' preview', { cause: e })
        }
      }
    },
  }
}
