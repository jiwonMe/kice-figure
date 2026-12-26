import { tutorialFigures, tutorials } from './tutorial/build.ts'
import { illustrationPreviews } from './illustration/sample-previews.ts'
import { buildImageIndex } from './build-visual-index.ts'
import { buildCompanion, creationModule } from '../scripts/chatgpt/bundle.ts'
import { mapTerms } from '../src/assistant/geography.ts'
import { figureParameters } from '../src/workspace/figure-parameters.ts'
import { figureTerms } from '../src/assistant/references.ts'
import { assetPreviews } from './assets/asset-previews.ts'
import { figureFormats } from './science-catalog.ts'
import { defineConfig, type Plugin } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import type { Entry } from './assets/library-data'
import { referenceInventory } from '../scripts/references/inventory.ts'
import { existsSync, readFileSync } from 'node:fs'
import { resolve } from 'node:path'

const root = import.meta.dirname
const repo = resolve(root, '..')

// The checkout may use NFC or NFD filenames. Keep static URLs independent
// of local filenames, and only expose files named in the reference index.
function library(web: boolean, local: boolean): Plugin {
  const { rows, fixtures: examples, ids, original } = referenceInventory(repo)
  const files = new Map<string, string>()
  // KICE teacher originals are opt-in, local study material, never build assets.
  const teacher = resolve(repo, 'test-results/teacher')
  const teacherIndex = resolve(teacher, 'index.json')
  const previews = resolve(repo, 'scripts/teacher/previews')
  const withOriginals = local && existsSync(teacherIndex)
  const extra: Omit<Entry, 'editable'>[] = web
    ? JSON.parse(readFileSync(withOriginals ? teacherIndex : resolve(previews, 'index.json'), 'utf8'))
    : []
  const drawings = new Map(ids.map((id) => [id, resolve(examples, id + '.figure.json')]))
  for (const { id } of extra) {
    if (!/^2027-TEACH[AB]-[a-z]+-Q\d{2}-[FT]\d{2}$/.test(id)) throw Error('Invalid teacher reference ID')
    files.set(id + '.png', resolve(withOriginals ? teacher : previews, id + '.png'))
    drawings.set(id, resolve(repo, 'scripts/teacher/figures', id + '.figure.json'))
    if (withOriginals) files.set(id + '.layers.json', resolve(teacher, id + '.layers.json'))
  }
  const parameterCounts = new Map<string, number>()
  const formats = new Map<string, string[]>()
  const terms = new Map<string, string>()
  for (const [id, path] of drawings) {
    files.set(id + '.json', path)
    const doc = JSON.parse(readFileSync(path, 'utf8'))
    const types = figureFormats(doc.marks ?? [])
    const parameters = id.includes('-TEACH') ? figureParameters(doc) : []
    if (parameters.length) parameterCounts.set(id, parameters.length)
    terms.set(id, [figureTerms(doc.marks ?? []), mapTerms(doc.marks ?? []), ...parameters.map(p => p.label)].filter(Boolean).join(' '))
    if (types.length) formats.set(id, types)
  }
  const sources = rows.map((entry) => {
    files.set(entry.id + '.png', resolve(repo, original(entry)))
    const { file: _file, ...row } = entry
    return row
  })
  const catalog = [...sources, ...extra].map((row) => {
    const { id } = row
    return {
      ...row,
      id,
      editable: files.has(id + '.json'),
      terms: terms.get(id),
      parameterCount: parameterCounts.get(id),
      format: formats.get(id)?.[0],
      formats: formats.get(id),
    }
  })
  if (ids.some((id) => !files.has(id + '.png'))) throw Error('Unindexed figure in examples/reference')
  for (const name of ['coast', 'cart', 'finno-korean']) {
    files.set(name + '.figure.json', resolve(repo, 'examples/illustrations', name + '.figure.json'))
  }
  const thumbs = illustrationPreviews(repo)
  const manifest = JSON.stringify(web ? [...catalog, ...tutorialFigures(files)] : catalog)
  let signatures: string | undefined
  const visual = () => (signatures ??= buildImageIndex(files, repo))
  return {
    name: 'figure-library',
    configureServer(server) {
      server.middlewares.use('/library/', (req, res, next) => {
        const name = req.url!.slice(1).split('?')[0]
        if (thumbs.has(name)) {
          res.setHeader('Content-Type', 'image/png')
          res.end(thumbs.get(name))
          return
        }
        const path = files.get(name)
        if (!path && name !== 'index.json' && name !== 'images.json') return next()
        res.setHeader('Content-Type', name.endsWith('.png') ? 'image/png' : 'application/json')
        res.end(path ? readFileSync(path) : name === 'images.json' ? visual() : manifest)
      })
    },
    generateBundle() {
      this.emitFile({ type: 'asset', fileName: 'kicedraw/NOTICE.txt', source: readFileSync(resolve(repo, 'vendor/kicedraw/NOTICE.txt')) })
      this.emitFile({ type: 'asset', fileName: 'library/index.json', source: manifest })
      this.emitFile({ type: 'asset', fileName: 'library/images.json', source: visual() })
      for (const [name, source] of thumbs)
        this.emitFile({ type: 'asset', fileName: 'library/' + name, source })
      for (const [name, path] of files)
        this.emitFile({ type: 'asset', fileName: 'library/' + name, source: readFileSync(path) })
    },
  }
}
// Vercel serves the language-specific legal pages without the extension (vercel.json).
function legalPages(): Plugin {
  const clean = (req: { url?: string }, _res: unknown, next: () => void) => {
    req.url = req.url?.replace(/^\/(ko|en)\/(terms|privacy)(?=$|\?)/, '/$1/$2.html')
    next()
  }
  return {
    name: 'legal-pages',
    configureServer: server => void server.middlewares.use(clean),
    configurePreviewServer: server => void server.middlewares.use(clean),
  }
}

