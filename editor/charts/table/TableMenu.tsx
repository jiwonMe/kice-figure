import { t } from '../../../src/i18n/index'
import {
  ArrowUp,
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  Copy,
  Clipboard,
  Scissors,
  Trash2,
  Rows3,
  Columns3,
  TextCursorInput,
  TableCellsMerge,
  TableCellsSplit,
  TextSelect,
  Underline,
  Eraser,
  Keyboard,
  Grid2x2,
  PaintBucket,
  AlignHorizontalSpaceAround,
  AlignVerticalSpaceAround,
  ScanLine,
  CopyPlus,
  ArrowDownToLine,
  ArrowRightToLine,
  FlipHorizontal2,
  ScissorsLineDashed,
  Undo2,
  CornerRightDown,
  CornerLeftDown,
  Plus,
} from 'lucide-react'
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuLabel,
  DropdownMenuSeparator as Rule,
  DropdownMenuItem as Item,
  DropdownMenuShortcut,
  DropdownMenuSub,
  DropdownMenuSubTrigger,
  DropdownMenuSubContent,
} from '../../components/ui/dropdown-menu'
import { DiagonalGlyph, FoldGlyph } from '../DiagonalCell'
import { copyTableRange } from '../../../src/charts/table-compose'
import { paired, trackLabel } from './selection'
import type { TableSession } from './useTableSession'
import type { ReactNode } from 'react'

