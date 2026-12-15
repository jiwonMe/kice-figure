import { createContext, useContext, useLayoutEffect, useMemo, useState, type ReactNode } from 'react'

type Dock = {
  host: HTMLDivElement | null
  mount: (el: HTMLDivElement | null) => void
  ready: boolean
  online: (on: boolean) => void
}
const TableDock = createContext<Dock | null>(null)

// One outlet per document tab. The canvas owns the selection, shortcuts and
// undo actions, even when the properties rail is closed or showing another tab.
export function TableScope({ children }: { children: ReactNode }) {
  const [host, mount] = useState<HTMLDivElement | null>(null)
  const [ready, online] = useState(false)
  const value = useMemo(() => ({ host, mount, ready, online }), [host, ready])
  return <TableDock.Provider value={value}>{children}</TableDock.Provider>
}
export function TableOutlet({ children }: { children: ReactNode }) {
  const dock = useContext(TableDock)
  return (
    <>
      <div ref={dock?.mount} className="table-outlet" />
      {!dock?.ready && children}
    </>
  )
}
export function useTableOutlet() {
  const dock = useContext(TableDock)
  const online = dock?.online
  useLayoutEffect(() => {
    online?.(true)
    return () => online?.(false)
  }, [online])
  return dock?.host
}
