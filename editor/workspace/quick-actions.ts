import { t } from '../../src/i18n/index'
import {
  Braces,
  CopyPlus,
  FileDown,
  FilePlus2,
  FileImage,
  FolderOpen,
  Frame,
  Group,
  History,
  Images,
  Keyboard,
  Layers,
  LayoutGrid,
  Library,
  MousePointer2,
  PanelLeft,
  PanelsTopLeft,
  PencilRuler,
  Play,
  Redo2,
  Save,
  Scaling,
  Shapes,
  Sparkles,
  Undo2,
  Ungroup,
  Upload,
  type LucideIcon,
} from 'lucide-react'
import type { QuickItem } from '../../src/workspace/quick-search'
import { sections, hasPreview, previewPath } from '../assets/asset-groups'
import { items } from '../assets/Insert'
import { alignments } from '../canvas/SelectionTools'
import type { SelectionTools } from '../canvas/useSelection'
import { definitions } from '../drawing/drawing-tools'
import { child, label, type RecordNode, type Tool } from '../model'
import type { Insert } from '../objects'
import type { DocumentWorkspace, Frame as EditorFrame } from './useDocuments'

export type Action = QuickItem & {
  Icon: LucideIcon
  shortcut?: string
  note?: string
  image?: string
  run: () => void
}

export type QuickContext = {
  desk: DocumentWorkspace
  frame: EditorFrame
  selection: SelectionTools
  select: (id: string) => void
  tool: (key: Tool) => void
  insert: Insert
  assets: () => void
  reference: () => void
  recreate: () => void
  library: (query: string, index?: number) => void
  assistant: () => void
  help: () => void
  load: () => void
  recent: () => void
  save: () => void
  svg: () => void
  json: () => void
  edit: () => void
  preview: () => void
  panels: () => void
  undo?: () => void
  redo?: () => void
}

