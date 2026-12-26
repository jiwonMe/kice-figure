import { t as tr } from '../../src/i18n/index'
import { hangulInitials } from '../../src/workspace/quick-search'

/** Use the actual inspector controls. Search never invokes an action, reads
 * free-text input values or keeps a second set of document callbacks. */
export type PropertyEntry = {
  element: HTMLElement
  title: string
  section: boolean
  path: string[]
  kind?: string
  preview?: string
  swatch?: string
}

const groups = '[data-property-section],details'
const titleOf = (node: HTMLElement) =>
  node.dataset.propertySection ?? node.querySelector(':scope > summary')?.textContent?.trim()
const actions = [
  '.science-row:not(.chemical-slots) > button',
  '.format-group > button',
  '.fields > button[data-slot=button]',
  '.grid-map-actions > button',
  '[data-property-actions] > button',
]
function actionName(node: HTMLElement) {
  if (!node.matches('button:enabled') || node.matches('[role=combobox],[aria-haspopup=listbox]')) return
  if (node.closest('[data-property-name],[data-inspector-field]')) return
  const caption = node.getAttribute('aria-label') ?? node.textContent?.trim()
  // Ignore numbered cells and symbolic item pickers. Their editor already
  // offers selection. Repeating them would bury named controls.
  return caption && caption.length <= 52 && /[가-힣a-z]/i.test(caption) ? caption : undefined
}

export function propertyIndex(root: HTMLElement) {
  const items: PropertyEntry[] = []
  for (const node of root.querySelectorAll<HTMLElement>([groups, '[data-property-name]', ...actions].join(','))) {
    const section = node.matches(groups)
    const title = section ? titleOf(node) : (node.dataset.propertyName ?? actionName(node))
    if (!title || node.matches(':disabled') || node.closest('[hidden],[aria-hidden=true]')) continue
    const path: string[] = []
    let parent = node.parentElement?.closest<HTMLElement>(groups)
    while (parent && root.contains(parent)) {
      const label = titleOf(parent)
      if (label) path.unshift(label)
      parent = parent.parentElement?.closest<HTMLElement>(groups)
    }
    const kind = node.dataset.propertyKind ?? node.dataset.dial ?? (node.matches('button') ? 'action' : undefined)
    const preview =
      node.dataset.propertyValue ?? (node.getAttribute('aria-pressed') === 'true' ? tr('선택됨') : undefined)
    const swatch =
      kind === 'paint' && preview && /^#(?:[0-9a-f]{3,4}|[0-9a-f]{6}|[0-9a-f]{8})$/i.test(preview)
        ? preview
        : undefined
    items.push({ element: node, title, path, section, kind, preview, swatch })
  }
  return items
}
const normalize = (s: string) =>
  s
    .normalize('NFKC')
    .toLowerCase()
    .replace(/[\s·ㆍ/_-]+/g, '')
const synonyms: [RegExp, string][] = [
  [/채우기|채움|바탕색|배경|fill|background/, tr('fill 채우기 채움 배경 바탕 배경색')],
  [/선색|선굵기|선두께|외곽선|테두리|linecolor|linewidth|linethickness|stroke|outline|border/, tr('stroke 테두리 외곽선 윤곽선')],
  [/선두께|선굵기|linewidth|linethickness/, tr('선두께 선굵기 획굵기 선폭')],
  [/굵기|두께|thickness|weight|linewidth/, tr('두께 굵기')],
  [/글자|문구|글꼴|텍스트|서체|text|font/, tr('텍스트 글자 문구 폰트 글꼴 font')],
  [/글자크기|본문크기|글꼴크기|fontsize|textsize/, tr('fontsize 글씨크기 폰트크기 글자크기 글꼴크기')],
  [/회전|각도|rotat|angle/, tr('회전 각도 angle rotate')],
  [/너비|가로크기|width|horizontalsize/, tr('너비 가로 폭 width')],
  [/높이|세로크기|height|verticalsize/, tr('높이 세로 height')],
  [/색상|선색|채움색|color/, tr('색상 색깔 color')],
  [/불투명도|opacity/, tr('opacity alpha 알파 투명도')],
  [/모서리|둥글기|corner|round/, tr('둥글게 라운드 모서리 곡률')],
  [/정렬|맞춤|align|autofit/, tr('align 정렬 맞춤')],
  [/무늬|격자|나뭇결|pattern|grid|grain/, tr('pattern 패턴 무늬')],
  [/화살표|화살촉|arrow/, tr('arrow 화살표 화살촉')],
  [/라벨|레이블|label/, tr('label 라벨 레이블 이름 표기')],
  [/수식조판|typeset|formularender/, tr('upmath mathjax 수식렌더러 조판')],
  [/좌표축|axis|axes/, tr('axes 축 x축 y축 좌표평면')],
  [/인쇄폭|printwidth/, tr('인쇄 너비 폭 출력크기 mm print width')],
  [/정의역|domain/, tr('함수 구간 범위 domain')],
  [/실선|점선|선종류|dash|solidline|linestyle|linetype/, tr('선모양 선스타일 파선 보조선 dash')],
  [/구형명암|선형$|sphericalshading|linear$/, tr('그라데이션 그라디언트 gradient')],
]
/** The side inspector and canvas popover should agree about the names and
 * aliases of a property, including when the user types Hangul initials. */
export function propertyMatcher(input: string) {
  const query = normalize(input)
  const parts = input.trim().split(/\s+/).map(normalize)
  const initials = /[ᄀ-ᄒ]/u.test(query)
  return (name: string, group: string) => {
    if (!query) return 0
    const title = normalize(name)
    if (title === query) return 0
    if (title.startsWith(query)) return 1
    if (title.includes(query)) return 2
    const path = normalize(group)
    if (initials && hangulInitials(title).includes(query)) return 3
    if ((path + title).includes(query)) return 4
    const alias = synonyms
      .filter(([pattern]) => pattern.test(title))
      .map(([, terms]) => terms)
      .join(' ')
    if (parts.every((t) => title.includes(t) || alias.includes(t) || path.includes(t))) return 5
    if (initials && hangulInitials(path + title).includes(query)) return 6
    return -1
  }
}

export function findProperties(entries: PropertyEntry[], input: string) {
  if (!normalize(input)) return entries.filter((x) => x.section && !x.path.length)
  const rank = propertyMatcher(input)
  return entries
    .map((entry) => ({ entry, rank: rank(entry.title, entry.path.join(' ')) }))
    .filter((hit) => hit.rank >= 0)
    .sort((a, b) => a.rank - b.rank)
    .map(({ entry }) => entry)
}
