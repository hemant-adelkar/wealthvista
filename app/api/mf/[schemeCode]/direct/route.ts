import { NextResponse } from 'next/server'
import {
  fetchLatestNav,
  fetchMfBySchemeCode,
  findDirectGrowthVariant,
  isDirectGrowthScheme,
  isRegularPlanScheme,
} from '../../../../../lib/mfMarketData'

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
    const scheme = await fetchMfBySchemeCode(code)
    if (!scheme) {
      return NextResponse.json({ error: 'Scheme not found' }, { status: 404 })
    }

    if (isDirectGrowthScheme(scheme.schemeName)) {
      const quote = await fetchLatestNav(code)
      return NextResponse.json({
        current: scheme,
        direct: scheme,
        alreadyDirect: true,
        nav: quote?.nav ?? null,
        navDate: quote?.navDate ?? null,
      })
    }

    const direct = await findDirectGrowthVariant(scheme.schemeName)
    if (!direct) {
      return NextResponse.json({
        current: scheme,
        direct: null,
        isRegular: isRegularPlanScheme(scheme.schemeName),
        message: 'No Direct Growth variant found for this fund',
      })
    }

    const quote = await fetchLatestNav(direct.schemeCode)
    return NextResponse.json({
      current: scheme,
      direct,
      isRegular: isRegularPlanScheme(scheme.schemeName),
      nav: quote?.nav ?? null,
      navDate: quote?.navDate ?? null,
    })
  } catch {
    return NextResponse.json({ error: 'Direct plan lookup failed' }, { status: 502 })
  }
}
