import { NextRequest, NextResponse } from 'next/server'
import { searchMfSchemes } from '../../../../lib/mfMarketData'

export async function GET(request: NextRequest) {
  const q = request.nextUrl.searchParams.get('q') || ''
  const trimmed = q.trim()
  const isNumeric = /^\d+$/.test(trimmed)
  const minLen = isNumeric ? 5 : 2
  if (trimmed.length < minLen) {
    return NextResponse.json([])
  }
  const results = await searchMfSchemes(trimmed)
  return NextResponse.json(results)
}
