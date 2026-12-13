import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { Resvg } from '@resvg/resvg-js'
import type { BitmapPlateMark } from '../../src/types'

/** Load only three tiny thumbnails on entry. The full PNG/JPEG and editable
 * notes stay in the example JSON until the author chooses one. */
export function illustrationPreviews(repo: string) {
  const thumbs = new Map<string, Buffer>()
  for (const id of ['coast', 'cart']) {
    const { marks } = JSON.parse(
      readFileSync(resolve(repo, 'examples/illustrations', id + '.figure.json'), 'utf8'),
    ) as { marks: BitmapPlateMark[] }
    for (const { url } of marks) {
      if (!/^data:image\/(?:png|jpeg);base64,[A-Za-z0-9+/]+=*$/.test(url))
        throw Error('Invalid illustration preview')
      const svg =
        '<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="198" height="132"><image xlink:href="' +
        url +
        '" width="198" height="132"/></svg>'
      thumbs.set('illustration-' + thumbs.size + '.png', new Resvg(svg).render().asPng())
    }
  }
  return thumbs
}