const shortcut = (key: string) => <DropdownMenuShortcut aria-hidden>{key}</DropdownMenuShortcut>
function Group({ name, icon, children }: { name: string; icon: ReactNode; children: ReactNode }) {
  return (
    <DropdownMenuSub>
      <DropdownMenuSubTrigger>
        {icon}
        {name}
      </DropdownMenuSubTrigger>
      <DropdownMenuSubContent className="selection-menu cell-menu">{children}</DropdownMenuSubContent>
    </DropdownMenuSub>
  )
}
export function TableMenu({ s }: { s: TableSession }) {
  const { site, active: c, m, grid, optionRows, tracks } = s
  if (!site || !c) return null
  const track = tracks?.axis
  const picked = tracks?.indices ?? []
  const cols = s.indices('col'),
    rows = s.indices('row')
  const block = s.mode !== 'cursor'
  const later = (fn: () => void) => requestAnimationFrame(() => fn())
  async function clipboard(op: 'paste' | 'copy' | 'cut') {
    try {
      if (op === 'paste') s.paste(await navigator.clipboard.readText())
      else {
        await navigator.clipboard.writeText(copyTableRange(grid, s.selected))
        if (op === 'cut') s.clear()
        s.note(op === 'copy' ? t('셀을 복사했습니다.') : t('셀을 잘라냈습니다.'))
      }
    } catch {
      s.note(t('키보드의 복사·붙여넣기 단축키를 사용하세요.'))
    }
  }
  return (
    <DropdownMenu
      open
      modal={false}
      onOpenChange={(v) => {
        if (!v) s.menu(undefined)
      }}
    >
      <DropdownMenuTrigger
        aria-hidden
        tabIndex={-1}
        style={{
          position: 'fixed',
          left: site.x,
          top: site.y,
          padding: 0,
          width: 0,
          height: 0,
          pointerEvents: 'none',
        }}
      />
      <DropdownMenuContent
        aria-label={t('표 편집')}
        align="start"
        className="selection-menu cell-menu"
        sideOffset={1}
        collisionPadding={8}
        onContextMenu={(e) => e.preventDefault()}
        onCloseAutoFocus={(e) => {
          e.preventDefault()
          if (!document.querySelector('.inline-anchor,.table-dialog,.table-popover')) s.focus()
        }}
      >
        <DropdownMenuLabel>
          {t('{0} · {1}셀', track ? trackLabel(track, picked) : s.label, s.selected.length)}
        </DropdownMenuLabel>
        {m.choices && optionRows.length > 0 && (
          <>
            <Item disabled={!s.canUp} onSelect={() => s.reorder(optionRows, optionRows[0] - 1)}>
              <ArrowUp />
              {t('선택지 위로')}{shortcut('Alt ↑')}
            </Item>
            <Item disabled={!s.canDown} onSelect={() => s.reorder(optionRows, optionRows.at(-1)! + 1)}>
              <ArrowDown />
              {t('선택지 아래로')}{shortcut('Alt ↓')}
            </Item>
            <Rule />
          </>
        )}
        {track && !m.choices && (
          <>
            <Item onSelect={() => s.duplicate(track)}>
              <CopyPlus />
              {t('{0} 복제', m.pairs ? t('항목') : track === 'row' ? t('행') : t('열'))}{shortcut('Ctrl D')}
            </Item>
            <Item disabled={picked[0] === 0} onSelect={() => s.shift(track, -1)}>
              {track === 'row' ? (
                <>
                  <ArrowUp />
                  {t('위로 이동')}
                </>
              ) : (
                <>
                  <ArrowLeft />
                  {t('왼쪽으로 이동')}
                </>
              )}
            </Item>
            <Item
              disabled={picked.at(-1)! >= (track === 'row' ? grid.rows : grid.columns).length - 1}
              onSelect={() => s.shift(track, 1)}
            >
              {track === 'row' ? (
                <>
                  <ArrowDown />
                  {t('아래로 이동')}
                </>
              ) : (
                <>
                  <ArrowRight />
                  {t('오른쪽으로 이동')}
                </>
              )}
            </Item>
            <Rule />
          </>
        )}
        <Item onSelect={() => s.begin(c)}>
          <TextCursorInput />{t('셀 입력')}{shortcut('Enter')}
        </Item>
        <Group name={t('복사와 채우기')} icon={<Copy />}>
          <Item onSelect={() => void clipboard('copy')}>
            <Copy />
            {t('복사')}{shortcut('Ctrl C')}
          </Item>
          <Item onSelect={() => void clipboard('cut')}>
            <Scissors />
            {t('잘라내기')}{shortcut('Ctrl X')}
          </Item>
          <Item onSelect={() => void clipboard('paste')}>
            <Clipboard />
            {t('붙여넣기')}{shortcut('Ctrl V')}
          </Item>
          <Rule />
          <Item disabled={s.selected.length < 2} onSelect={() => s.fill()}>
            <CopyPlus />
            {t('자동 채우기')}{shortcut('A')}
          </Item>
          <Item disabled={rows.length < 2} onSelect={() => s.fill('down', false)}>
            <ArrowDownToLine />
            {t('아래로 채우기')}
          </Item>
          <Item disabled={cols.length < 2} onSelect={() => s.fill('right', false)}>
            <ArrowRightToLine />
            {t('오른쪽으로 채우기')}
          </Item>
          <Item onSelect={s.all}>
            <ScanLine />
            {t('모든 셀 선택')}{shortcut('Ctrl A')}
          </Item>
        </Group>
        {!paired(c) && (
          <>
            <Item onSelect={() => s.decorate('blank')}>
              <TextSelect />
              {s.decorated('blank') ? t('답란 해제') : t('답란 만들기')}
            </Item>
            <Item onSelect={() => s.decorate('underline')}>
              <Underline />
              {s.decorated('underline') ? t('밑줄 해제') : t('밑줄 넣기')}
              {shortcut('Ctrl U')}
            </Item>
          </>
        )}
        <Item onSelect={s.toggleDivider}>
          <DiagonalGlyph up={s.up} />
          {s.diagonal ? t('대각선 해제') : t('대각선 머리글')}
        </Item>
        {s.diagonal && (
          <>
            <Item onSelect={s.toggleFold}>
              <FoldGlyph up={s.up} />
              {s.folded ? t('직선 머리글') : t('꺾은 머리글')}
            </Item>
            <Item onSelect={s.flipDivider}>
              <FlipHorizontal2 />
              {t('대각선 방향 바꾸기')}
            </Item>
          </>
        )}
        {m.pairs ? (
          <>
            <Item onSelect={s.mirror}>
              <FlipHorizontal2 />
              {t('거리표 좌우 반전')}
            </Item>
            <Item onSelect={() => s.open('matrix')}>
              <Grid2x2 />
              {t('거리 행렬 붙여넣기')}
            </Item>
          </>
        ) : (
          <>
            <Item disabled={!s.canMerge} onSelect={s.merge}>
              <TableCellsMerge />{t('셀 병합')}{block && shortcut('M')}
            </Item>
            {s.canSplit && (
              <Item onSelect={s.split}>
                <TableCellsSplit />
                {t('병합 해제')}
              </Item>
            )}
            <Item onSelect={() => s.open('split')}>
              <TableCellsSplit />{t('셀 나누기')}{block && shortcut('S')}
            </Item>
          </>
        )}
        {!m.choices && !m.pairs && (
          <Group name={t('모서리 가리기')} icon={<ScissorsLineDashed />}>
            <Item onSelect={() => s.cut('right')}>
              <CornerRightDown />
              {t('{0}부터 오른쪽 아래', s.tearAddress('right'))}
            </Item>
            <Item onSelect={() => s.cut('left')}>
              <CornerLeftDown />
              {t('{0}부터 왼쪽 아래', s.tearAddress('left'))}
            </Item>
            {m.tear && (
              <>
                <Item onSelect={() => s.cut(m.tear?.side ?? 'right', true)}>
                  <Plus />{t('이 셀에서 계단 추가')}
                </Item>
                <Item onSelect={() => s.setTear()}>
                  <Undo2 />
                  {t('가림 해제')}
                </Item>
              </>
            )}
          </Group>
        )}
        <Group name={t('크기와 서식')} icon={<Grid2x2 />}>
          <Item disabled={cols.length < 2} onSelect={() => s.size('col', 'equal')}>
            <AlignHorizontalSpaceAround />{t('열 너비 같게')}{shortcut('W')}
          </Item>
          <Item disabled={rows.length < 2} onSelect={() => s.size('row', 'equal')}>
            <AlignVerticalSpaceAround />{t('행 높이 같게')}{shortcut('H')}
          </Item>
          <Item onSelect={() => s.size('col', 'fit')}>
            <Columns3 />
            {t('내용에 열 너비 맞춤')}
          </Item>
          <Item onSelect={() => s.size('row', 'fit')}>
            <Rows3 />
            {t('내용에 행 높이 맞춤')}
          </Item>
          <Rule />
          {!m.choices && (
            <Item onSelect={() => later(() => s.borderPanel(true))}>
              <Grid2x2 />{t('셀 테두리')}{shortcut('L')}
            </Item>
          )}
          <Item onSelect={() => later(() => s.color.current?.click())}>
            <PaintBucket />
            {t('배경색')}{shortcut('C')}
          </Item>
        </Group>
        <Rule />
        {m.pairs ? (
          <Item onSelect={() => s.open('insert')}>
            <Plus />
            {t('항목 추가')}{shortcut('Alt Insert')}
          </Item>
        ) : (
          <>
            {track !== 'col' && (
              <>
                <Item onSelect={() => s.line('row', 'before')}>
                  <Rows3 />
                  {t('위에 행 삽입')}
                </Item>
                <Item onSelect={() => s.line('row', 'after')}>
                  <Rows3 />
                  {t('아래에 행 삽입')}
                </Item>
              </>
            )}
            {track !== 'row' && (
              <>
                <Item onSelect={() => s.line('col', 'before')}>
                  <Columns3 />
                  {t('왼쪽에 열 삽입')}
                </Item>
                <Item onSelect={() => s.line('col', 'after')}>
                  <Columns3 />
                  {t('오른쪽에 열 삽입')}
                </Item>
              </>
            )}
          </>
        )}
        <Rule />
        <Item onSelect={s.clear}>
          <Eraser />
          {t('내용 지우기')}{shortcut('⌫')}
        </Item>
        {m.pairs ? (
          <Item variant="destructive" onSelect={() => s.open('delete')}>
            <Trash2 />
            {t('항목 삭제')}{shortcut('Alt Delete')}
          </Item>
        ) : (
          <>
            {track !== 'col' && (
              <Item
                variant="destructive"
                disabled={rows.length === grid.rows.length}
                onSelect={() => s.line('row', 'delete')}
              >
                <Trash2 />
                {t('{0} 삭제', trackLabel('row', rows))}
              </Item>
            )}
            {track !== 'row' && (
              <Item
                variant="destructive"
                disabled={cols.length === grid.columns.length}
                onSelect={() => s.line('col', 'delete')}
              >
                <Trash2 />
                {t('{0} 삭제', trackLabel('col', cols))}
              </Item>
            )}
          </>
        )}
        <Rule />
        <Item onSelect={() => s.open('shortcuts')}>
          <Keyboard />{t('표 단축키')}{shortcut('F1')}
        </Item>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