export default defineConfig(({ mode, command, isPreview }) => ({
  root,
  css: {
    postcss: {
      plugins: [{
        postcssPlugin: 'editor-dialkit-controls',
        Rule(rule) {
          // We use individual controls, never DialKit's animation folders.
          // Their :has() + wildcard rules invalidate every layer on DOM edits.
          if (rule.selector.includes(':has(') && /\.dialkit-(?:spring|easing)-viz\b/.test(rule.selector)) {
            rule.remove()
          }
        },
      }],
    },
  },
  plugins: [
    legalPages(),
    react(),
    tailwindcss(),
    library(mode !== 'desktop', command === 'serve' && !isPreview),
    mode !== 'desktop' && tutorials(),
    assetPreviews(),
    {
      name: 'local-chatgpt-companion',
      configureServer(server) {
        server.middlewares.use('/kice-figure-chatgpt.mjs', async (_, res, next) => {
          try {
            const code = await buildCompanion(repo)
            res.setHeader('Content-Type', 'text/javascript; charset=UTF-8')
            res.end(code)
          } catch (e) {
            next(e)
          }
        })
      },
      async generateBundle() {
        if (mode === 'desktop') {
          this.emitFile({ type: 'asset', fileName: 'chatgpt-forms.mjs', source: creationModule() })
          return
        }
        this.emitFile({ type: 'asset', fileName: 'kice-figure-chatgpt.mjs', source: await buildCompanion(repo) })
      },
    },
  ],
  resolve: {
    // The Node renderer ships with the atlas. In the editor, only a document
    // that actually draws rivers needs the detailed geometry chunk.
    alias: {
      '@': root,
      './imprint-store.js': resolve(root, 'print/imprint-store.ts'),
      './portrait-library.js': resolve(root, 'diagrams/presenter/portrait-library.ts'),
      './math-runtime.js': resolve(root, 'math/math-runtime.ts'),
      './division-store.js': resolve(root, 'maps/division-store.ts'),
      './korea-river-store.js': resolve(root, 'maps/river-store.ts'),
    },
  },
  worker: { format: 'es' },
  server: { fs: { allow: [repo] } },
  build: {
    outDir: resolve(repo, 'dist/editor'),
    emptyOutDir: true,
    rolldownOptions: mode === 'desktop' ? {} : {
      input: { index: resolve(root, 'index.html'), tutorial: resolve(root, 'tutorial.html') },
    },
  },
}))
