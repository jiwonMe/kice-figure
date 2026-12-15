import type { FigureMark } from '../../src/types'
import type { Imprint, PrintOriginal } from '../../src/print/imprints/imprint'

const modules = import.meta.glob<PrintOriginal>('../../src/print/imprints/sheets/*.json', { import: 'default' })
const available = new Map<string, PrintOriginal>()
const pending = new Map<string, Promise<void>>()

export function printOriginal(id: string) {
  return available.get(id)
}
async function load(ref: Imprint) {
  const id = ref.source
  if (ref.disabled || available.has(id)) return
  const loader = modules[`../../src/print/imprints/sheets/${id}.json`]
  if (!loader) return
  let task = pending.get(id)
  if (!task) {
    task = loader()
      .then((data) => {
        available.set(id, data)
      })
      .finally(() => pending.delete(id))
    pending.set(id, task)
  }
  await task
}
export async function prepareImprints(marks: FigureMark[]) {
  const jobs: Promise<void>[] = []
  function visit(list: FigureMark[]) {
    for (const m of list) {
      if (m.type === 'group') visit(m.marks ?? [])
      if ('imprint' in m && m.imprint) jobs.push(load(m.imprint))
    }
  }
  visit(marks)
  await Promise.all(jobs)
}
