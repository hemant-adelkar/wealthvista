import { NextResponse } from 'next/server'
import { getMockMfCentralHoldings, isMockMode, verifyMockMfCentralOtp } from '@/lib/import/mfCentralMock'
import { mapRawHoldings } from '@/lib/import/mfCentralMapper'
import type { MfCentralSyncResponse } from '@/lib/import/mfCentralTypes'

export async function POST(request: Request) {
  try {
    const body = await request.json()
    const otp = String(body.otp || '').trim()

    if (!otp) {
      return NextResponse.json({ error: 'OTP is required' }, { status: 400 })
    }

    if (isMockMode()) {
      if (!verifyMockMfCentralOtp(otp)) {
        return NextResponse.json({ error: 'Enter a valid 6-digit OTP' }, { status: 400 })
      }
      const raw = getMockMfCentralHoldings()
      const holdings = await mapRawHoldings(raw)
      const response: MfCentralSyncResponse = { mode: 'mock', holdings }
      return NextResponse.json(response)
    }

    // Live mode: wire MF Central / Setu API when credentials are configured
    const apiUrl = process.env.MF_CENTRAL_API_URL
    const apiKey = process.env.MF_CENTRAL_API_KEY
    if (!apiUrl || !apiKey) {
      return NextResponse.json(
        { error: 'MF Central live mode requires MF_CENTRAL_API_URL and MF_CENTRAL_API_KEY' },
        { status: 503 },
      )
    }

    const pan = String(body.pan || '')
    const mobile = String(body.mobile || '')
    const liveRes = await fetch(`${apiUrl}/holdings`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({ pan, mobile, otp }),
    })

    if (!liveRes.ok) {
      const err = await liveRes.text()
      return NextResponse.json({ error: err || 'MF Central fetch failed' }, { status: 502 })
    }

    const liveData = await liveRes.json()
    const raw = Array.isArray(liveData.holdings) ? liveData.holdings : liveData
    const holdings = await mapRawHoldings(raw)
    const response: MfCentralSyncResponse = { mode: 'live', holdings }
    return NextResponse.json(response)
  } catch (e) {
    const message = e instanceof Error ? e.message : 'Import sync failed'
    return NextResponse.json({ error: message }, { status: 500 })
  }
}
