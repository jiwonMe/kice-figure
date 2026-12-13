/** Packed signed increments in the source atlas' grid units. */
export function decodeLine(code: string, divisor = 10000) {
  const path: number[][] = [];
  let x = 0,
    y = 0,
    i = 0;
  function delta() {
    let n = 0,
      shift = 0,
      v;
    do {
      v = code.charCodeAt(i++) - 63;
      n |= (v & 31) << shift;
      shift += 5;
    } while (v & 32);
    return (n >>> 1) ^ -(n & 1);
  }
  while (i < code.length) {
    x += delta();
    y += delta();
    path.push([x / divisor, y / divisor]);
  }
  return path;
}
