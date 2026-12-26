import { t } from '../../src/i18n/index'
import { limit, paperLayout } from '../../src/diagrams/exam-paper-geometry'
import { moveBinding, resizePaper } from '../../src/diagrams/exam-paper-edit'
import type { ExamPaperMark as Paper } from '../../src/diagrams/exam-paper-types'
import { round, type Path } from '../model'
import type { Handle } from '../canvas/gizmo'

type Part =
  | 'body'
  | 'edge'
  | 'fold'
  | 'clip'
  | 'pull'
  | 'rings'
  | 'inset'
  | 'space'
  | 'stack'
  | 'board'
  | 'roller'
  | 'title'
  | 'rules'
  | 'header'
export type PaperGripShape = {
  kind: 'paperGrip'
  part: Part
  tip: string
  value: string
  angle?: number
  w?: number
  title?: boolean
  h?: number
}

export function examPaperHandles(m: Paper, base: Path): Handle[] {
  const q = paperLayout(m)
  const { w, h, size, edge, xy } = q
  const angle = { top: 0, right: 90, bottom: 180, left: -90 }[edge]
  const grips: Handle[] = []
  const pixels = (n: number) => round(n) + ' px'
  function add(
    part: Part,
    pos: { x: number; y: number },
    label: string,
    cursor: string,
    tip: string,
    value: string,
    drag: Handle['drag'],
    focus?: string,
    tilt = 0,
  ) {
    grips.push({
      ...pos,
      cursor,
      label,
      drag,
      focus,
      handlesAlt: ['header', 'title', 'inset', 'space'].includes(part),
      visual: {
        kind: 'paperGrip',
        part,
        tip,
        value,
        angle: tilt,
        w,
        h,
        title: !!m.title && !q.header && !q.heading,
      },
    })
  }
  add(
    'body',
    { x: w * 0.5, y: h * 0.5 },
    t('자료지 이동'),
    'move',
    t('가장자리를 끌어 자료지 이동 · Shift 한 축'),
    round(w) + ' × ' + round(h),
    (dx, dy, shift) => {
      if (shift) Math.abs(dx) > Math.abs(dy) ? (dy = 0) : (dx = 0)
      return [[base, { ...m, x: round(m.x + dx), y: round(m.y + dy) }]]
    },
  )
  for (const [side, caption, x, y, a] of [
    ['top', t('위쪽'), 0.5, 0, 0],
    ['right', t('오른쪽'), 1, 0.5, 90],
    ['bottom', t('아래쪽'), 0.5, 1, 180],
    ['left', t('왼쪽'), 0, 0.5, -90],
  ] as const) {
    const horizontal = x === 0.5
    add(
      'edge',
      {
        x: side === 'top' && m.title && Math.abs(q.titleX - w / 2) < w * 0.22 ? 0.78 * w : x * w,
        y: y * h,
      },
      t('자료지 {0} 변', caption),
      horizontal ? 'ns-resize' : 'ew-resize',
      t('크기 조절 · Shift 비율 유지 · Alt 중심 고정'),
      pixels(horizontal ? h : w),
      (dx, dy, shift, _fine, alt) => [[base, resizePaper(m, side, dx, dy, shift, alt)]],
      undefined,
      a,
    )
  }
  if (q.binding === 'clip' || q.bindingRow) {
    const clip = q.binding === 'clip',
      pos = xy(clip ? q.at : q.inset, clip ? size * 0.04 : q.diameter * 0.36)
    add(
      clip ? 'clip' : 'rings',
      pos,
      clip ? t('클립 옮기기') : t('제본할 변'),
      'move',
      t('다른 변으로 이동 · Shift 현재 변에 고정'),
      { top: t('위'), right: t('오른쪽'), bottom: t('아래'), left: t('왼쪽') }[edge],
      (dx, dy, shift) => [[base, moveBinding(m, pos.x + dx, pos.y + dy, shift)]],
      'binding',
      angle,
    )
    if (clip) {
      const pt = xy(q.at - size * 0.36, size * 0.91)
      add(
        'pull',
        pt,
        t('클립 길이'),
        'nesw-resize',
        t('끝을 끌어 클립 길이 조절'),
        pixels(size),
        (dx, dy) => {
          const a = pt.x - pos.x,
            b = pt.y - pos.y
          return [[[...base, 'size'], round(limit(size * (1 + (dx * a + dy * b) / (a * a + b * b)), 4, 480))]]
        },
        undefined,
        angle,
      )
    } else {
      if (q.rings > 2 && (q.rings > 3 || q.spacing > q.diameter))
        add(
          'inset',
          xy(q.across - q.inset, q.diameter * 0.52),
          t('제본 양끝 여백'),
          q.vertical ? 'ns-resize' : 'ew-resize',
          t('마지막 고리를 끌어 양끝 여백 조절 · Alt 자동'),
          pixels(q.inset),
          (dx, dy, _shift, _fine, alt) => [
            [
              base,
              {
                ...m,
                ringInset: alt
                  ? undefined
                  : round(limit(q.inset - (q.vertical ? dy : dx), q.corner, q.across * 0.46)),
              },
            ],
          ],
          undefined,
          angle,
        )
      add(
        'space',
        xy(q.inset + q.spacing, q.diameter * 0.52),
        t('제본 고리 간격'),
        q.vertical ? 'ns-resize' : 'ew-resize',
        t('고리 간격 조절 · Alt 자동 간격'),
        t('{0}개', q.rings),
        (dx, dy, _shift, _fine, alt) => {
          const pitch = Math.max(1, q.spacing + (q.vertical ? dy : dx))
          const next = { ...m, rings: limit(Math.round((q.across - 2 * q.inset) / pitch) + 1, 2, 96) }
          if (alt) return [[base, { ...m, rings: undefined }]]
          return [[base, next]]
        },
        undefined,
        angle,
      )
    }
  } else if (q.binding === 'fold') {
    const { tip, angle, dx: a, dy: b } = q.fold
    add(
      'fold',
      tip,
      t('종이 접기'),
      a * b > 0 ? 'nwse-resize' : 'nesw-resize',
      t('대각선으로 끌어 접힌 모서리 조절'),
      pixels(size),
      (dx, dy) => [
        [[...base, 'size'], round(limit(size + (Math.sign(a) * dx + Math.sign(b) * dy) * 0.5, 3, 480))],
      ],
      'binding',
      angle - 45,
    )
  } else if (q.board) {
    const { style, top, inset, roller } = q.board
    const slope = style === 'screen' ? 3 : style === 'monitor' ? 2.07 : style === 'whiteboard' ? 2 : 1
    add(
      'board',
      style === 'frame' ? { x: size, y: size } : { x: inset, y: top },
      t('게시판 테두리'),
      'nwse-resize',
      t('안쪽으로 끌어 테두리 두께 조절'),
      pixels(size),
      (dx, dy) => [[[...base, 'size'], round(limit(size + (slope * dx + dy) / (slope * slope + 1), 1, 480))]],
      'binding',
    )
    if (style === 'screen') {
      add(
        'roller',
        { x: w * 0.75, y: roller },
        t('스크린 봉 두께'),
        'ns-resize',
        t('위아래로 끌어 봉과 손잡이 크기 조절'),
        pixels(roller),
        (_, dy) => [[[...base, 'roller'], round(limit(roller + dy, 1, Math.min(w * 0.13, h * 0.15)))]],
        'binding',
      )
    }
  }
  if (q.pages > 1)
    add(
      'stack',
      { x: w + q.stack, y: h + q.stack },
      t('겹친 종이 간격'),
      'nwse-resize',
      t('대각선으로 끌어 뒷장 간격 조절'),
      pixels(q.offset),
      (dx, dy) => [[[...base, 'offset'], round(limit(q.offset + ((dx + dy) * 0.5) / (q.pages - 1), 0, 100))]],
      'stack',
    )
  if (q.ruled)
    add(
      'rules',
      { x: w * 0.72, y: h * 0.5 + Math.min(h * 0.25, q.pitch) },
      t('종이 줄 간격'),
      'ns-resize',
      t('세로로 끌어 줄 간격 조절'),
      pixels(q.pitch),
      (_dx, dy) => [[[...base, 'pitch'], round(limit(q.pitch + dy, 1, 480))]],
      'ruling',
    )
  if (q.header) {
    const band = q.header
    add(
      'header',
      { x: w * 0.5, y: band.bottom },
      t('자료지 제목 줄 높이'),
      'ns-resize',
      t('제목 아래 경계선 · Shift 5씩 · Alt 자동'),
      pixels(band.height),
      (_dx, dy, shift, _fine, alt) => {
        const h = band.height + dy
        const height = alt ? undefined : Math.max(1, shift ? Math.round(h / 5) * 5 : round(h))
        const next = { ...m, header: { ...m.header, height } }
        if (!alt) next.header.height = paperLayout(next).header?.height
        return [[base, next]]
      },
      'title',
    )
  }
  if (m.title)
    add(
      'title',
      { x: q.titleX, y: q.header || q.heading ? -15 : -q.fs * 0.6 - 6 },
      t('자료지 제목 위치'),
      'ew-resize',
      t('제목 위치 조절 · Shift ¼씩 · Alt 가운데'),
      Math.round((100 * q.titleX) / w) + '%',
      (dx, _dy, shift, _fine, alt) => {
        const f = (q.titleX + dx) / w
        return [
          [
            [...base, 'titleAt'],
            alt ? 0.5 : limit(shift ? Math.round(f * 4) / 4 : Math.round(f * 1000) / 1000, 0, 1),
          ],
        ]
      },
      'title',
    )
  return grips
}
