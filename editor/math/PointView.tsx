import { createContext, useContext, useState, useLayoutEffect, type ReactNode } from 'react'
import type { ControlDisplay } from '../../src/math/motion/visibility'

type BranchControl = { id: string; choices: import('../../src/math/branches/edit').Branches; open: () => void }

export type PointView = {
  branch?: BranchControl
  exposeBranch: (value?: BranchControl) => void
  mode: ControlDisplay
  show: (value: ControlDisplay) => void
  highlighted?: string
  highlight: (value?: string) => void
}
const Context = createContext<PointView | null>(null)
export function usePointView() {
  const value = useContext(Context)
  if (!value) throw Error('작도점을 표시할 도판을 선택하세요.')
  return value
}

// Keep these controls local to each open document. Hovering a search
// result must not invalidate the editor, the print or the undo stack.
export function PointViewProvider({ layer, children }: { layer?: string; children: ReactNode }) {
  const [branch, exposeBranch] = useState<BranchControl>()
  const [mode, show] = useState<ControlDisplay>('auto')
  const [highlighted, highlight] = useState<string>()
  useLayoutEffect(() => {
    show('auto')
    highlight(undefined)
  }, [layer])
  return (
    <Context.Provider value={{ mode, show, highlighted, highlight, branch, exposeBranch }}>
      {children}
    </Context.Provider>
  )
}
