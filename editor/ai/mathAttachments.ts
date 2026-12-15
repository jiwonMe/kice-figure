import { requestedAttachment } from '../../src/assistant/math-attachments'
import type { EditScope } from '../../src/assistant/patch'
import { readSource } from '../../src/math/source'
import { mathBoundaries } from '../../src/math/snapping/boundaries'
import { linkQuery, type Attachment } from '../../src/math/snapping/link'
import type { MathDiagramMark } from '../../src/math/types'
import { markPath, node } from '../model'
import { checkPointLinks, peekMath } from '../math/math-runtime'
import type { Frame } from '../workspace/useDocuments'
import type { CurrentSelection } from './selectionContext'

/** Capture actual contacts for this request, without studying every selected
 * point during normal editing or exposing solver indices to the model. */
export async function mathAttachments(
  frame: Frame,
  selection: CurrentSelection | undefined,
  task: string,
  signal: AbortSignal,
): Promise<EditScope['mathAttachments']> {
  const kind = requestedAttachment(task)
  if (!selection || selection.math.length !== 1 || selection.editable.length !== 1 || !kind) return
  signal.throwIfAborted()
  const layer = selection.editable[0],
    id = selection.math[0]
  const owner = node(frame.doc, layer)
  if (owner?.type !== 'mathDiagram' || owner.locked) return
  const mark = owner as MathDiagramMark
  const out = peekMath(mark)
  if (!out?.inspection.frame || out.dsl !== mark.dsl) return
  const source = readSource(out.dsl)
  const query = linkQuery(source, out, id, 1, () => mathBoundaries(source, out, 1))
  if (!query) return
  const found = await new Promise<Attachment[]>((resolve) => {
    let cancel: (() => void) | undefined
    const stop = () => finish([])
    const timer = setTimeout(stop, 2000)
    function finish(v: Attachment[]) {
      signal.removeEventListener('abort', stop)
      clearTimeout(timer)
      cancel?.()
      resolve(v)
    }
    signal.addEventListener('abort', stop, { once: true })
    try {
      cancel = checkPointLinks(mark, query, finish)
    } catch {
      stop()
    }
  })
  signal.throwIfAborted()
  const options = found.filter((link) => link.kind === kind)
  if (!options.length) return
  const exact = '/' + markPath(layer).join('/') + '/dsl'
  const { width, dsl } = mark
  return (next, path) => (path === exact && next.width === width && next.dsl === dsl ? { id, options } : undefined)
}