const mac = /Mac|iPhone|iPad/.test(navigator.platform)
const mod = mac ? '⌘' : 'Ctrl+'
const shift = mac ? '⇧' : 'Shift+'
const alt = mac ? '⌥' : 'Alt+'
export function quickActions(c: QuickContext) {
  const result: Action[] = []
  const { desk, selection, frame } = c
  function add(
    key: string,
    title: string,
    Icon: LucideIcon,
    run: () => void,
    aliases?: string,
    shortcut?: string,
    group = t('작업'),
  ) {
    result.push({ id: 'action:' + key, title, section: '작업', group, aliases, shortcut, Icon, run })
  }
  if (selection.canArrange)
    add(
      'arrange',
      t('비교·선택지 배치'),
      LayoutGrid,
      () => selection.run('arrange'),
      t('5지선다 선택지 반복 자동배치 배열 비교그래프 격자 나란히 정렬 grid repeat panels'),
      undefined,
      t('선택 항목'),
    )
  if (selection.canGroup)
    add('group', t('그룹으로 묶기'), Group, () => selection.run('group'), t('그룹화 group'), mod + 'G', t('선택 항목'))
  if (selection.canRelease)
    add(
      'ungroup',
      t('그룹 해제'),
      Ungroup,
      () => selection.run('ungroup'),
      t('풀기 ungroup'),
      mod + shift + 'G',
      t('선택 항목'),
    )
  if (selection.canAlign && selection.multi)
    for (const [i, [key, title, Icon]] of alignments.entries()) {
      if (i > 5 && selection.count < 3) continue
      add(
        key,
        title,
        Icon,
        () => selection.align(key),
        i > 5 ? t('간격 분배 동일하게 distribute') : t('맞춤 align'),
        undefined,
        t('선택 항목'),
      )
    }
  if (selection.canFrame)
    add(
      'frame',
      selection.framing ? t('크기 편집 끝내기') : t('크기 조절'),
      Scaling,
      selection.toggleFrame,
      t('크기조정 리사이즈 resize'),
      undefined,
      t('선택 항목'),
    )
  if (selection.canCopyParts || (selection.count && !selection.inside)) {
    const part = selection.canCopyParts
    add(
      'duplicate',
      part ? t('선택 요소 복제') : t('레이어 복제'),
      CopyPlus,
      () => selection.run(part ? 'partDuplicate' : 'duplicate'),
      t('복사 duplicate'),
      mod + 'D',
      t('선택 항목'),
    )
  }
  add('library', t('기출 라이브러리'), Library, () => c.library(''), t('기출 문제 검색 찾기 시험 수능 예시문항 library'))
  add('insert', t('에셋 삽입'), Shapes, c.assets, t('삽입 추가 오브젝트 도형 요소 asset insert'), 'I')
  add('ai', t('도판 AI 열기'), Sparkles, c.assistant, t('생성 인공지능 프롬프트 편집 ai'), mod + 'K')
  add('recreate', t('기출 보며 그리기'), PencilRuler, c.recreate, t('백지 재현 따라그리기 원본 트레이싱'))
  add('reference', t('원본 참조 추가'), Images, c.reference, t('불러오기 이미지 비교 그래프 따기 트레이싱'))
  add('new', t('새 탭 열기'), FilePlus2, desk.create, t('새 파일 빈 도판 백지 아트보드 new tab'), mod + alt + 'T')
  add('recent', t('최근 파일 열기'), History, c.recent, t('파일 복원 저장본 최근 작업 recent'))
  add('load', t('파일 불러오기'), Upload, c.load, t('JSON 열기 import open'))
  add('save', t('브라우저에 저장'), Save, c.save, t('저장하기 save'), mod + 'S')
  add('svg', t('SVG 내보내기'), FileImage, c.svg, t('저장 다운로드 export svg'))
  add('json', t('JSON 내보내기'), FileDown, c.json, t('저장 다운로드 export json'), mod + shift + 'S')
  add('edit', t('Figure JSON 편집'), Braces, c.edit, t('코드 열기 소스 직접 수정 code'))
  add('preview', t('미리보기'), Play, c.preview, t('출력 확인 preview'))
  add('panels', t('패널 숨기기 또는 표시'), PanelLeft, c.panels, t('전체 화면 집중 보기 토글'), 'Tab')
  if (c.undo) add('undo', t('실행 취소'), Undo2, c.undo, t('되돌리기 undo'), mod + 'Z')
  if (c.redo) add('redo', t('다시 실행'), Redo2, c.redo, t('앞으로 redo'), mod + shift + 'Z')
  if (frame.doc.marks?.length)
    add('select', t('전체 선택'), MousePointer2, () => selection.run('selectAll'), t('모두 select all'), mod + 'A')
  if (desk.deck.closed.length)
    add('reopen', t('닫은 탭 다시 열기'), FolderOpen, () => desk.restore(), t('복구 복원 reopen'))
  add('shortcuts', t('단축키 보기'), Keyboard, c.help, t('도움말 키보드 사용법 shortcuts keyboard'), '?')
  for (const key of Object.keys(definitions) as Tool[]) {
    const [title, Icon, shortcut, note] = definitions[key]
    result.push({
      id: 'tool:' + key,
      title,
      Icon,
      shortcut,
      note,
      aliases: key,
      section: '작업',
      group: t('그리기 도구'),
      run: () => c.tool(key),
    })
  }
  for (const [group, keys] of sections)
    for (const key of keys) {
      const [title, Icon, aliases] = items[key]
      result.push({
        id: 'asset:' + key,
        title,
        Icon,
        aliases: key + ' ' + aliases,
        group,
        section: '에셋',
        image: hasPreview(key) ? previewPath(key) : undefined,
        run: () => c.insert(key),
      })
    }
  function visit(nodes: RecordNode[], parent = '', path = t('아트보드 1')) {
    for (let i = nodes.length - 1; i >= 0; i--) {
      const m = nodes[i],
        id = child(parent, i)
      if (frame.hidden.has(id) || selection.owner(id)) continue
      const title = label(m, i)
      result.push({
        id: 'layer:' + id,
        title,
        section: '레이어',
        Icon: m.marks ? Frame : Layers,
        group: path,
        aliases: m.type,
        run: () => c.select(id),
      })
      if (m.marks) visit(m.marks, id, path + ' / ' + title)
    }
  }
  visit(frame.doc.marks ?? [])
  for (const [i, tab] of desk.deck.open.entries()) {
    const current = tab.id === desk.deck.active
    result.push({
      id: 'tab:' + tab.id,
      section: '탭',
      title: tab.display,
      aliases: tab.title,
      Icon: PanelsTopLeft,
      shortcut: i < 9 ? 'Alt ' + (i + 1) : undefined,
      group: current ? t('현재 탭') : t('열린 파일'),
      run: () => desk.activate(tab.id),
    })
  }
  return result
}
