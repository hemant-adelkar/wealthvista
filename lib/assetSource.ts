import type { CSSProperties } from 'react'

export const ASSET_SOURCES = {
  manual: 'manual',
  mfCentral: 'mf_central',
  accountAggregator: 'account_aggregator',
  epfo: 'epfo',
} as const

export type AssetSource = (typeof ASSET_SOURCES)[keyof typeof ASSET_SOURCES]

export const SOURCE_LABELS: Record<string, string> = {
  manual: 'Manual',
  mf_central: 'MF Central',
  account_aggregator: 'Synced',
  epfo: 'EPFO',
}

export function sourceBadgeStyle(source: string | null | undefined): CSSProperties {
  if (!source || source === 'manual') {
    return {
      fontSize: 10,
      fontWeight: 600,
      color: '#6B7280',
      background: 'rgba(255,255,255,0.05)',
      border: '1px solid rgba(255,255,255,0.08)',
      borderRadius: 6,
      padding: '2px 8px',
    }
  }
  return {
    fontSize: 10,
    fontWeight: 600,
    color: '#00D4AA',
    background: 'rgba(0,212,170,0.1)',
    border: '1px solid rgba(0,212,170,0.25)',
    borderRadius: 6,
    padding: '2px 8px',
  }
}
