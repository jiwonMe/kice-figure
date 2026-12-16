import { useEffect } from 'react'
import { ArrowUpRight, Download, Laptop, Monitor, Terminal } from 'lucide-react'

// Pin the files and notes together. GitHub's "latest" URL skips prereleases.
const version = '0.1.2'
const releases = 'https://github.com/jiwonMe/figure-studio-releases/releases'
const files = `${releases}/download/v${version}/`
const packages = [
  { label: 'macOS', icon: Laptop, detail: 'Apple Silicon · Intel', format: 'DMG', file: `Figure-Studio-${version}-mac-universal.dmg` },
  { label: 'Windows', icon: Monitor, detail: 'x64 · ARM64', format: 'EXE', file: `Figure-Studio-${version}-windows-x64-arm64.exe` },
  { label: 'MCP 서버 단독', icon: Terminal, detail: 'Node.js 22.12 이상', format: 'ZIP', file: `Figure-Studio-MCP-${version}.zip` },
]

export function Downloads() {
  useEffect(() => {
    // The home page is loaded asynchronously, after initial fragment navigation.
    if (location.hash === '#download') document.getElementById('download')?.scrollIntoView({ behavior: 'instant' })
  }, [])
  return (
    <section id="download" className="home-download" aria-labelledby="download-title">
      <div>
        <span className="download-version">Figure Studio {version} 프리뷰</span>
        <h2 id="download-title">앱 다운로드</h2>
        <p>글자를 편집할 때도 도판에 표시되는 글꼴과 줄 간격을 확인할 수 있습니다.</p>
        <p>오프라인 편집과 저장을 지원하며 ChatGPT 연결 프로그램과 로컬 MCP 서버가 포함돼 있습니다.</p>
        <div className="download-info">
          <a href={`${releases}/tag/v${version}`} target="_blank" rel="noopener noreferrer">릴리스 노트 <ArrowUpRight size={15} /></a>
          <a href={files + 'SHA256SUMS.txt'} target="_blank" rel="noopener noreferrer">SHA-256 체크섬 <Download size={14} /></a>
        </div>
      </div>
      <div>
        <div className="download-files">
          {packages.map(({ label, icon: Icon, detail, format, file }) => (
            <a key={file} href={files + file} target="_blank" rel="noopener noreferrer" aria-label={`${label} 다운로드, ${detail}, ${format}`}>
              <Icon size={25} strokeWidth={1.7} />
              <span>{label}<small>{detail}</small></span>
              <span>{format} <Download size={18} /></span>
            </a>
          ))}
        </div>
        <p className="download-warning">테스트 버전입니다. macOS 앱은 Apple 공증 전이며 Windows 앱은 자체 서명되어 있어 설치나 실행이 제한될 수 있습니다.</p>
      </div>
    </section>
  )
}
