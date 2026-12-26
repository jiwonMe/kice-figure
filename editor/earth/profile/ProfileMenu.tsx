import { t as translate } from '../../../src/i18n/index'
import {
  MapPinPlus,
  AlignVerticalJustifyCenter,
  AlignHorizontalSpaceAround,
  ListPlus,
  ArrowUpDown,
  ArrowDownToLine,
  Wind,
  ArrowLeftRight,
  Spline,
  MoveUpRight,
  RotateCcw,
  Move,
  CaseSensitive,
  Unlink2,
} from 'lucide-react'
import type { SelectionTools } from '../../canvas/useSelection'
import { DropdownMenuItem } from '../../components/ui/dropdown-menu'
import { profileActions } from '../../../src/earth/profile/actions'

const icons = {
  site: MapPinPlus,
  equal: AlignVerticalJustifyCenter,
  space: AlignHorizontalSpaceAround,
  level: ListPlus,
  height: ArrowUpDown,
  drop: ArrowDownToLine,
  wind: Wind,
  flip: ArrowLeftRight,
  curve: Spline,
  line: MoveUpRight,
  auto: RotateCcw,
  move: Move,
  tag: CaseSensitive,
  detach: Unlink2,
}
export function ProfileMenu({ tools: t }: { tools: SelectionTools }) {
  if (!t.profile) return null
  const items = profileActions(
    t.profile,
    t.parts.map((p) => p.focus),
    t.menu?.local,
  )
  return (
    <>
      {items.map((a) => {
        const Icon = icons[a.icon]
        return (
          <DropdownMenuItem key={a.icon} onSelect={() => t.editProfile(a.run())}>
            <Icon />
            {translate(a.title)}
          </DropdownMenuItem>
        )
      })}
    </>
  )
}
