export type RecordNode = Record<string, any>
export type Path = (string | number)[]
export type Change = [Path, unknown]
export const at = (root: unknown, path: Path): RecordNode =>
  path.reduce<any>((value, key) => value?.[key], root)

export const markPath = (id: string): Path => (id ? id.split('.').flatMap((n) => ['marks', Number(n)]) : [])
export const parent = (id: string) => id.split('.').slice(0, -1).join('.')
export const child = (id: string, i: number) => (id ? `${id}.${i}` : String(i))
export const node = (doc: unknown, id: string) => at(doc, markPath(id))
