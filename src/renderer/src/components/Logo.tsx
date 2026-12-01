export function LogoMark({ size = 28 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 32 32"
      fill="none"
      aria-hidden="true"
      focusable="false"
    >
      <rect x="1.5" y="1.5" width="29" height="29" rx="8" fill="#11161e" stroke="#2b3543" />
      <rect x="6.5" y="6.5" width="8" height="8" rx="2" fill="#2dd4a3" />
      <rect
        x="17.5"
        y="6.5"
        width="8"
        height="8"
        rx="2"
        fill="#1a2330"
        stroke="#3a4a5d"
        strokeDasharray="2 2"
      />
      <rect
        x="6.5"
        y="17.5"
        width="8"
        height="8"
        rx="2"
        fill="#1a2330"
        stroke="#3a4a5d"
        strokeDasharray="2 2"
      />
      <rect x="17.5" y="17.5" width="8" height="8" rx="2" fill="#2dd4a3" />
      <path d="M15.5 6.5v19M6.5 15.5h19" stroke="#0b0d10" strokeWidth="1.4" />
    </svg>
  )
}

export function Logo({ compact = false }: { compact?: boolean }) {
  return (
    <span className="logo" aria-label="SpriteSplit">
      <LogoMark size={compact ? 24 : 28} />
      {!compact && (
        <span className="logo-word">
          Sprite<span>Split</span>
        </span>
      )}
    </span>
  )
}
