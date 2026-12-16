import { useState } from 'react'
import {
  ArrowRight, ArrowUp, ArrowUpRight, Atom, ChartNoAxesCombined, Dna, Earth, FlaskConical,
  Map, Orbit, RotateCcw, Search, Sigma,
} from 'lucide-react'
import { examples } from './examples'
import { gesture } from './Gizmo'
import landscape from './art/river-valley.webp'

const subjects = [
  ['수학', Sigma], ['물리학', Atom], ['화학', FlaskConical], ['생명과학', Dna],
  ['지구과학', Orbit], ['한국지리', Map], ['세계지리', Earth], ['경제', ChartNoAxesCombined],
] as const

const studies = {
  graph: { name: '함수 그래프', control: '곡선의 높이', text: '곡선의 꼭대기를 위아래로 움직이면 두 영역의 넓이가 함께 바뀝니다.' },
  prism: { name: '입체도형', control: '기둥의 회전 각도', text: '점 C를 좌우로 움직여 정육각기둥을 돌려 보세요. 단면과 가려진 모서리도 따라 움직입니다.' },
  titration: { name: '실험 장치', control: '삼각 플라스크의 액면 높이', text: '물방울 모양의 점을 위로 끌면 뷰렛의 액면은 내려가고 플라스크의 액면은 올라갑니다.' },
  globe: { name: '세계지도', control: '출발점의 위치', text: '출발점 A를 좌우로 옮기면 지구 표면을 따라 B까지의 최단 경로가 다시 그려집니다.' },
}

function Subjects() {
  return (
    <section className="subject-strip" aria-labelledby="subjects-title">
      <h2 id="subjects-title">과목별 기출 도판</h2>
      <div>
        {subjects.map(([name, Icon]) => (
          <a key={name} href={'/editor?library=' + encodeURIComponent(name)}>
            <Icon size={25} strokeWidth={1.8} />{name}
          </a>
        ))}
      </div>
    </section>
  )
}

function Demonstration() {
  const [selected, choose] = useState(0)
  const [value, adjust] = useState(.4)
  const { Art, id, title, href } = examples[selected]
  const { control, text } = studies[id]
  return (
    <section id="explore" className="explore" aria-labelledby="explore-title">
      <div className="study-copy">
        <h2 id="explore-title">한 점을 <br />옮겨 보세요.</h2>
        <div className="study-options" role="group" aria-label="도판 종류">
          {examples.map((example, i) => (
            <div key={example.id}>
              <button aria-pressed={i === selected} aria-controls="study-figure"
                onClick={() => { choose(i); adjust(.4) }}>
                {studies[example.id].name}
              </button>
              {i === selected && (
                <div className="study-description">
                  <p>{text}</p>
                  <a href={href}>예제 열기 <ArrowUpRight size={16} /></a>
                </div>
              )}
            </div>
          ))}
        </div>
      </div>
      <div id="study-figure" className="study-figure" data-kind={id}>
        <div className="study-top">
          <span>{title}</span>
          <button aria-label="예제 처음으로" title="예제 처음으로" onClick={() => adjust(.4)}><RotateCcw size={16} /></button>
        </div>
        <div className="study-paper" key={id}>
          <div className="study-ink">
            <Art frame={{ ...gesture(0, false, control), value, adjust, guide: 1 }} />
          </div>
        </div>
        <div className="mobile-description">
          <p>{text}</p>
          <a href={href}>예제 열기 <ArrowUpRight size={16} /></a>
        </div>
      </div>
    </section>
  )
}

function LibrarySearch() {
  return (
    <section id="library" className="library-search" aria-labelledby="library-title">
      <img className="library-landscape" width={1983} height={793} src={landscape} loading="lazy" decoding="async" alt="" />
      <h2 id="library-title">기출에서 시작하세요.</h2>
      <form action="/editor" role="search" aria-label="기출 라이브러리">
        <Search size={21} strokeWidth={1.8} />
        <input name="library" type="search" aria-label="기출 도판 검색" placeholder="예시  27 수능 한국지리 11번" maxLength={160} />
        <button aria-label="기출 검색"><ArrowUp size={20} /></button>
      </form>
      <a href="/editor?library">기출 둘러보기 <ArrowRight size={16} /></a>
    </section>
  )
}

export function Explore() {
  return (
    <>
      <Subjects />
      <Demonstration />
      <LibrarySearch />
    </>
  )
}
