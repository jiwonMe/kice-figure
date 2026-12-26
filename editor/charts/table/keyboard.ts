import { t } from '../../../src/i18n/index'
import type { KeyboardEvent } from 'react'
import { flushSync } from 'react-dom'
import { navigate, paired } from './selection'
import type { TableSession } from './useTableSession'
import { selectionRect } from '../../../src/charts/table-compose'

export function tableKey(s: TableSession, e: KeyboardEvent, fromSheet = false) {
  const { active: c, mode, grid, choose, anchor, selected } = s
  const { key, code, altKey: alt, shiftKey: shift } = e
  const mod = e.ctrlKey || e.metaKey
  const stop = () => {
    e.preventDefault()
    e.stopPropagation()
  }
  if (e.nativeEvent.isComposing || e.keyCode === 229 || key === 'Process') {
    // Move the IME target before the first composition event. Once a
    // textarea owns composition no block command should intercept it.
    if (!fromSheet && c && !s.editing && !mod && !alt) {
      e.stopPropagation()
      flushSync(() => s.begin(c))
    }
    return
  }
  if (key === 'F5' && !alt && !mod) {
    stop()
    if (!e.repeat) s.block(shift)
    return
  }
  if (!c) return
  const arrow = key.startsWith('Arrow')
  const inBlock = mode !== 'cursor'
  const commandsActive = inBlock || selected.length > 1
  const vertical = key === 'ArrowUp' || key === 'ArrowDown'
  const axis = vertical ? 'row' : 'col'
  const dir = key === 'ArrowUp' || key === 'ArrowLeft' ? -1 : 1
  if (key === 'F7' || key === 'F8' || (code === 'Space' && (shift || mod))) {
    stop()
    const col = key === 'F7' || (code === 'Space' && mod)
    s.pickLine(col, c[col ? 'col' : 'row'], {})
    return
  }
  if (key === 'F3' && inBlock) {
    stop()
    s.setMode('extend')
    return
  }
  if ((key === 'ContextMenu' || (shift && key === 'F10')) && s.body.current) {
    stop()
    const rect = s.body.current.querySelector('[id="grid-' + c.id + '"]')?.getBoundingClientRect()
    if (rect) s.menu({ x: rect.left + Math.min(rect.width / 2, 70), y: rect.bottom })
    return
  }
  if ((alt && key === 'Insert') || (e.ctrlKey && !alt && code === 'KeyI')) {
    stop()
    s.open('insert')
    return
  }
  if ((alt || e.ctrlKey) && (key === 'Delete' || key === 'Backspace')) {
    stop()
    s.open('delete')
    return
  }
  if (alt && s.m.choices && s.optionRows.length && vertical) {
    stop()
    s.reorder(s.optionRows, dir < 0 ? s.optionRows[0] - 1 : s.optionRows.at(-1)! + 1)
    return
  }
  if (arrow && alt && shift && !mod) {
    stop()
    s.shift(axis, dir)
    return
  }
  if (
    arrow &&
    (alt ||
      e.ctrlKey ||
      (inBlock && e.metaKey) ||
      (shift && inBlock && !e.metaKey && !fromSheet && mode !== 'extend'))
  ) {
    stop()
    if (shift && !mod && !alt && !s.m.pairs) s.local(axis, dir)
    else {
      const list = alt && !selectionRect(selected).full ? [c[axis]] : s.indices(axis)
      s.size(
        axis,
        { by: dir * (mod && shift ? 10 : 1), fixed: alt && !mod },
        'size:' + axis + ':' + list.join(','),
        list,
      )
    }
    return
  }
  if (mod) {
    if (code === 'KeyU' && !alt && !paired(c)) {
      stop()
      s.decorate('underline')
      return
    }
    if (code === 'KeyA') {
      stop()
      s.all()
      return
    }
    if (code === 'KeyD' || code === 'KeyR') {
      stop()
      if (s.tracks && code === 'KeyD') s.duplicate(s.tracks.axis)
      else s.fill(code === 'KeyD' ? 'down' : 'right', false)
      return
    }
    if (key === 'Enter' && !paired(c)) {
      stop()
      s.setValue(s.repeated)
      return
    }
    if (['KeyC', 'KeyX', 'KeyV'].includes(code)) {
      e.stopPropagation()
      return
    }
    if (!arrow && key !== 'Home' && key !== 'End') return
  }
  if (alt) return
  if (!mod && commandsActive && !shift) {
    const commands: Record<string, () => void> = {
      KeyM: s.merge,
      KeyS: () =>
        s.m.pairs ? s.note(t('거리표는 행과 열이 함께 늘어납니다. Alt + Insert를 누르세요.')) : s.open('split'),
      KeyW: () => s.size('col', 'equal'),
      KeyH: () => s.size('row', 'equal'),
      KeyL: () =>
        s.m.choices ? s.note(t('선택지 표의 구분선은 선택지 설정에서 바꿀 수 있어요.')) : s.borderPanel(true),
      KeyC: () => s.color.current?.click(),
      KeyA: () => s.fill(),
    }
    if (commands[code]) {
      stop()
      if (!e.repeat) commands[code]()
      return
    }
  }
  if (key === 'F1' || (key === '?' && commandsActive)) {
    stop()
    s.open('shortcuts')
    return
  }
  if (fromSheet) return
  if (key === 'Escape') {
    stop()
    if (commandsActive) choose([c])
    else {
      s.choose([])
      s.body.current?.blur()
    }
  } else if (key === 'Delete' || key === 'Backspace') {
    stop()
    s.clear()
  } else if (key === 'Enter' || key === 'F2') {
    stop()
    s.begin(c)
  } else if (key === 'Tab') {
    stop()
    if (selected.length > 1) {
      const dest = selected[(selected.indexOf(c) + (shift ? -1 : 1) + selected.length) % selected.length]
      choose(selected, anchor, dest, mode, s.tracks)
    } else choose([s.next(c, shift)])
  } else if (arrow || ['PageUp', 'PageDown', 'Home', 'End'].includes(key)) {
    stop()
    const b = navigate(grid, c, key, mod)
    if ((shift || mode === 'extend') && anchor)
      choose(grid.range(anchor, b), anchor, b, mode === 'extend' ? 'extend' : 'cursor')
    else choose([b], b, b, inBlock ? 'block' : 'cursor')
  } else if (!mod && key.length === 1) {
    stop()
    s.begin(c, 0, key)
  }
}
