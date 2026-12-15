import { hangulInitials } from '../../src/workspace/quick-search'

/** Build the list from mounted inspector rows. The menu never copies edit
 * callbacks or reads figure text. It focuses the original control. */
export type PropertyEntry = {
  element: HTMLElement
  title: string
  section: boolean
  path: string[]
  kind?: string
}

const groups = '[data-property-section],details'
const titleOf = (node: HTMLElement) =>
  node.dataset.propertySection ?? node.querySelector(':scope > summary')?.textContent?.trim()
export function propertyIndex(root: HTMLElement) {
  const items: PropertyEntry[] = []
  for (const node of root.querySelectorAll<HTMLElement>(groups + ',[data-property-name]')) {
    const section = node.matches(groups)
    const title = section ? titleOf(node) : node.dataset.propertyName
    if (!title || node.closest('[hidden],[aria-hidden=true]')) continue
    const path: string[] = []
    let parent = node.parentElement?.closest<HTMLElement>(groups)
    while (parent && root.contains(parent)) {
      const label = titleOf(parent)
      if (label) path.unshift(label)
      parent = parent.parentElement?.closest<HTMLElement>(groups)
    }
    items.push({ element: node, title, path, section, kind: node.dataset.propertyKind ?? node.dataset.dial })
  }
  return items
}

const normalize = (s: string) =>
  s
    .normalize('NFKC')
    .toLowerCase()
    .replace(/[\s·ㆍ/_-]+/g, '')
const synonyms: [RegExp, string][] = [
  [/채우기|채움|바탕색|배경/, 'fill 채우기 채움 배경 바탕'],
  [/선색|선굵기|외곽선|테두리/, 'stroke 테두리 외곽선'],
  [/굵기|두께/, '두께 굵기'],
  [/글자|문구|글꼴|텍스트|서체/, '텍스트 글자 문구 폰트 글꼴 font'],
  [/회전|각도/, '회전 각도 angle'],
  [/너비|가로크기/, '너비 가로 폭 width'],
  [/높이|세로크기/, '높이 세로 height'],
  [/색상|선색|채움색/, '색상 색깔 color'],
]
export function findProperties(entries: PropertyEntry[], input: string) {
  const query = normalize(input)
  if (!query) return entries.filter((x) => x.section && !x.path.length)
  const parts = input.trim().split(/\s+/).map(normalize)
  const initials = /[ᄀ-ᄒ]/u.test(query)
  const matches: { entry: PropertyEntry; rank: number }[] = []
  for (const entry of entries) {
    const title = normalize(entry.title),
      path = normalize(entry.path.join(' '))
    const alias = synonyms
      .filter(([pattern]) => pattern.test(title))
      .map(([, terms]) => terms)
      .join(' ')
    const rank =
      title === query
        ? 0
        : title.startsWith(query)
          ? 1
          : title.includes(query)
            ? 2
            : (path + title).includes(query)
              ? 3
              : parts.every((t) => title.includes(t) || alias.includes(t) || path.includes(t))
                ? 4
                : initials && hangulInitials(title).includes(query)
                  ? 5
                  : initials && hangulInitials(path + title).includes(query)
                    ? 6
                    : -1
    if (rank >= 0) matches.push({ entry, rank })
  }
  return matches.sort((a, b) => a.rank - b.rank).map((q) => q.entry)
}
