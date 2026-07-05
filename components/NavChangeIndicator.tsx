import { getNavChange, navChangeColor } from '../lib/mfValue'

type Props = {
  avgNav: number
  currentNav: number
  compact?: boolean
}

export default function NavChangeIndicator({ avgNav, currentNav, compact }: Props) {
  const change = getNavChange(avgNav, currentNav)
  if (!change) return null

  const symbol = change.direction === 'up' ? '▲' : change.direction === 'down' ? '▼' : '—'

  return (
    <span
      title={`Avg NAV ₹${avgNav} → Current ₹${currentNav}`}
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        gap: 4,
        fontSize: compact ? 11 : 12,
        fontWeight: 700,
        color: navChangeColor(change.direction),
        whiteSpace: 'nowrap',
        flexShrink: 0,
      }}
    >
      <span aria-hidden>{symbol}</span>
      {change.label}
    </span>
  )
}
