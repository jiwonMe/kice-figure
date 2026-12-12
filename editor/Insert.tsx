import { useState } from 'react'
import {
  Atom,
  ChartColumn,
  ChartLine,
  ChartScatter,
  Circle,
  CircuitBoard,
  Divide,
  Globe2,
  ImagePlus,
  MapPinned,
  MoreHorizontal,
  Search,
  Shapes,
  Slash,
  Square,
  Table2,
  Type,
  Blend,
  Waypoints,
  type LucideIcon,
} from 'lucide-react'
import { Dialog, DialogContent, DialogTitle, DialogDescription } from './components/ui/dialog'
import { Input } from './components/ui/input'
import type { Insert } from './objects'

type Kind = Parameters<Insert>[0]
const items: Record<Kind, [string, LucideIcon, string]> = {
  worldMap: ['세계지도', Globe2, '지도 국가 지리 worldMap'],
  koreaMap: ['한국지도', MapPinned, '행정구역 시도 시군구 지리 koreaMap'],
  bars: ['막대그래프', ChartColumn, '차트 barSeries'],
  lineChart: ['꺾은선그래프', ChartLine, '차트 선 그래프 plotSeries'],
  scatter: ['산점도', ChartScatter, '차트 점 그래프 scatter'],
  table: ['자료표', Table2, '표 table'],
  text: ['텍스트', Type, '글자 text'],
  image: ['이미지', ImagePlus, '사진 image png jpg webp'],
  rect: ['사각형', Square, '도형 rect'],
  circle: ['원', Circle, '도형 circle'],
  rule: ['선', Slash, '직선 rule'],
  fraction: ['분수', Divide, '수식 fraction'],
  venn: ['벤 다이어그램', Blend, '집합 setDiagram'],
  molecule: ['분자 구조', Waypoints, '화학 molecule'],
  circuit: ['회로도', CircuitBoard, '도선 그리기 전기 물리 저항 전지 축전기 다이오드 circuit wire'],
  electronShell: ['전자 껍질', Atom, '원자 화학 electronShell'],
}
const sections: [string, Kind[]][] = [
  ['지도', ['worldMap', 'koreaMap']],
  ['그래프와 표', ['bars', 'lineChart', 'scatter', 'table']],
  ['기본 요소', ['text', 'rect', 'circle', 'rule', 'image']],
  ['수식과 도식', ['fraction', 'venn', 'circuit', 'molecule', 'electronShell']],
]
const quick: Kind[] = ['worldMap', 'koreaMap', 'bars', 'table', 'circuit', 'text']

export function QuickInsert({ insert, more }: { insert: Insert; more: () => void }) {
  return (
    <div className="quick-insert">
      <strong>오브젝트 추가</strong>
      <div>
        {quick.map((kind) => {
          const [label, Icon] = items[kind]
          return (
            <button key={kind} onClick={() => insert(kind)}>
              <Icon />
              {label}
            </button>
          )
        })}
        <button onClick={more}>
          <MoreHorizontal />더 보기
        </button>
      </div>
    </div>
  )
}

export function InsertDialog({ insert, close }: { insert: Insert; close: () => void }) {
  const [query, setQuery] = useState('')
  const normalize = (s: string) => s.toLowerCase().replace(/\s/g, '')
  const results = sections
    .map(([title, kinds]) => ({
      title,
      kinds: kinds.filter((k) => {
        const [name, , keywords] = items[k]
        return normalize([title, name, keywords].join(' ')).includes(normalize(query))
      }),
    }))
    .filter((s) => s.kinds.length)
  return (
    <Dialog open onOpenChange={(v) => !v && close()}>
      <DialogContent className="insert-dialog">
        <DialogTitle>
          <Shapes />
          오브젝트 추가
        </DialogTitle>
        <DialogDescription className="sr-only">
          현재 아트보드에 추가할 오브젝트를 선택하세요.
        </DialogDescription>
        <div className="search">
          <Search />
          <Input
            autoFocus
            placeholder="오브젝트 검색"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.nativeEvent.isComposing && results.length)
                insert(results[0].kinds[0])
            }}
          />
        </div>
        <div className="insert-list scroll">
          {results.map(({ title, kinds }) => (
            <section key={title}>
              <h3>{title}</h3>
              <div>
                {kinds.map((kind) => {
                  const [label, Icon] = items[kind]
                  return (
                    <button key={kind} onClick={() => insert(kind)}>
                      <Icon />
                      {label}
                    </button>
                  )
                })}
              </div>
            </section>
          ))}
          {!results.length && <p>일치하는 오브젝트가 없습니다.</p>}
        </div>
      </DialogContent>
    </Dialog>
  )
}
