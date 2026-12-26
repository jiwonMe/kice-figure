import { t } from '../../../src/i18n/index'
import { useMemo } from 'react'
import { Download, Maximize2 } from 'lucide-react'
import { limits, roads, duration, type SuspensionLabMark } from '../../../src/physics/suspension/types'
import { experiment } from '../../../src/physics/suspension/model'
import { Section } from '../../properties/PropertyControls'
import { controls, type ScienceProps } from '../../properties/ScienceFields'
import { useLab } from './LabProvider'
import { fieldLabel, fields, measurements, type Parameter } from './measurements'
import { saveCSV } from './files'

function Results({m}: {m: SuspensionLabMark}) {
  const result = useMemo(() => experiment(m), [m])
  return <Section name={t('실험 결과')}>
    <table className="lab-inspector-data">
      <thead><tr><th>{t('측정값')}</th><th>{t('현재')}</th>{m.compare && <th>{t('기준')}</th>}</tr></thead>
      <tbody>
        {measurements(m, result).map(q => <tr key={q.key}>
          <th>{t(q.label)}{q.unit && ' (' + q.unit + ')'}</th>
          <td>{q.value}</td>{m.compare && <td>{q.reference}</td>}
        </tr>)}
      </tbody>
    </table>
    {result.current.rms == null && <p className="science-help">{t('요철을 지난 뒤 3초가 확보되어야 RMS를 계산할 수 있습니다.')}</p>}
    <div className="science-row"><button onClick={() => saveCSV(m, result)}><Download />
      {m.view === 'time' ? t('시간 응답') : t('주파수 응답')} CSV
    </button></div>
  </Section>
}
export function LabControls(props: ScienceProps<SuspensionLabMark>) {
  const {mark: m, base, dataTab} = props
  const lab = useLab()
  const {num, choose, toggle} = controls(props)
  const field = (key: Parameter) => num([key], t(fieldLabel(key, m)) + (fields[key][1] ? ' (' + fields[key][1] + ')' : ''), m[key],
    limits[key][0], limits[key][1], key === 'dampingRatio' ? 0.001 : key === 'mass' ? 0.1 : fields[key][2])
  if (dataTab) return <Results m={m} />
  return <>
    <Section name={t('실험')}>
      <button className="lab-open" onClick={() => lab.edit(m, base)}><Maximize2 />{t('실험실 열기')}</button>
      {choose(['output'], t('도판 구성'), {both: t('그림과 그래프'), scene: t('그림만'), graphs: t('그래프만')})}
      {m.output !== 'graphs' && num(['time'], t('실험 시각 (s)'), 0, 0, duration, 0.001)}
      {m.output !== 'scene' && choose(['view'], t('그래프'), {time: t('시간 응답'), frequency: t('주파수 응답')})}
      {m.output !== 'scene' && toggle(['compare'], t('기준과 비교'))}
    </Section>
    <Section name={t('차량 설정')}>
      {field('mass')}{field('stiffness')}{field('dampingRatio')}
    </Section>
    <Section name={t('주행 조건')}>
      {choose(['road'], t('노면'), Object.fromEntries(Object.entries(roads).map(([k, v]) => [k, t(v)])))}
      {field('speed')}
      {m.road !== 'flat' && <>{field('heightMm')}{field('lengthM')}</>}
      {m.road === 'double' && field('gapM')}
    </Section>
    <Section name={t('도판')} open={false}>
      {num(['x'], 'X', 0, -8000, 8000)}{num(['y'], 'Y', 0, -8000, 8000)}
      {num(['fontSize'], t('글자 크기'), m.width / 50, 1, 160)}
      {num(['strokeWidth'], t('선 굵기'), m.width / 600, 0.05, 20, 0.05)}
    </Section>
  </>
}
