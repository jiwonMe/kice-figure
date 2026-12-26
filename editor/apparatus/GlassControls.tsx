import { t as tr } from '../../src/i18n/index'
import { Copy, Plus, Trash2 } from 'lucide-react'
import { Toggle } from '../properties/DialFields'
import type { GlasswareMark, GlassKind } from '../../src/apparatus/glass-types'
import { glassNames, glassTextures, glassLayout } from '../../src/apparatus/glass-geometry'
import { NaturalControls } from '../earth/NaturalControls'
import { ParticleControls } from '../chemistry/ParticleControls'
import {
  makeGlass,
  makeCalorimeter,
  makeTitration,
  addGlass,
  changeGlassKind,
  glassPart,
  glassSheet,
  removeGlassPart,
  pinContents,
  setContents,
} from '../../src/apparatus/glass-edit'
import { controls, Pick, type ScienceProps } from '../properties/ScienceFields'
import { Numeric, Section } from '../properties/PropertyControls'
import { OffsetFields } from '../properties/OffsetFields'
import { Spreadsheet } from '../charts/Spreadsheet'

export function GlassControls(props: ScienceProps<GlasswareMark>) {
  const { mark: m, base, update, dataTab, focusPart, selectPart } = props,
    fields = controls(props)
  const { num, set, clear, text, choose, toggle } = fields
  const id = focusPart && glassPart(m, focusPart) ? focusPart : 'diagram'
  const part = glassPart(m, id)!
  const { kind, i } = part
  const { vessels, bridges, fs, sw } = glassLayout(m)
  const choices = (Object.entries(glassNames) as [GlassKind, string][]).map(([k, v]): [GlassKind, string] => [k, tr(v)])
  const options: [string, string][] = [['diagram', tr('전체 배치')]]
  for (const [j, { q }] of vessels.entries()) options.push(['vessels:' + j, q.id + ' · ' + tr(glassNames[q.kind])])
  for (const { i, q } of bridges)
    options.push(['bridges:' + i, tr('연결관 {0} · {1} – {2}', (i + 1), q.from, q.to)])
  const insert = (kind: GlassKind, copy?: number) => {
    const { key, next } = addGlass(m, kind, copy)
    selectPart(key, next)
  }
  const add = (
    <div className="science-row" style={{ flexWrap: 'wrap' }}>
      {choices.map(([k, v]) => (
        <button key={k} onClick={() => insert(k)}>
          <Plus />
          {v}
        </button>
      ))}
    </div>
  )
  function join() {
    const pair = vessels
      .flatMap(({ q: a }, n) => vessels.slice(n + 1).map(({ q: b }) => ({ from: a.id, to: b.id })))
      .find(
        ({ from, to }) =>
          !bridges.some(({ q }) => (q.from === from && q.to === to) || (q.from === to && q.to === from)),
      )
    if (!pair) return
    selectPart('bridges:' + bridges.length, {
      ...m,
      bridges: [...(m.bridges ?? []), { ...pair, label: { text: '밸브' } }],
    })
  }
  const actions = (copy?: GlassKind) => (
    <div className="science-row">
      <button onClick={() => selectPart('diagram')}>{tr('전체 배치')}</button>
      {copy && (
        <button onClick={() => insert(copy, i)}>
          <Copy />
          {tr('복제')}
        </button>
      )}
      <button
        className="remove"
        disabled={!!copy && vessels.length === 1}
        onClick={() => selectPart('diagram', removeGlassPart(m, id))}
      >
        <Trash2 />
        {tr('삭제')}
      </button>
    </div>
  )
  if (part.kind === 'contents') {
    const t = vessels[i],
      item = t.q.contents!.mark,
      prefix = 'contents:' + i + ':'
    const props = { base: [...base, 'vessels', i, 'contents', 'mark'], focusPart: part.inner, dataTab, update }
    const select = (key: string, next?: typeof item) =>
      selectPart(prefix + key, next ? setContents(m, i, next) : undefined)
    return (
      <>
        <div className="science-row">
          <button onClick={() => selectPart('vessels:' + i)}>{tr('← {0} 용기로 돌아가기', t.q.id)}</button>
        </div>
        {item.type === 'particleScene' ? (
          <ParticleControls mark={item} {...props} selectPart={select} />
        ) : (
          <NaturalControls mark={item} {...props} selectPart={select} />
        )}
      </>
    )
  }
  if (dataTab)
    return (
      <>
        <Spreadsheet title={tr('유리 용기와 수위')} sheet={glassSheet(m, base)} update={update} />
        <p className="science-help">
          {tr('수위 비율은 바닥에서 입구까지를 0–1로 나타냅니다. 둥근 플라스크의 높이는 지름을 따릅니다.')}
        </p>
        {add}
      </>
    )
  function bridge() {
    const b = bridges[i],
      q = b.q,
      p = ['bridges', i]
    return (
      <>
        {actions()}
        {(['from', 'to'] as const).map((k) => (
          <Pick
            key={k}
            label={k === 'from' ? tr('연결 시작') : tr('연결 끝')}
            value={q[k]}
            options={vessels
              .filter((t) => t.q.id !== q[k === 'from' ? 'to' : 'from'])
              .map((t) => [t.q.id, t.q.id + ' · ' + tr(glassNames[t.q.kind])])}
            change={(v) => set([...p, k], v)}
          />
        ))}
        {num([...p, 'at'], tr('연결관 높이 비율'), 0.18, 0, 1, 0.01)}
        {num([...p, 'tap'], tr('밸브 위치'), 0.5, 0, 1, 0.01)}
        {num([...p, 'bore'], tr('관 지름'), b.bore, 0.1, 100)}
        {toggle([...p, 'closed'], tr('밸브 닫기'))}
        <OffsetFields
          fields={fields}
          p={[...p, 'label']}
          label={tr('밸브 이름')}
          value={q.label}
          fs={fs}
          dy={-b.bore * 1.89}
          leader
        />
        {q.difference && num([...p, 'differenceOffset'], tr('수위차 치수선 위치'), 0, -200, 200)}
        <OffsetFields
          fields={fields}
          p={[...p, 'difference']}
          label={tr('수위차 표시')}
          value={q.difference}
          fs={fs}
          dx={fs * 1.19}
        />
      </>
    )
  }
  function vessel() {
    const t = vessels[i],
      { q, w, h, depth, bedSize, flask, bulb } = t,
      p = ['vessels', i],
      bed = q.bed,
      a = q.addition,
      r = q.measure
    const kit = t.thermal
    const thermal = [...p, 'thermal']
    function setBed(on: boolean) {
      const copy = { ...q }
      if (on) copy.bed = { level: Math.min(q.level ?? 0.4, 0.4) || 0.4, texture: 'grains', size: w * 0.073 }
      else {
        if (q.contents?.anchor === 'bed') copy.contents = pinContents(m, i, 'base').vessels[i].contents
        delete copy.bed
        if (r?.part === 'bed') delete copy.measure
      }
      set(p, copy)
    }
    function dim(v: string) {
      if (!v) clear([...p, 'measure'])
      else set([...p, 'measure'], { offset: fs * 1.14, label: { text: '*h*' }, ...r, part: v })
    }
    const details = t.labels.map(({ path, title, value, dx, dy }) => (
      <OffsetFields
        key={title}
        fields={fields}
        p={[...p, ...path]}
        label={title}
        value={value}
        fs={fs}
        dx={dx}
        dy={dy}
        leader
      />
    ))
    return (
      <>
        <Pick
          label={tr('용기 종류')}
          value={q.kind}
          options={choices}
          change={(kind) => set([], changeGlassKind(m, i, kind as GlassKind))}
        />
        {actions(q.kind)}
        {q.contents ? (
          <>
            <div className="science-row">
              <button onClick={() => selectPart('contents:' + i + ':diagram')}>{tr('내용물 편집')}</button>
              <button className="remove" onClick={() => clear([...p, 'contents'])}>
                <Trash2 />
                {tr('비우기')}
              </button>
            </div>
            <Pick
              label={tr('내용물 기준')}
              value={q.contents.anchor}
              options={
                bed
                  ? [
                      ['center', tr('중심')],
                      ['surface', tr('수면')],
                      ['bed', tr('퇴적층')],
                      ['base', tr('바닥')],
                    ]
                  : [
                      ['center', tr('중심')],
                      ['surface', tr('수면')],
                      ['base', tr('바닥')],
                    ]
              }
              change={(v) => set([], pinContents(m, i, v as 'center' | 'surface' | 'bed' | 'base'))}
            />
          </>
        ) : (
          <div className="science-row">
            <button
              onClick={() =>
                selectPart(
                  'contents:' + i + ':diagram',
                  setContents(m, i, {
                    type: 'particleScene',
                    x: 0,
                    y: 0,
                    species: [{ id: 'X', radius: w * 0.05, fill: '#888', highlight: 'white' }],
                    particles: [{ id: 'P1', species: 'X', x: 0, y: 0 }],
                  }),
                )
              }
            >
              <Plus />
              {tr('입자')}
            </button>
            <button
              onClick={() =>
                selectPart(
                  'contents:' + i + ':diagram',
                  setContents(
                    m,
                    i,
                    {
                      type: 'naturalSymbols',
                      x: 0,
                      y: 0,
                      items: [{ id: 'S1', kind: 'grain', x: 0, y: 0, width: w * 0.21, height: w * 0.11 }],
                    },
                    bed ? 'bed' : 'base',
                  ),
                )
              }
            >
              <Plus />
              {tr('자갈')}
            </button>
          </div>
        )}
        {bulb ? (
          <Numeric
            name={tr('지름')}
            value={w}
            bounds={[1, 600, 0.1]}
            change={(v) => set(p, { ...q, width: v, height: v }, true)}
          />
        ) : (
          <>
            {num([...p, 'width'], tr('지름'), w, 0.1, 640)}
            {num([...p, 'height'], tr('높이'), h, 0.1, 720)}
          </>
        )}
        {num([...p, 'level'], tr('수위 비율'), 0, 0, 1, 0.01)}
        {choose([...p, 'shade'], tr('명암'), { light: tr('밝게'), dark: tr('어둡게'), none: tr('단색') })}
        {text([...p, 'fill'], tr('액체 색'), q.shade === 'dark' ? '#aaa' : '#dedede')}
        {(t.beaker || t.dish) && text([...p, 'baseFill'], tr('용기 바닥 색'), q.shade === 'dark' ? '#888' : '#eee')}
        {flask && (
          <>
            {num([...p, 'neck'], tr('목 길이'), t.neck, 0.1, 360)}
            {num([...p, 'neckWidth'], tr('목 지름'), t.nr * 2, 0.1, w * 0.86)}
            {choose([...p, 'stopper'], tr('마개'), { glass: tr('유리'), rubber: tr('고무'), open: tr('열림') })}
          </>
        )}
        {kit && (
          <>
            {toggle([...thermal, 'probe'], tr('온도계'), true)}
            {kit.probe && (
              <>
                {!kit.probe.immersed && (
                  <p className="science-help" role="status">
                    {tr('온도계 끝이 액체 밖에 있어요. 끝점을 아래로 내리거나 수위를 높여 주세요.')}
                  </p>
                )}
                {num([...thermal, 'column'], tr('온도계 액주 비율'), kit.probe.column, 0, 1, 0.01)}
                {num([...thermal, 'probeDepth'], tr('온도계 삽입 비율'), kit.probe.depth, 0.15, 0.99, 0.01)}
              </>
            )}
            {toggle([...thermal, 'stirrer'], tr('젓개'), true)}
            {kit.stirrer &&
              num([...thermal, 'stirrerDepth'], tr('젓개 삽입 비율'), kit.stirrer.depth, 0.15, 0.99, 0.01)}
            {kit.stirrer &&
              kit.probe &&
              Math.abs(kit.stirrer.x - kit.probe.x) < (kit.probe.r + kit.stirrer.r) * 2.4 && (
                <p className="science-help" role="status">
                  {tr('온도계와 젓개가 겹쳐요. 위쪽 손잡이를 좌우로 옮겨 주세요.')}
                </p>
              )}
            {(kit.probe || kit.stirrer) && (
              <details className="science-detail">
                <summary>{tr('뚜껑 위 위치와 길이')}</summary>
                {kit.probe && (
                  <>
                    {num([...thermal, 'probeOffset'], tr('온도계 좌우 위치'), kit.probe.offset, -0.8, 0.8, 0.01)}
                    {num([...thermal, 'probeLift'], tr('온도계 노출 비율'), kit.probe.lift, 0.12, 1.5, 0.01)}
                  </>
                )}
                {kit.stirrer && (
                  <>
                    {num([...thermal, 'stirrerOffset'], tr('젓개 좌우 위치'), kit.stirrer.offset, -0.8, 0.8, 0.01)}
                    {num([...thermal, 'stirrerLift'], tr('젓개 노출 비율'), kit.stirrer.lift, 0.12, 1.5, 0.01)}
                  </>
                )}
              </details>
            )}
          </>
        )}
        {!flask && !kit && (
          <>
            <Toggle label={tr('퇴적층')} checked={!!bed} onChange={setBed} />
            {bed && (
              <>
                {num([...p, 'bed', 'level'], tr('퇴적층 높이 비율'), bed.level, 0, 1, 0.01)}
                <Pick
                  label={tr('퇴적층 무늬')}
                  value={bed.texture ?? 'grains'}
                  options={Object.entries(glassTextures).map(([k, v]): [string, string] => [k, tr(v)])}
                  change={(v) => set([...p, 'bed', 'texture'], v)}
                />
                {bed.texture !== 'solid' && (
                  <>
                    {num([...p, 'bed', 'size'], tr('알갱이 크기'), bedSize, w / 67, w)}
                    {num([...p, 'bed', 'seed'], tr('모양 번호'), 167, 0, 9999, 1)}
                  </>
                )}
                {text(
                  [...p, 'bed', 'fill'],
                  tr('퇴적층 색'),
                  bed.texture === 'sand' ? '#ddd' : bed.texture === 'pores' ? '#bfbfbf' : '#b8b8b8',
                )}
                {text(
                  [...p, 'bed', 'surfaceFill'],
                  tr('윗면 색'),
                  bed.texture === 'solid' ? (bed.fill ?? '#b8b8b8') : '#e0e0e0',
                )}
              </>
            )}
            <Toggle
              label={tr('첨가물과 화살표')}
              checked={!!a}
              onChange={(on) =>
                on ? set([...p, 'addition'], { width: w * 0.16, lift: w * 0.36 }) : clear([...p, 'addition'])
              }
            />
            {a && (
              <>
                {num([...p, 'addition', 'lift'], tr('첨가물 높이'), a.lift, 0.1, 350)}
                {num([...p, 'addition', 'width'], tr('첨가물 너비'), a.width, 0.1, w)}
                {text([...p, 'addition', 'fill'], tr('첨가물 색'), '#eee')}
              </>
            )}
          </>
        )}
        <Pick
          label={tr('높이 치수선')}
          value={r?.part ?? ''}
          options={
            bed
              ? [
                  ['', tr('없음')],
                  ['liquid', tr('수면')],
                  ['bed', tr('퇴적층')],
                ]
              : [
                  ['', tr('없음')],
                  ['liquid', tr('수면')],
                ]
          }
          change={dim}
        />
        {r && (
          <>
            {num([...p, 'measure', 'offset'], tr('치수선 거리'), r.offset, -300, 300)}
            {num([...p, 'measure', 'headSize'], tr('화살촉 길이'), fs * 0.43, 0.1, 60)}
            {num([...p, 'measure', 'extension'], tr('보조선 연장'), fs * 0.44, 0, 120)}
            {num([...p, 'measure', 'strokeWidth'], tr('치수선 굵기'), t.stroke * 0.73, 0.1, 12)}
          </>
        )}
        {!kit && (
          <Toggle
            label={tr('뷰렛 설치')}
            checked={!!q.burette}
            onChange={(on) => {
              if (!on) return clear([...p, 'burette'])
              set(p, {
                ...q,
                ...(flask ? { stopper: 'open' } : {}),
                burette: {
                  width: w * 0.15,
                  height: Math.min(h * 0.89, fs * 3.6),
                  lift: w * 0.24,
                  drops: 3,
                  stand: { offset: -w * 1.1 },
                },
              })
            }}
          />
        )}
        {t.burette && (
          <details className="science-detail" open>
            <summary>{tr('뷰렛과 받침대')}</summary>
            {num([...p, 'burette', 'height'], tr('뷰렛 길이'), t.burette.h, 0.1, 900)}
            {num([...p, 'burette', 'width'], tr('뷰렛 지름'), t.burette.r * 2, 0.1, 140)}
            {num([...p, 'burette', 'lift'], tr('꼭지 높이'), t.burette.s.lift, -90, 350)}
            {num([...p, 'burette', 'offset'], tr('가로 이동'), 0, -340, 340)}
            {num([...p, 'burette', 'valveWidth'], tr('꼭지 폭'), t.burette.valveWidth, 0.1, 200)}
            {num([...p, 'burette', 'tip'], tr('끝관 길이'), t.burette.end - t.burette.tap, 0.1, 140)}
            {num([...p, 'burette', 'level'], tr('뷰렛 액면 비율'), 0.68, 0, 1, 0.01)}
            {num([...p, 'burette', 'divisions'], tr('눈금 수'), 40, 1, 256, 1)}
            {choose([...p, 'burette', 'side'], tr('눈금 방향'), { left: tr('왼쪽'), right: tr('오른쪽') })}
            {toggle([...p, 'burette', 'closed'], tr('꼭지 닫기'))}
            {!q.burette?.closed && num([...p, 'burette', 'drops'], tr('물방울 수'), 0, 0, 32, 1)}
            {text([...p, 'burette', 'fill'], tr('뷰렛 용액 색'), '#cecece')}
            <Toggle
              label={tr('받침대 표시')}
              checked={!!t.burette.stand}
              onChange={(on) =>
                on ? set([...p, 'burette', 'stand'], { offset: -w * 1.1 }) : clear([...p, 'burette', 'stand'])
              }
            />
            {t.burette.stand && (
              <>
                {num([...p, 'burette', 'stand', 'offset'], tr('받침대 위치'), -w * 1.1, -500, 500)}
                {num([...p, 'burette', 'stand', 'at'], tr('클램프 위치'), 0.45, 0, 1, 0.01)}
                {num([...p, 'burette', 'stand', 'diameter'], tr('지지대 지름'), t.burette.stand.diameter, 0.1, 80)}
                {num([...p, 'burette', 'stand', 'baseOffset'], tr('밑판 중심 이동'), -w * 0.09, -400, 400)}
                {num([...p, 'burette', 'stand', 'baseGap'], tr('밑판 아래 여백'), w * 0.09, -140, 360)}
                {num([...p, 'burette', 'stand', 'baseWidth'], tr('받침대 폭'), t.burette.stand.width, 0.1, 850)}
                {num([...p, 'burette', 'stand', 'baseDepth'], tr('받침대 깊이'), t.burette.stand.depth, 0.1, 240)}
              </>
            )}
          </details>
        )}
        <details className="science-detail">
          <summary>{tr('용기와 층 표기')}</summary>
          {details}
        </details>
        <details className="science-detail">
          <summary>{tr('유리와 원근')}</summary>
          {num([...p, 'depth'], tr('입구 타원 반경'), depth, 0.1, t.nr * 0.98)}
          {num([...p, 'wall'], tr('벽 두께'), t.wall, 0, Math.min(t.r * 0.4, t.nr * 0.78))}
          {num([...p, 'strokeWidth'], tr('선 굵기'), t.stroke, 0.1, 16)}
          {t.beaker && choose([...p, 'spout'], tr('주둥이'), { left: tr('왼쪽'), right: tr('오른쪽'), none: tr('없음') })}
          {num([...p, 'x'], tr('중심 X'), q.x)}
          {num([...p, 'y'], tr('입구 Y'), q.y)}
        </details>
      </>
    )
  }
  return (
    <>
      <Section name={tr('유리 용기와 퇴적층')}>
        <Pick label={tr('편집 대상')} value={id} options={options} change={(v) => selectPart(v)} />
        {kind === 'vessels' ? (
          vessel()
        ) : kind === 'bridges' ? (
          bridge()
        ) : (
          <>
            <p className="science-help">
              {tr('물방울로 수위를, 자갈 표시로 퇴적층 높이를 조절하세요. 다른 용기와 수위를 맞추려면 가까이 끌어 놓습니다.')}
            </p>
            {add}
            <details className="science-detail">
              <summary>{tr('예시 배치로 교체')}</summary>
              <div className="science-row">
                <button onClick={() => selectPart('vessels:0', makeTitration(m.x, m.y, fs / 20))}>
                  {tr('뷰렛과 삼각 플라스크')}
                </button>
                <button onClick={() => selectPart('vessels:0', makeCalorimeter(m.x, m.y, fs / 20))}>{tr('열량계')}</button>
                <button onClick={() => selectPart('diagram', makeGlass(m.x, m.y, fs / 20))}>{tr('비커와 퇴적층')}</button>
              </div>
            </details>
            <div className="science-row">
              <button disabled={bridges.length >= (vessels.length * (vessels.length - 1)) / 2} onClick={join}>
                <Plus />
                {tr('연결관 추가')}
              </button>
            </div>
          </>
        )}
      </Section>
      <Section name={tr('배치와 인쇄')} open={false}>
        {num(['x'], tr('원점 X'))}
        {num(['y'], tr('원점 Y'))}
        {num(['fontSize'], tr('글자 크기'), fs, 0.1, 110)}
        {num(['strokeWidth'], tr('기본 선 굵기'), sw, 0.1, 16)}
      </Section>
    </>
  )
}
