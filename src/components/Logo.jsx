export default function Logo({ site, light = true, compact = false }) {
  return (
    <span className={`brand-logo ${light ? 'is-light' : 'is-dark'} ${compact ? 'is-compact' : ''}`}>
      <svg viewBox="0 0 64 64" aria-hidden="true" className="brand-mark">
        <rect x="5" y="5" width="54" height="54" rx="12" fill="none" stroke="currentColor" strokeWidth="2.2" opacity="0.55" />
        <rect x="15" y="13" width="34" height="38" rx="2" fill="none" stroke="currentColor" strokeWidth="2.6" />
        <path d="M32 15v34M17 33h30" stroke="currentColor" strokeWidth="2" opacity="0.7" />
        <path
          d="M22 45l7-9 5 6 4-5 6 8"
          fill="none"
          stroke="currentColor"
          strokeWidth="2.2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
      <span className="brand-text">
        <strong>{site?.brandName || '境筑门窗'}</strong>
        {!compact ? (
          <em>
            {site?.brandEn || 'JINGZHU'} · {site?.tagline || '系统门窗 · 整屋定制'}
          </em>
        ) : null}
      </span>
    </span>
  );
}
