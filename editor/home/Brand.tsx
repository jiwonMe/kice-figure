import { t } from '../../src/i18n/index'
export function Brand() {
  return (
    <a className="wordmark" href="/" aria-label={t('Figure Studio 홈')}>
      <svg width="30" height="30" viewBox="0 0 28 28" aria-hidden="true">
        <path fill="currentColor" d="M3 6a3 3 0 0 1 3-3h19l-4.2 6H9v12l-6 5zM11 11h9l-4 6h-5z" />
      </svg>
      Figure Studio
    </a>
  )
}
