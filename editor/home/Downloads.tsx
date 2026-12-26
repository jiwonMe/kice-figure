import { t } from '../../src/i18n/index'
import { useEffect } from 'react'
import { ArrowUpRight, Download, Laptop, Monitor } from 'lucide-react'

// Pin the DMG and notes together. GitHub's "latest" URL skips prereleases.
const version = '0.1.5'
const releases = 'https://github.com/jiwonMe/figure-studio-releases/releases'
const files = `${releases}/download/v${version}/`
const packages = [
  {
    label: 'macOS', icon: Laptop, detail: 'Apple Silicon · Intel', action: 'DMG', actionIcon: Download,
    href: `${files}Figure-Studio-${version}-mac-universal.dmg`,
  },
  {
    label: 'Windows', icon: Monitor, detail: 'x64', action: 'Microsoft Store', actionIcon: ArrowUpRight,
    href: 'https://apps.microsoft.com/detail/9p74d0qjkvvm?hl=ko-KR&gl=KR',
  },
]

export function Downloads() {
  useEffect(() => {
    // The home page is loaded asynchronously, after initial fragment navigation.
    if (location.hash === '#download') document.getElementById('download')?.scrollIntoView({ behavior: 'instant' })
  }, [])
  return (
    <section id="download" className="home-download" aria-labelledby="download-title">
      <div>
        <span className="download-version">{t('Figure Studio {0} 프리뷰', version)}</span>
        <h2 id="download-title">{t('앱 다운로드')}</h2>
        <p>{t('글자를 편집할 때도 도판에 표시되는 글꼴과 줄 간격을 확인할 수 있습니다.')}</p>
        <p>{t('오프라인 편집과 저장을 지원하며 ChatGPT 연결 프로그램과 로컬 MCP 서버가 포함돼 있습니다.')}</p>
        <div className="download-info">
          <a href={`${releases}/tag/v${version}`} target="_blank" rel="noopener noreferrer">{t('릴리스 노트 ')}<ArrowUpRight size={15} /></a>
          <a href={files + 'SHA256SUMS.txt'} target="_blank" rel="noopener noreferrer">{t('SHA-256 체크섬 ')}<Download size={14} /></a>
        </div>
      </div>
      <div>
        <div className="download-files">
          {packages.map(({ label, icon: Icon, detail, action, actionIcon: ActionIcon, href }) => (
            <a key={label} href={href} target="_blank" rel="noopener noreferrer" aria-label={t('{0} 다운로드, {1}, {2}', label, detail, action)}>
              <Icon size={25} strokeWidth={1.7} />
              <span>{label}<small>{detail}</small></span>
              <span>{action} <ActionIcon size={18} /></span>
            </a>
          ))}
        </div>
        <p className="download-warning">{t('macOS 앱과 DMG는 Apple 공증을 받았습니다.')}</p>
      </div>
    </section>
  )
}
