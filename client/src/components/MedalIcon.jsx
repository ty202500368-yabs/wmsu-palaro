const VARIANT_META = {
  gold: {
    label: 'Gold medal',
    ribbonLeft: '#dc2626',
    ribbonRight: '#991b1b',
    rim: '#b45309',
    face: '#fbbf24',
    inner: '#fde68a',
    text: '#78350f',
    rank: '1',
  },
  silver: {
    label: 'Silver medal',
    ribbonLeft: '#475569',
    ribbonRight: '#334155',
    rim: '#64748b',
    face: '#e2e8f0',
    inner: '#f8fafc',
    text: '#334155',
    rank: '2',
  },
  bronze: {
    label: 'Bronze medal',
    ribbonLeft: '#9a3412',
    ribbonRight: '#7c2d12',
    rim: '#9a3412',
    face: '#fb923c',
    inner: '#fed7aa',
    text: '#7c2d12',
    rank: '3',
  },
};

/**
 * Accessible Gold, Silver, or Bronze medal icon with rank numeral for non-color differentiation.
 */
export default function MedalIcon({ variant = 'gold', className = 'w-5 h-5', label }) {
  const meta = VARIANT_META[variant] || VARIANT_META.gold;
  const accessibleLabel = label || meta.label;

  return (
    <span className="inline-flex items-center justify-center shrink-0" title={accessibleLabel}>
      <svg
        viewBox="0 0 24 24"
        fill="none"
        className={className}
        aria-hidden="true"
      >
        <path d="M7 2h4l1.5 6.5h-3L7 2Z" fill={meta.ribbonLeft} />
        <path d="M17 2h-4l-1.5 6.5h3L17 2Z" fill={meta.ribbonRight} />
        <circle cx="12" cy="14.5" r="7" fill={meta.face} stroke={meta.rim} strokeWidth="1.5" />
        <circle cx="12" cy="14.5" r="4.6" fill={meta.inner} stroke={meta.rim} strokeWidth="0.75" strokeOpacity="0.45" />
        <text
          x="12"
          y="16.8"
          textAnchor="middle"
          fontSize="7"
          fontWeight="800"
          fontFamily="ui-sans-serif, system-ui, sans-serif"
          fill={meta.text}
        >
          {meta.rank}
        </text>
      </svg>
      <span className="sr-only">{accessibleLabel}</span>
    </span>
  );
}
