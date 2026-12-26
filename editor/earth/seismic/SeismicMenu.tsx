import { t as translate } from '../../../src/i18n/index'
import {
  MapPin,
  Move,
  CircleDashed,
  RotateCcw,
  FlipHorizontal2,
  Unlink2,
  Ruler,
  LocateFixed,
  Waypoints,
  MessageSquareText,
} from 'lucide-react'
import { DropdownMenuItem } from '../../components/ui/dropdown-menu'
import type { SelectionTools } from '../../canvas/useSelection'
import { seismicActions } from '../../../src/earth/seismic/actions'
const icons = {
  station: MapPin,
  move: Move,
  card: MessageSquareText,
  radius: CircleDashed,
  angular: Ruler,
  pair: Waypoints,
  study: LocateFixed,
  repair: RotateCcw,
  flip: FlipHorizontal2,
  clear: Unlink2,
}
export function SeismicMenu({ tools: t }: { tools: SelectionTools }) {
  if (!t.quake) return null
  return (
    <>
      {seismicActions(
        t.quake,
        t.parts.map((p) => p.focus),
        t.menu?.local,
      ).map((item) => {
        const Icon = icons[item.icon]
        return (
          <DropdownMenuItem key={item.icon} onSelect={() => t.editQuake(item.run())}>
            <Icon />
            {translate(item.title)}
          </DropdownMenuItem>
        )
      })}
    </>
  )
}
