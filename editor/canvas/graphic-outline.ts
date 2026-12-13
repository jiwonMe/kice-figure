import { DiagramPainter } from '../../src/graphics/diagram'

// Use the print geometry for overlays. No document elements are inserted or measured.
class Outline extends DiagramPainter {
  paths: string[] = []
  override path(d: string) {
    this.paths.push(d)
  }
  override circle(x: number, y: number, r: number) {
    this.paths.push(
      'M' + [x - r, y] + 'a' + [r, r] + ' 0 0 1 ' + [2 * r, 0] + 'a' + [r, r] + ' 0 0 1 ' + [-2 * r, 0] + 'Z',
    )
  }
}
export function graphicOutline(draw: (p: DiagramPainter) => void) {
  const outline = new Outline(1)
  draw(outline)
  return outline.paths.join('')
}
