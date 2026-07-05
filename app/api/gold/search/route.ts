import { NextRequest, NextResponse } from 'next/server'
import { searchGoldListings } from '../../../../lib/goldMarketData'

export async function GET(request: NextRequest) {
  const q = request.nextUrl.searchParams.get('q') || ''
  try {
    const results = await searchGoldListings(q.trim())
    return NextResponse.json(results)
  } catch {
    return NextResponse.json({ error: 'Gold search unavailable' }, { status: 502 })
  }
}
