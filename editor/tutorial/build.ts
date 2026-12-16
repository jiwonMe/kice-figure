import type { Plugin, ViteDevServer } from 'vite'
import { readFileSync, readdirSync } from 'node:fs'
import { resolve, extname } from 'node:path'
import { figureFormats } from '../science-catalog.ts'
import catalog from '../../tutorials/science28/catalog.json' with { type: 'json' }

const folder = resolve(import.meta.dirname, '../../tutorials/science28')

// Use the same original + Figure JSON pair as other examples. Existing
// library links handle both editing and starting over with the original.
export function tutorialFigures(files: Map<string, string>) {
  return catalog.boards.map(board => {
    const path = resolve(folder, 'boards', board.id + '.figure.json')
    if (files.has(board.ref + '.json') || files.has(board.ref + '.png')) throw Error('Duplicate figure ' + board.ref)
    files.set(board.ref + '.json', path)
    files.set(board.ref + '.png', resolve(folder, 'reference', board.id + '.png'))
    const formats = figureFormats(JSON.parse(readFileSync(path, 'utf8')).marks)
    return {
      id: board.ref, label: '2028 통합과학 · ' + board.label,
      subject: '통합과학', scope: '과탐', year: 2028, exam: 'SAMPLE', number: board.no,
      mode: '통합과학', sub: catalog.films[board.part - 1].title, placement: '대표',
      evidence: board.title, terms: '통과 통합과학 튜토리얼 ' + board.label,
      editable: true, format: formats[0], formats,
    }
  })
}

const mime: Record<string, string> = {
  '.json': 'application/json', '.png': 'image/png', '.svg': 'image/svg+xml', '.webp': 'image/webp', '.vtt': 'text/vtt',
}
const pages = new Set(['/tutorial', '/tutorial/', '/tutorial/practice', '/tutorial/practice/'])

export function tutorials(): Plugin {
  const base = resolve(folder, 'assets')
  const assets = new Map<string, string>()
  for (const name of readdirSync(base, { recursive: true, encoding: 'utf8' })) {
    if (mime[extname(name)]) assets.set('/tutorial-assets/' + name.replaceAll('\\', '/'), resolve(base, name))
  }
  function routing(server: Pick<ViteDevServer, 'middlewares'>) {
    server.middlewares.use((req, res, next) => {
      const [pathname] = (req.url ?? '').split('?')
      if (pages.has(pathname)) req.url = '/tutorial.html' + (req.url ?? '').slice(pathname.length)
      const file = assets.get(pathname)
      if (!file) return next()
      res.setHeader('Content-Type', mime[extname(file)])
      res.end(readFileSync(file))
    })
  }
  return {
    name: 'tutorial-pages',
    configureServer: routing,
    configurePreviewServer: routing,
    generateBundle() {
      for (const [path, file] of assets)
        this.emitFile({ type: 'asset', fileName: path.slice(1), source: readFileSync(file) })
    },
  }
}
