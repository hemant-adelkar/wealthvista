import { NextRequest, NextResponse } from 'next/server'
import { searchIndianStocks } from '../../../../lib/stockMarketData'

export async function GET(request: NextRequest) {
  const q = request.nextUrl.searchParams.get('q') || ''
  if (q.trim().length < 2) {
    return NextResponse.json([])
  }
  try {
    const results = await searchIndianStocks(q.trim())
    return NextResponse.json(results)
  } catch {
    return NextResponse.json({ error: 'Stock search unavailable' }, { status: 502 })
  }
}
