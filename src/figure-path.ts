export type RecordNode = Record<string, any>
export type Path = (string | number)[]
export type Change = [Path, unknown]
export const at = (root: unknown, path: Path): RecordNode =>
  path.reduce<any>((value, key) => value?.[key], root)
