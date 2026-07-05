import { NextResponse } from 'next/server'
import { fetchLatestNav, fetchMfBySchemeCode } from '../../../../../lib/mfMarketData'

export const dynamic = 'force-dynamic'

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ schemeCode: string }> },
) {
  const { schemeCode } = await params
  const code = Number(schemeCode)
  if (!code) {
    return NextResponse.json({ error: 'Invalid scheme code' }, { status: 400 })
  }

  try {
    const [quote, scheme] = await Promise.all([
      fetchLatestNav(code),
      fetchMfBySchemeCode(code),
    ])
    if (!quote || !scheme) {
      return NextResponse.json({ error: 'Scheme not found' }, { status: 404 })
    }
    return NextResponse.json({
      schemeCode: code,
      schemeName: scheme.schemeName,
      nav: quote.nav,
      navDate: quote.navDate,
    }, {
      headers: { 'Cache-Control': 'no-store, max-age=0' },
    })
  } catch {
    return NextResponse.json({ error: 'Latest NAV unavailable' }, { status: 502 })
  }
}
