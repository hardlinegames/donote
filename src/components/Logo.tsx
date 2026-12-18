import { useT } from '../i18n/useT';

export function LogoMark({ size = 28 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" aria-hidden="true" focusable="false" style={{ flex: '0 0 auto' }}>
      <rect width="32" height="32" rx="9" fill="#131a30" />
      <rect x="0.5" y="0.5" width="31" height="31" rx="8.5" fill="none" stroke="rgba(255,255,255,0.14)" />
      <path
        d="M10.7 9.3 L10.7 22.7 M10.7 9.3 L19.6 10.2 L23.9 16 L19.6 21.8 L10.7 22.7"
        fill="none"
        stroke="#f5f1e8"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx="10.7" cy="9.3" r="1.9" fill="#f5f1e8" />
      <circle cx="10.7" cy="22.7" r="1.9" fill="#f5f1e8" />
      <circle cx="19.6" cy="10.2" r="1.7" fill="#f5f1e8" />
      <circle cx="19.6" cy="21.8" r="1.8" fill="#f5f1e8" />
      <circle cx="23.9" cy="16" r="3.4" fill="var(--accent, #c8f169)" />
      <circle cx="23.9" cy="16" r="1.25" fill="#131a30" />
    </svg>
  );
}

export function Brand({ compact = false }: { compact?: boolean }) {
  const t = useT();
  return (
    <div className={`brand ${compact ? 'brand-compact' : ''}`}>
      <LogoMark size={compact ? 30 : 32} />
      {!compact && (
        <div className="brand-copy">
          <span className="brand-name">donote</span>
          <span className="brand-tag">{t('nav.brandTag')}</span>
        </div>
      )}
    </div>
  );
}
