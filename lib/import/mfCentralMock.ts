import type { MfCentralRawHolding } from './mfCentralTypes'

/** Sample holdings for dev when MF Central API is not configured */
export function getMockMfCentralHoldings(): MfCentralRawHolding[] {
  return [
    {
      folio: '12345678/91',
      schemeName: 'ICICI Prudential Liquid Fund - Direct Plan - Growth',
      isin: 'INF109K01VQ1',
      amfiCode: 120197,
      units: 1250.432,
      nav: 384.52,
      value: 480812,
      monthlySip: 0,
      registrar: 'CAMS',
    },
    {
      folio: '87654321/42',
      schemeName: 'Parag Parikh Flexi Cap Fund - Direct Plan - Growth',
      isin: 'INF879O01027',
      amfiCode: 122639,
      units: 892.15,
      nav: 82.45,
      value: 73558,
      monthlySip: 10000,
      registrar: 'CAMS',
    },
    {
      folio: '11223344/55',
      schemeName: 'HDFC Index Fund Nifty 50 Plan - Direct Plan',
      isin: 'INF179K01VK2',
      units: 450.0,
      nav: 215.3,
      value: 96885,
      monthlySip: 5000,
      registrar: 'CAMS',
    },
  ]
}

/** In mock mode any 6-digit OTP succeeds */
export function verifyMockMfCentralOtp(otp: string): boolean {
  return /^\d{6}$/.test(otp.trim())
}

export function isMockMode(): boolean {
  return process.env.MF_CENTRAL_MODE !== 'live'
}
