export type Point = {row: number; col: number};
export function columnName(index: number): string {
  return (index >= 26 ? columnName(Math.floor(index / 26) - 1) : "") + String.fromCharCode(65 + (index % 26));
}
export const address = (row: number, col: number) => columnName(col) + (row + 1);
export function readAddress(key?: string): Point | undefined {
  const parts = key
    ?.trim()
    .toUpperCase()
    .match(/^([A-Z]{1,5})([1-9]\d{0,6})$/);
  if (!parts) return;
  let col = 0;
  for (const char of parts[1]) col = col * 26 + char.charCodeAt(0) - 64;
  return {row: Number(parts[2]) - 1, col: col - 1};
}
