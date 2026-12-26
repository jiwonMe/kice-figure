import { t as translate } from '../../../src/i18n/index'
import {
  Circle,
  CircleDashed,
  CopyPlus,
  Link2,
  Link2Off,
  MapPin,
  Plus,
  Spline,
  Type,
  UnfoldHorizontal,
  Waves,
} from 'lucide-react'
import { DropdownMenuItem } from '../../components/ui/dropdown-menu'
import type { SelectionTools } from '../../canvas/useSelection'
import { contourActions } from '../../../src/earth/isoline/actions'

const icons = {
  copy: CopyPlus,
  area: CircleDashed,
  site: MapPin,
  node: Plus,
  label: Type,
  dash: UnfoldHorizontal,
  bind: Link2,
  release: Link2Off,
  close: Circle,
  smooth: Spline,
  hatch: Waves,
}
export function IsolineMenu({ tools: t }: { tools: SelectionTools }) {
  if (!t.field) return null
  return (
    <>
      {contourActions(
        t.field,
        t.parts.map((p) => p.focus),
        t.menu?.local,
      ).map((action) => {
        const Icon = icons[action.icon]
        return (
          <DropdownMenuItem key={action.icon} onSelect={() => t.editField(action.run())}>
            <Icon />
            {translate(action.text)}
          </DropdownMenuItem>
        )
      })}
    </>
  )
}
