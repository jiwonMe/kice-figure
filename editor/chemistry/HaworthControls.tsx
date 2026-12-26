import { t } from '../../src/i18n/index'
import { controls, type ScienceProps } from '../properties/ScienceFields'
import { Section } from '../properties/PropertyControls'
import { Toggle, SelectControl } from '../properties/DialFields'
import { hydroxylSites, sugarNames, type HaworthMark } from '../../src/chemistry/haworth'

export function HaworthControls(props: ScienceProps<HaworthMark>) {
  const { mark: m } = props
  const { choose, toggle, num, text, change } = controls(props)
  function switchSite(key: 'openSites' | 'emphasize', site: number) {
    const list = m[key] ?? []
    change({ ...m, [key]: list.includes(site) ? list.filter(n => n !== site) : [...list, site] })
  }
  return <>
    <Section name={t('하워스 투영식')}>
      <SelectControl label={t('단당류')} value={m.sugar}
        options={Object.entries(sugarNames).map(([value,label]) => ({value,label:t(label)}))}
        onChange={value => {
          const sugar = value as HaworthMark['sugar']
          const valid = hydroxylSites(sugar)
          change({...m, sugar, openSites: m.openSites?.filter(n => valid.includes(n)),
            emphasize: m.emphasize?.filter(n => n <= Math.max(...valid))})
        }} />
      {choose(['anomer'], t('아노머'), {alpha:t('α형'),beta:t('β형')})}
      {toggle(['inverted'], t('고리 뒤집기'))}
      {num(['radius'], t('고리 반지름'), 76, 10)}
      {num(['fontSize'], t('글자 크기'), m.radius * .19, 1)}
      {num(['strokeWidth'], t('선 굵기'), m.radius * .014, .1, 20)}
      {choose(['numbers'], t('탄소 번호'), {none:t('없음'),ends:t('양 끝'),all:t('전체'),prime:t('프라임 기호')})}
      {toggle(['carbons'], t('탄소 기호'))}
      {toggle(['hydrogens'], t('수소 표시'), true)}
    </Section>
    <Section name={t('결합 위치')} open={false}>
      <p className="science-help">{t('연결할 위치에서 OH를 생략합니다. 두 고리 사이의 산소와 결합선은 따로 추가하세요.')}</p>
      {hydroxylSites(m.sugar).map(n => <Toggle key={n} label={t('{0}번 탄소', n)} checked={!!m.openSites?.includes(n)}
        onChange={() => switchSite('openSites',n)} />)}
    </Section>
    <Section name={t('강조')} open={false}>
      {text(['accent'], t('강조색'), '#1856b4')}
      {Array.from({length:Math.max(...hydroxylSites(m.sugar))},(_,i) => i+1).map(n =>
        <Toggle key={n} label={t('{0}번 탄소', n)} checked={!!m.emphasize?.includes(n)}
          onChange={() => switchSite('emphasize',n)} />)}
    </Section>
    <Section name={t('전체 위치')} open={false}>{num(['x'],t('가로'))}{num(['y'],t('세로'))}</Section>
  </>
}
