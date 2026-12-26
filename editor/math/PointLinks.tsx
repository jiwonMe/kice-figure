import { t } from '../../src/i18n/index'
import { useEffect, useMemo, useState } from 'react'
import { Link2, Unlink2, Spline, Crosshair } from 'lucide-react'
import { attachPoint, linkQuery, type Attachment, type LinkQuery } from '../../src/math/snapping/link'
import type { Source } from '../../src/math/source'
import type { MathDiagramMark } from '../../src/math/types'
import type { Boundary, Snap } from '../../src/graphics/snap/pick'
import { checkPointLinks, type Output } from './math-runtime'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuTrigger,
} from '../components/ui/dropdown-menu'

/** The snap itself retains the point's old definition. Offer a separate,
 * undoable construction only after checking the matching root in ClassGeo. */
export function usePointLinks(
  source: Source,
  output: Output,
  mark: MathDiagramMark,
  id: string | undefined,
  z: number,
  targets: () => Boundary[],
) {
  const [checked, save] = useState<{ query: LinkQuery; links: Attachment[] }>()
  const [preview, highlight] = useState<Attachment>()
  const query = useMemo(
    () => (id ? linkQuery(source, output, id, z, targets) : undefined),
    [source, output, id, z, targets],
  )
  useEffect(() => {
    if (!query) return
    return checkPointLinks({ ...mark, dsl: output.dsl }, query, (links) => save({ query, links }))
  }, [query, output, mark.width])
  const options = checked?.query === query ? checked?.links : undefined
  if (!query || !id || !options?.length) return
  let snap: Snap | undefined
  if (preview && options.includes(preview) && preview.kind !== 'FreePoint') {
    const contacts = preview.paths.flatMap((key) => {
      const target = targets().find((q) => q.id === key)
      return target ? [{ target }] : []
    })
    if (contacts.length === preview.paths.length)
      snap = {
        kind: contacts.length === 2 ? 'intersection' : contacts[0].target.kind,
        contacts,
        at: output.inspection.points[id],
        distance: 0,
      }
  }
  return {
    id,
    options,
    title: (key: string) =>
      key.startsWith('@axis:') ? (targets().find((item) => item.id === key)?.label ?? key) : key,
    highlight,
    snap,
    linked: query.detach,
    edit: (link: Attachment) => attachPoint(source, id, link),
  }
}
export type PointLinks = NonNullable<ReturnType<typeof usePointLinks>>

type Props = { links: PointLinks; apply: (dsl: string) => void }

export function PointLinkItems({ links, apply }: Props) {
  const { options, highlight, id, linked } = links
  useEffect(() => () => highlight(undefined), [highlight])
  return (
    <>
      <DropdownMenuLabel>
        {id} · {linked ? t('작도 관계 변경') : t('맞춘 위치에 연결')}
      </DropdownMenuLabel>
      {options.map((link, i) => {
        const cross = link.kind === 'Intersect'
        const free = link.kind === 'FreePoint'
        const Icon = free ? Unlink2 : cross ? Crosshair : Spline
        const name = free ? t('자유점으로 바꾸기') : cross ? t('교점에 연결') : t('경로 위에 연결')
        const target = free ? t('현재 위치 유지') : link.paths.map(links.title).join(' × ')
        return (
          <DropdownMenuItem
            key={i}
            data-slot="point-link-choice"
            aria-label={name + ' · ' + target}
            onFocus={() => highlight(link)}
            onBlur={() => highlight(undefined)}
            onPointerMove={() => highlight(link)}
            onPointerLeave={() => highlight(undefined)}
            onSelect={() => {
              highlight(undefined)
              apply(links.edit(link))
            }}
          >
            <Icon aria-hidden />
            {name}
            <small className="mc-variable">{target}</small>
          </DropdownMenuItem>
        )
      })}
    </>
  )
}
type Placement = {
  side: 'top' | 'bottom' | 'left' | 'right'
  align: 'start' | 'end' | 'center'
  offset: number
}
export function PointLinkButton({
  links,
  apply,
  place,
  open,
  set,
}: Props & { place: Placement; open: boolean; set: (v: boolean) => void }) {
  const name = links.id + (links.linked ? t(' 작도 관계 변경') : t(' 경로·교점 연결'))
  const hasMeet = links.options.some((q) => q.kind === 'Intersect')
  const title = links.linked
    ? t('작도 관계 변경 · 자유점으로 풀기')
    : t('{0} · 도형을 움직이면 점이 따라갑니다', (hasMeet ? t('교점에 연결') : t('경로 위에 연결')))
  return (
    <DropdownMenu modal={false} open={open} onOpenChange={set}>
      <DropdownMenuTrigger asChild>
        <button
          type="button"
          data-slot="point-links"
          className="mc-link-button"
          data-linked={links.linked || undefined}
          aria-label={name}
          data-ui-hint="" aria-description={title}
        >
          {hasMeet ? <Crosshair aria-hidden /> : <Link2 aria-hidden />}
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent
        className="selection-menu mc-motion-menu mc-link-menu"
        side={place.side}
        align={place.align}
        sideOffset={place.offset}
        collisionPadding={10}
        onPointerDown={(e) => e.stopPropagation()}
        onKeyDown={(e) => e.stopPropagation()}
        onCloseAutoFocus={(e) => e.preventDefault()}
      >
        <PointLinkItems links={links} apply={apply} />
        <p>{t('연결한 도형을 옮기면 점도 따라갑니다.')}</p>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
