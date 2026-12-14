interface RankMedalProps {
  rank: number;
  tied?: boolean;
}

const MEDAL_COLORS = {
  1: { fill: '#fde68a', edge: '#b7790a', ink: '#713f12', ribbon: '#d97706' },
  2: { fill: '#e2e8f0', edge: '#64748b', ink: '#334155', ribbon: '#94a3b8' },
  3: { fill: '#fed7aa', edge: '#b45309', ink: '#7c2d12', ribbon: '#c26a30' },
} as const;

/** Inline SVG stays sharp in PNG exports without downloading an image asset. */
export function RankMedal({ rank, tied = false }: RankMedalProps) {
  const label = `${tied ? 'Đồng hạng' : 'Hạng'} ${rank} theo thu trận thua`;
  if (rank > 3) return <span className="rank-number" aria-label={label}>#{rank}</span>;

  const colors = MEDAL_COLORS[rank as keyof typeof MEDAL_COLORS];

  return (
    <svg className={`rank-medal rank-medal--${rank}`} xmlns="http://www.w3.org/2000/svg" viewBox="0 0 40 48" width="36" height="44" role="img" aria-label={label}>
      <title>{label}</title>
      <path d="M10 26 6 45l10-4 5 5 3-19M30 26l4 19-10-4-5 5-3-19" fill={colors.ribbon} />
      <circle cx="20" cy="19" r="16" fill={colors.fill} stroke={colors.edge} strokeWidth="2" />
      <circle cx="20" cy="19" r="12" fill="none" stroke={colors.edge} strokeWidth="1" />
      <text x="20" y="25" textAnchor="middle" fontSize="18" fontWeight="800" fill={colors.ink}>{rank}</text>
    </svg>
  );
}
