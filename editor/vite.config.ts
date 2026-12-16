import { tutorialFigures, tutorials } from './tutorial/build.ts'
import { illustrationPreviews } from './illustration/sample-previews.ts'
import { buildImageIndex } from './build-visual-index.ts'
import { buildCompanion, creationModule } from '../scripts/chatgpt/bundle.ts'
import { mapTerms } from '../src/assistant/geography.ts'
import { figureTerms } from '../src/assistant/references.ts'
import { assetPreviews } from './assets/asset-previews.ts'
import { figureFormats } from './science-catalog.ts'
import { defineConfig, type Plugin } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { referenceInventory } from '../scripts/references/inventory.ts'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'

const root = import.meta.dirname
const repo = resolve(root, '..')

// The checkout may use NFC or NFD filenames. Keep static URLs independent
// of local filenames, and only expose files named in the reference index.
function library(web: boolean): Plugin {
  const { rows, fixtures: examples, ids, original } = referenceInventory(repo)
  const files = new Map<string, string>()
  const names = new Set(ids)
  const formats = new Map<string, string[]>()
  const terms = new Map<string, string>()
  for (const id of names) {
    const doc = JSON.parse(readFileSync(resolve(examples, id + '.figure.json'), 'utf8'))
    const types = figureFormats(doc.marks ?? [])
    terms.set(id, [figureTerms(doc.marks ?? []), mapTerms(doc.marks ?? [])].filter(Boolean).join(' '))
    if (types.length) formats.set(id, types)
  }
  const catalog = rows.map((entry) => {
    const { id, file: _file, ...row } = entry
    files.set(id + '.png', resolve(repo, original(entry)))
    if (names.has(id)) files.set(id + '.json', resolve(examples, id + '.figure.json'))
    return {
      ...row,
      id,
      editable: names.has(id),
      terms: terms.get(id),
      format: formats.get(id)?.[0],
      formats: formats.get(id),
    }
  })
  if ([...names].some((id) => !files.has(id + '.json'))) throw Error('Unindexed figure in examples/reference')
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
export default defineConfig(({ mode }) => ({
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
    react(),
    tailwindcss(),
    library(mode !== 'desktop'),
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
