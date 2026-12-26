import { t } from '../../src/i18n/index'
import { controls, type ScienceProps } from '../properties/ScienceFields'
import { Section } from '../properties/PropertyControls'
import type { LipidMembraneMark } from '../../src/biology/lipid-membrane'

export function MembraneControls(props: ScienceProps<LipidMembraneMark>) {
  const {mark: m} = props
  const { choose, num, text } = controls(props)
  return <>
    <Section name={t('인지질 이중층')}>
      {choose(['form'],t('형태'),{patch:t('평면'),vesicle:t('소낭')})}
      {choose(['leaflets'],t('표시할 층'),{both:t('양쪽'),outer:t('외층'),inner:t('내층')})}
      {num(['count'],t('한 층의 분자 수'),16,1,500,1)}
      {num(['width'],m.form === 'vesicle' ? t('중심선 지름') : t('막 너비'),256,1,2000)}
      {num(['height'],t('막 두께'),52,1,1000)}
      {num(['angle'],t('회전 각도'),0,-360,360)}
      {num(['kink'],t('꼬리 굽힘'),.36,-1,1,.01)}
    </Section>
    <Section name={t('색과 선')} open={false}>
      {text(['outerFill'],t('외층 머리'),'#d5e5fa')}
      {text(['innerFill'],t('내층 머리'),'#ededed')}
      {text(['stroke'],t('윤곽선'),'#282828')}
      {num(['strokeWidth'],t('선 굵기'),1,.05,15,.05)}
      {num(['tailWidth'],t('꼬리 굵기'),1.4,.05,15,.05)}
    </Section>
    <Section name={t('전체 위치')} open={false}>{num(['x'],t('가로'))}{num(['y'],t('세로'))}</Section>
  </>
}
