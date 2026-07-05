import { NextRequest, NextResponse } from 'next/server'
import { fetchStockQuoteDetails } from '../../../../lib/stockMarketData'

export async function GET(request: NextRequest) {
  const symbol = request.nextUrl.searchParams.get('symbol') || ''
  if (!symbol.trim()) {
    return NextResponse.json({ error: 'Symbol required' }, { status: 400 })
  }
  try {
    const data = await fetchStockQuoteDetails(symbol.trim())
    if (!data) {
      return NextResponse.json({ error: 'Quote not found' }, { status: 404 })
    }
    return NextResponse.json({ symbol: data.symbol, price: data.price })
  } catch {
    return NextResponse.json({ error: 'Quote unavailable' }, { status: 502 })
  }
}
