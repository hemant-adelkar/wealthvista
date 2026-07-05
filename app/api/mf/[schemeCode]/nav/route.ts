import { NextRequest, NextResponse } from 'next/server'
import { fetchMfNavHistory, filterNavByLookback } from '../../../../../lib/mfMarketData'

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ schemeCode: string }> },
) {
  const { schemeCode } = await params
  const code = Number(schemeCode)
  if (!code) {
    return NextResponse.json({ error: 'Invalid scheme code' }, { status: 400 })
  }

  const years = Number(request.nextUrl.searchParams.get('years') || 5)

  try {
    const { navSeries, meta } = await fetchMfNavHistory(code)
    const window = filterNavByLookback(navSeries, years)
    return NextResponse.json({
      meta,
      navSeries: window,
      totalPoints: navSeries.length,
    })
  } catch {
    return NextResponse.json({ error: 'NAV data unavailable' }, { status: 502 })
  }
}
