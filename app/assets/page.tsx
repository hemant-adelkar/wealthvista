'use client'
import { useState, useEffect, useRef } from 'react'
import { supabase } from '../../lib/supabase'
import MfSchemeSearch from '../../components/MfSchemeSearch'
import AppNav from '../../components/AppNav'
import MfCentralImportWizard from '../../components/MfCentralImportWizard'
import NavChangeIndicator from '../../components/NavChangeIndicator'
import MfPnLDisplay from '../../components/MfPnLDisplay'
import StockHoldingsForm, { isStockHoldingsType, withAutoAssetValue } from '../../components/StockHoldingsForm'
import EsopHoldingsForm, { isEsopHoldingsType, withAutoEsopValue } from '../../components/EsopHoldingsForm'
import { computeEsopMetrics, esopInputFromRecord } from '../../lib/esopAsset'
import GoldHoldingsForm from '../../components/GoldHoldingsForm'
import PropertyHoldingsForm, { isPropertyHoldingsType } from '../../components/PropertyHoldingsForm'
import { isPhysicalGoldSymbol } from '../../lib/goldMarketData'
import { isPropertyAssetType, propertyInputFromRecord } from '../../lib/propertyAsset'
import PropertyPnLPanel from '../../components/PropertyPnLPanel'
import { SOURCE_LABELS, sourceBadgeStyle } from '../../lib/assetSource'
import { computeMfMarketValue, computeMfInvested, hasBrokerCostBasis, preserveBrokerFormValues } from '../../lib/mfValue'
import {
  resolveBrokerInvested,
  resolveBrokerCurrent,
  embedBrokerInNotes,
  stripBrokerFromNotes,
  brokerCurrentFromPnL,
} from '../../lib/brokerValues'
import LicHoldingsForm, { isLicAssetType } from '../../components/LicHoldingsForm'
import { computeLicMetrics, licInputFromRecord, withAutoLicValue, licInputFromForm, computeLicInvested, computeLicCurrentValue } from '../../lib/licAsset'
import { formatPct } from '../../lib/propertyAsset'
import { getAssetGoalLabels, type GoalAllocation } from '../../lib/goalProgress'

const ASSET_TYPES = ['Bank Account','Fixed Deposit','Mutual Fund','Stocks','ETF','Gold','Home','EPF','PPF','NPS','LIC','ESOP','RSU','Crypto','Other']
const LIABILITY_TYPES = ['Home Loan','Car Loan','Personal Loan','Credit Card','Education Loan','Other']
const MF_MODES = [
  { value: 'lump_sum', label: 'One-time (Lump Sum)' },
  { value: 'sip', label: 'Monthly SIP' },
  { value: 'both', label: 'Lump Sum + SIP' },
] as const

function brokerPnLCurrentValue(item: any): number | undefined {
  const current = resolveBrokerCurrent(item)
  return current > 0 ? current : undefined
}

function brokerPnLInvested(item: any): number | undefined {
  const invested = resolveBrokerInvested(item)
  return invested > 0 ? invested : undefined
}

function withAutoMfValue(form: any): any {
  if (form.type !== 'Mutual Fund' || form.value_is_manual || hasBrokerCostBasis(form)) return form
  const units = Number(form.units || 0)
  const nav = Number(form.nav || 0)
  if (units > 0 && nav > 0) {
    return { ...form, value: String(computeMfMarketValue(units, nav)) }
  }
  return form
}

function inferMfMode(asset: any): 'lump_sum' | 'sip' | 'both' {
  const stored = asset.mf_mode
  if (stored === 'lump_sum' || stored === 'sip' || stored === 'both') return stored
  const hasPosition = Number(asset.units || 0) > 0 || Number(asset.avg_nav || 0) > 0
  const hasSip = Number(asset.monthly_sip || 0) > 0
  if (hasSip) return 'sip'
  if (hasPosition) return 'lump_sum'
  return 'lump_sum'
}

function assetToForm(asset: any) {
  const type = asset.type === 'SIP' ? 'Mutual Fund' : asset.type
  const isStock = isStockHoldingsType(type)
  const isEsop = isEsopHoldingsType(type)
  const isGold = type === 'Gold'
  let nav = asset.nav || ''
  if ((isStock || isEsop) && !nav && Number(asset.quantity) > 0 && Number(asset.value) > 0) {
    nav = String(Number(asset.value) / Number(asset.quantity))
  }
  if (isGold && !nav) {
    const isPhysical = isPhysicalGoldSymbol(asset.stock_symbol)
    const qty = isPhysical ? Number(asset.grams || 0) : Number(asset.quantity || 0)
    if (qty > 0 && Number(asset.value) > 0) {
      nav = String(Number(asset.value) / qty)
    }
  }
  const brokerInvested = resolveBrokerInvested(asset)
  const brokerCurrent = resolveBrokerCurrent(asset)
  const userNotes = stripBrokerFromNotes(asset.notes)
  return {
    name: asset.name,
    type,
    value: String(asset.value ?? ''),
    notes: userNotes,
    broker_pnl: brokerInvested > 0 && brokerCurrent > 0
      ? String(brokerCurrent - brokerInvested)
      : '',
    mf_mode: type === 'Mutual Fund' ? inferMfMode(asset) : 'lump_sum',
    monthly_sip: asset.monthly_sip || '',
    units: asset.units || '',
    nav: (isStock || isEsop || isGold) ? nav : (asset.nav || ''),
    avg_nav: asset.avg_nav || '',
    value_is_manual: Boolean(asset.value_is_manual) || brokerInvested > 0,
    quantity: asset.quantity || '',
    buy_price: asset.buy_price || '',
    total_invested: brokerInvested > 0
      ? String(brokerInvested)
      : (asset.total_invested != null && asset.total_invested !== ''
        ? String(asset.total_invested)
        : (type === 'Mutual Fund' && asset.buy_price ? String(asset.buy_price) : '')),
    employer_contribution: asset.employer_contribution || '',
    yearly_contribution: asset.yearly_contribution || '',
    interest_rate: asset.interest_rate || '',
    maturity_date: asset.maturity_date ? String(asset.maturity_date).split('T')[0] : '',
    purchase_price: asset.purchase_price || '',
    purchase_date: asset.purchase_date ? String(asset.purchase_date).split('T')[0] : '',
    loan_amount: asset.loan_amount || '',
    loan_outstanding: asset.loan_outstanding != null && asset.loan_outstanding !== '' ? asset.loan_outstanding : '',
    emi_paid_total: asset.emi_paid_total || '',
    acquisition_costs_total: asset.acquisition_costs_total || '',
    maintenance_paid_total: asset.maintenance_paid_total || '',
    rent_received_total: asset.rent_received_total || '',
    premium_frequency: asset.premium_frequency || 'quarterly',
    premium_amount: asset.premium_amount || asset.quarterly_contribution || '',
    sum_assured: asset.sum_assured || '',
    policy_term_years: asset.policy_term_years || '',
    premium_payment_term_years: asset.premium_payment_term_years || '',
    grams: asset.grams || '',
    scheme_code: asset.scheme_code || null,
    scheme_name: asset.scheme_name || '',
    nav_date: '',
    stock_symbol: asset.stock_symbol || null,
  }
}

function emptyAssetForm() {
  return {
    name: '', type: 'Bank Account', value: '', notes: '', broker_pnl: '', mf_mode: 'lump_sum',
    scheme_code: null as number | null, scheme_name: '', nav_date: '',
    units: '', nav: '', avg_nav: '', value_is_manual: false,
    quantity: '', buy_price: '', total_invested: '', stock_symbol: null as string | null,
    purchase_price: '',
    purchase_date: '',
    loan_amount: '',
    loan_outstanding: '',
    emi_paid_total: '',
    acquisition_costs_total: '',
    maintenance_paid_total: '',
    rent_received_total: '',
    premium_frequency: 'quarterly',
    premium_amount: '',
    sum_assured: '',
    policy_term_years: '',
    premium_payment_term_years: '',
  }
}

function emptyLiabForm() {
  return { name: '', type: 'Home Loan', amount: '', interest_rate: '', notes: '' }
}

function buildAssetPayload(form: any) {
  const isMF = form.type === 'Mutual Fund'
  const isStock = isStockHoldingsType(form.type)
  const isEsop = isEsopHoldingsType(form.type)
  const isGold = form.type === 'Gold'
  const isLic = isLicAssetType(form.type)
  const isPhysicalGold = isGold && isPhysicalGoldSymbol(form.stock_symbol)
  const mfMode = form.mf_mode || 'lump_sum'
  const units = isMF ? Number(form.units || 0) : 0
  const mfCurrentNav = isMF ? Number(form.nav || 0) : 0
  const avgNav = isMF ? Number(form.avg_nav || 0) : 0
  const quantity = isStock ? Number(form.quantity || 0) : (isGold && !isPhysicalGold ? Number(form.quantity || 0) : Number(form.quantity || 0))
  const buyPrice = (isStock || isGold) ? Number(form.buy_price || 0) : Number(form.buy_price || 0)
  const stockCurrentPrice = isStock ? Number(form.nav || 0) : 0
  const esopCurrentPrice = isEsop ? Number(form.nav || 0) : 0
  const goldCurrentPrice = isGold ? Number(form.nav || 0) : 0
  const grams = isGold ? Number(form.grams || 0) : Number(form.grams || 0)

  let value = Number(form.value)
  if (isMF && !form.value_is_manual && !Number(form.total_invested || 0)) {
    const auto = computeMfMarketValue(units, mfCurrentNav)
    if (auto > 0) value = auto
  } else if (isStock && !form.value_is_manual && !Number(form.total_invested || 0)) {
    const auto = computeMfMarketValue(quantity, stockCurrentPrice)
    if (auto > 0) value = auto
  } else if (isEsop && !form.value_is_manual && !Number(form.total_invested || 0)) {
    const auto = computeMfMarketValue(quantity, esopCurrentPrice)
    if (auto > 0) value = auto
  } else if (isGold && !form.value_is_manual) {
    const qty = isPhysicalGold ? grams : quantity
    const auto = computeMfMarketValue(qty, goldCurrentPrice)
    if (auto > 0) value = auto
  }

  const brokerInvested = Number(form.total_invested || 0)
  const brokerCurrent = Number(form.value || 0)

  let licInvested = 0
  let licValue = 0
  if (isLic) {
    const licInput = licInputFromForm(form)
    licInvested = computeLicInvested(licInput)
    licValue = computeLicCurrentValue(licInput)
  }

  return {
    name: form.name,
    type: form.type,
    value: isLic ? licValue : value,
    notes: (isMF || isStock || isEsop) && brokerInvested > 0 && brokerCurrent > 0
      ? embedBrokerInNotes(form.notes, brokerInvested, brokerCurrent)
      : (form.notes || ''),
    monthly_sip: isMF
      ? (mfMode === 'sip' || mfMode === 'both' ? Number(form.monthly_sip || 0) : 0)
      : Number(form.monthly_sip || 0),
    units,
    nav: isStock ? stockCurrentPrice : isEsop ? esopCurrentPrice : isGold ? goldCurrentPrice : mfCurrentNav,
    avg_nav: avgNav,
    value_is_manual: (isMF || isStock || isEsop || isGold)
      ? (Boolean(form.value_is_manual) || Number(form.total_invested || 0) > 0)
      : false,
    quantity: isStock ? quantity : (isGold && !isPhysicalGold ? quantity : Number(form.quantity || 0)),
    buy_price: (isStock || isEsop || isGold) ? buyPrice : Number(form.buy_price || 0),
    total_invested: isLic ? licInvested : ((isMF || isStock || isEsop) ? Number(form.total_invested || 0) : 0),
    employer_contribution: Number(form.employer_contribution || 0),
    yearly_contribution: Number(form.yearly_contribution || 0),
    interest_rate: Number(form.interest_rate || 0),
    maturity_date: form.maturity_date || null,
    purchase_price: Number(form.purchase_price || 0),
    purchase_date: form.purchase_date || null,
    loan_amount: Number(form.loan_amount || 0),
    loan_outstanding: form.loan_outstanding === '' || form.loan_outstanding == null
      ? null
      : Number(form.loan_outstanding),
    emi_paid_total: Number(form.emi_paid_total || 0),
    acquisition_costs_total: Number(form.acquisition_costs_total || 0),
    maintenance_paid_total: Number(form.maintenance_paid_total || 0),
    rent_received_total: Number(form.rent_received_total || 0),
    premium_frequency: isLic ? (form.premium_frequency || 'quarterly') : null,
    premium_amount: isLic ? Number(form.premium_amount || 0) : 0,
    sum_assured: isLic ? Number(form.sum_assured || 0) : 0,
    policy_term_years: isLic && form.policy_term_years ? Number(form.policy_term_years) : null,
    premium_payment_term_years: isLic && form.premium_payment_term_years
      ? Number(form.premium_payment_term_years)
      : null,
    grams: isGold ? grams : Number(form.grams || 0),
    scheme_code: isMF ? (form.scheme_code ? Number(form.scheme_code) : null) : null,
    scheme_name: isMF ? (form.scheme_name || null) : null,
    mf_mode: isMF ? mfMode : null,
    stock_symbol: (isStock || isGold) ? (form.stock_symbol || null) : null,
  }
}

function getExtraFields(type: string) {
  switch(type) {
    case 'Mutual Fund':
      return []
    case 'Stocks': case 'ETF':
      return []
    case 'ESOP': case 'RSU':
      return []
    case 'EPF': case 'NPS':
      return [
        { key: 'monthly_sip', label: 'Your Monthly Contribution (₹)', placeholder: '2500' },
        { key: 'employer_contribution', label: 'Employer Contribution (₹)', placeholder: '2500' },
      ]
    case 'PPF':
      return [{ key: 'yearly_contribution', label: 'Yearly Contribution (₹)', placeholder: '150000' }]
    case 'Fixed Deposit':
      return [
        { key: 'interest_rate', label: 'Interest Rate (%)', placeholder: '7.5' },
        { key: 'maturity_date', label: 'Maturity Date', placeholder: '', type: 'date' },
      ]
    case 'Gold':
      return []
    case 'Home':
      return []
    case 'Real Estate':
      return []
    default:
      return []
  }
}

function assetDisplayValue(asset: any): number {
  if (isLicAssetType(asset.type)) {
    const metrics = computeLicMetrics(licInputFromRecord(asset))
    if (metrics && metrics.currentValue > 0) return metrics.currentValue
  }
  return Number(asset.value || 0)
}

export default function Assets() {
  const [user, setUser] = useState<any>(null)
  const [assets, setAssets] = useState<any[]>([])
  const [liabilities, setLiabilities] = useState<any[]>([])
  const [tab, setTab] = useState<'assets'|'liabilities'>('assets')
  const [showForm, setShowForm] = useState(false)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [saveError, setSaveError] = useState<string | null>(null)
  const [showImportModal, setShowImportModal] = useState(false)
  const [form, setForm] = useState<any>(emptyAssetForm())
  const [liabForm, setLiabForm] = useState<any>(emptyLiabForm())
  const [goals, setGoals] = useState<any[]>([])
  const [goalAllocations, setGoalAllocations] = useState<GoalAllocation[]>([])
  const formPanelRef = useRef<HTMLDivElement>(null)
  const mfNavSyncedRef = useRef(false)

  async function syncLinkedMfNavs(assetList: any[]) {
    const linked = assetList.filter(a =>
      (a.type === 'Mutual Fund' || a.type === 'SIP') && a.scheme_code,
    )
    if (linked.length === 0) return assetList

    const updates = await Promise.all(linked.map(async (asset) => {
      try {
        const res = await fetch(`/api/mf/${asset.scheme_code}/latest`, { cache: 'no-store' })
        if (!res.ok) return null
        const data = await res.json()
        const nav = Number(data.nav)
        if (!nav || nav <= 0) return null
        const brokerMode = hasBrokerCostBasis(asset) || Boolean(asset.value_is_manual)
        const next: Record<string, unknown> = { id: asset.id, nav }
        if (brokerMode) {
          next.value_is_manual = true
        } else if (Number(asset.units) > 0) {
          next.value = computeMfMarketValue(Number(asset.units), nav)
        }
        return next
      } catch {
        return null
      }
    }))

    const applied = updates.filter(Boolean) as { id: string; nav: number; value?: number; value_is_manual?: boolean }[]
    if (applied.length === 0) return assetList

    await Promise.all(applied.map(u => {
      const payload: Record<string, unknown> = { nav: u.nav }
      if (u.value != null) payload.value = u.value
      if (u.value_is_manual) payload.value_is_manual = true
      return supabase.from('assets').update(payload).eq('id', u.id)
    }))

    return assetList.map(a => {
      const u = applied.find(x => x.id === a.id)
      if (!u) return a
      return {
        ...a,
        nav: u.nav,
        value: u.value ?? a.value,
        value_is_manual: u.value_is_manual ?? a.value_is_manual,
      }
    })
  }

  useEffect(() => {
    if (!user || loading || mfNavSyncedRef.current || assets.length === 0) return
    mfNavSyncedRef.current = true
    syncLinkedMfNavs(assets).then(next => {
      if (next !== assets) setAssets(next)
    })
  }, [user, loading, assets])

  useEffect(() => {
    if (!showForm || !formPanelRef.current) return
    const navOffset = 80
    requestAnimationFrame(() => {
      const el = formPanelRef.current
      if (!el) return
      const top = el.getBoundingClientRect().top + window.scrollY - navOffset
      window.scrollTo({ top: Math.max(0, top), behavior: 'smooth' })
    })
  }, [showForm, editingId])

  async function reloadAssets() {
    if (!user) return
    const { data } = await supabase
      .from('assets')
      .select('*')
      .eq('user_id', user.id)
      .order('created_at', { ascending: false })
    setAssets(data || [])
  }

  useEffect(() => {
    async function load() {
      const { data: { user } } = await supabase.auth.getUser()
      if (!user) { window.location.href = '/'; return }
      setUser(user)
      const [a, l, g, ga] = await Promise.all([
        supabase.from('assets').select('*').eq('user_id', user.id).order('created_at', { ascending: false }),
        supabase.from('liabilities').select('*').eq('user_id', user.id).order('created_at', { ascending: false }),
        supabase.from('goals').select('id, name, category').eq('user_id', user.id),
        supabase.from('goal_asset_allocations').select('*').eq('user_id', user.id),
      ])
      setAssets(a.data || [])
      setLiabilities(l.data || [])
      setGoals(g.data || [])
      setGoalAllocations(ga.data || [])
      setLoading(false)
    }
    load()
  }, [])

  function handleTypeChange(type: string) {
    setForm({
      name: form.name,
      type,
      value: form.value,
      notes: form.notes,
      mf_mode: type === 'Mutual Fund' ? 'lump_sum' : undefined,
      scheme_code: type === 'Mutual Fund' ? form.scheme_code : null,
      scheme_name: type === 'Mutual Fund' ? form.scheme_name : '',
      stock_symbol: isStockHoldingsType(type) ? form.stock_symbol : (type === 'Gold' ? form.stock_symbol : null),
    })
  }

  function displayAssetType(type: string) {
    if (type === 'SIP') return 'Mutual Fund'
    if (type === 'Real Estate') return 'Home'
    return type
  }

  function closeForm() {
    setShowForm(false)
    setEditingId(null)
    setSaveError(null)
    setForm(emptyAssetForm())
    setLiabForm(emptyLiabForm())
  }

  function openAddForm() {
    setEditingId(null)
    setForm(emptyAssetForm())
    setLiabForm(emptyLiabForm())
    setShowForm(true)
  }

  function applyLatestMfNav(data: { nav?: number | string; navDate?: string } | null) {
    if (!data?.nav) return
    setForm((f: any) => {
      const next = {
        ...f,
        nav: String(data.nav),
        nav_date: data.navDate || '',
      }
      if (hasBrokerCostBasis(f)) return next
      return withAutoAssetValue(next)
    })
  }

  function refreshMfNav(schemeCode: number) {
    return fetch(`/api/mf/${schemeCode}/latest`, { cache: 'no-store' })
      .then(res => res.ok ? res.json() : null)
      .then(applyLatestMfNav)
      .catch(() => {})
  }

  function openEditAsset(item: any) {
    setTab('assets')
    setEditingId(item.id)
    const nextForm = isLicAssetType(item.type) ? withAutoLicValue(assetToForm(item)) : assetToForm(item)
    setForm(nextForm)
    setShowForm(true)
    if (item.scheme_code) {
      refreshMfNav(Number(item.scheme_code))
    }
    if (item.stock_symbol) {
      const quoteUrl = (item.type === 'Gold')
        ? `/api/gold/quote?symbol=${encodeURIComponent(item.stock_symbol)}`
        : `/api/stocks/quote?symbol=${encodeURIComponent(item.stock_symbol)}`
      fetch(quoteUrl)
        .then(res => res.ok ? res.json() : null)
        .then(data => {
          if (data?.price) {
            setForm((f: any) => {
              const next = { ...f, nav: String(data.price) }
              if (hasBrokerCostBasis(f)) return next
              return withAutoAssetValue(next)
            })
          }
        })
        .catch(() => {})
    }
  }

  function openEditLiability(item: any) {
    setTab('liabilities')
    setEditingId(item.id)
    setLiabForm({
      name: item.name,
      type: item.type,
      amount: String(item.amount ?? ''),
      interest_rate: item.interest_rate || '',
      notes: item.notes || '',
    })
    setShowForm(true)
  }

  async function saveAsset() {
    setSaveError(null)
    let formToSave = preserveBrokerFormValues(form) as typeof form
    const invested = Number(formToSave.total_invested || 0)

    if (invested > 0 && formToSave.broker_pnl !== '' && formToSave.broker_pnl != null) {
      const brokerPnl = Number(formToSave.broker_pnl)
      if (!Number.isNaN(brokerPnl)) {
        const derived = brokerCurrentFromPnL(invested, brokerPnl)
        formToSave = {
          ...formToSave,
          value: String(derived),
          value_is_manual: true,
        }
      }
    }
    if (isLicAssetType(formToSave.type)) {
      formToSave = withAutoLicValue(formToSave)
    }
    if (form.type === 'Mutual Fund' && form.scheme_code) {
      try {
        const res = await fetch(`/api/mf/${form.scheme_code}/latest`, { cache: 'no-store' })
        if (res.ok) {
          const data = await res.json()
          if (data.nav) {
            const next = {
              ...formToSave,
              nav: String(data.nav),
              nav_date: data.navDate || form.nav_date || '',
            }
            formToSave = hasBrokerCostBasis(formToSave)
              ? next as typeof form
              : withAutoAssetValue(next) as typeof form
            setForm(formToSave)
          }
        }
      } catch { /* use existing nav */ }
    }

    const payloadForm = hasBrokerCostBasis(formToSave)
      ? formToSave
      : isLicAssetType(formToSave.type)
        ? withAutoLicValue(formToSave)
        : withAutoAssetValue(formToSave)
    if (!payloadForm.name) {
      setSaveError('Please enter a name.')
      return
    }
    const effectiveValue = hasBrokerCostBasis(formToSave)
      ? formToSave.value
      : isLicAssetType(formToSave.type)
        ? (withAutoLicValue(formToSave).value || formToSave.value)
        : (withAutoAssetValue(formToSave).value || formToSave.value)
    if (!effectiveValue) {
      setSaveError(hasBrokerCostBasis(formToSave)
        ? 'Enter P&L or Current Value from your broker app.'
        : isLicAssetType(formToSave.type)
          ? 'Enter premium amount and policy start date to auto-calculate value.'
          : 'Please enter a value.')
      return
    }
    setSaving(true)
    const payload = buildAssetPayload({
      ...payloadForm,
      value: effectiveValue,
      ...(hasBrokerCostBasis(formToSave) ? { value_is_manual: true } : {}),
    })
    let saved: any = null
    if (editingId) {
      const { data, error } = await supabase.from('assets').update(payload).eq('id', editingId).select()
      if (error) {
        console.error('Save asset failed:', error.message)
        setSaveError(error.message.includes('total_invested')
          ? 'Database missing total_invested column — run supabase/assets_total_invested.sql in Supabase.'
          : `Save failed: ${error.message}`)
        setSaving(false)
        return
      }
      if (data) {
        saved = data[0]
        const savedInvested = resolveBrokerInvested(data[0])
        if (invested > 0 && savedInvested <= 0) {
          setSaveError('Broker invested amount did not save. Run supabase/assets_total_invested.sql in Supabase SQL Editor, then try again.')
          setSaving(false)
          return
        }
        setAssets(assets.map(a => a.id === editingId ? data[0] : a))
      }
    } else {
      const { data, error } = await supabase.from('assets').insert({ ...payload, user_id: user.id, source: 'manual' }).select()
      if (error) {
        console.error('Save asset failed:', error.message)
        setSaveError(error.message.includes('total_invested')
          ? 'Database missing total_invested column — run supabase/assets_total_invested.sql in Supabase.'
          : `Save failed: ${error.message}`)
        setSaving(false)
        return
      }
      if (data) {
        saved = data[0]
        const savedInvested = resolveBrokerInvested(data[0])
        if (Number(formToSave.total_invested || 0) > 0 && savedInvested <= 0) {
          setSaveError('Broker invested amount did not save. Run supabase/assets_total_invested.sql in Supabase SQL Editor, then try again.')
          setSaving(false)
          return
        }
        setAssets([data[0], ...assets])
      }
    }
    closeForm()
    setSaving(false)
  }

  async function saveLiability() {
    if (!liabForm.name || !liabForm.amount) return
    setSaving(true)
    const payload = {
      name: liabForm.name,
      type: liabForm.type,
      amount: Number(liabForm.amount),
      interest_rate: Number(liabForm.interest_rate || 0),
      notes: liabForm.notes || '',
    }
    if (editingId) {
      const { data } = await supabase.from('liabilities').update(payload).eq('id', editingId).select()
      if (data) setLiabilities(liabilities.map(l => l.id === editingId ? data[0] : l))
    } else {
      const { data } = await supabase.from('liabilities').insert({ ...payload, user_id: user.id }).select()
      if (data) setLiabilities([data[0], ...liabilities])
    }
    closeForm()
    setSaving(false)
  }

  async function deleteAsset(id: string) {
    await supabase.from('assets').delete().eq('id', id)
    setAssets(assets.filter(a => a.id !== id))
  }

  async function deleteLiability(id: string) {
    await supabase.from('liabilities').delete().eq('id', id)
    setLiabilities(liabilities.filter(l => l.id !== id))
  }

  const fmt = (n: number) => '₹' + Number(n).toLocaleString('en-IN')
  const totalAssets = assets.reduce((s, a) => s + assetDisplayValue(a), 0)
  const totalLiabilities = liabilities.reduce((s, l) => s + Number(l.amount), 0)
  const extraFields = getExtraFields(form.type)
  const isMfForm = form.type === 'Mutual Fund'
  const isStockForm = isStockHoldingsType(form.type)
  const isEsopForm = isEsopHoldingsType(form.type)
  const isLicForm = isLicAssetType(form.type)
  const isGoldForm = form.type === 'Gold'
  const isPropertyForm = isPropertyHoldingsType(form.type)
  const isMarketForm = isStockForm || isEsopForm || isLicForm || isGoldForm || isPropertyForm
  const showMfLumpFields = isMfForm
  const canAutoMfValue = showMfLumpFields && Number(form.units || 0) > 0 && Number(form.nav || 0) > 0

  function patchForm(updates: Record<string, unknown>) {
    setForm((f: any) => withAutoAssetValue({ ...f, ...updates }))
  }

  function patchStockForm(updates: Record<string, unknown>) {
    setForm((f: any) => withAutoAssetValue({ ...f, ...updates }))
  }

  function patchEsopForm(updates: Record<string, unknown>) {
    setForm((f: any) => withAutoEsopValue({ ...f, ...updates }))
  }

  function patchLicForm(updates: Record<string, unknown>) {
    setForm((f: any) => withAutoLicValue({ ...f, ...updates }))
  }

  function patchGoldForm(updates: Record<string, unknown>) {
    setForm((f: any) => withAutoAssetValue({ ...f, ...updates }))
  }

  function getAssetSummary(a: any) {
    const parts = []
    const isMF = a.type === 'Mutual Fund' || a.type === 'SIP'
    if (a.monthly_sip > 0 && (isMF || a.type === 'EPF' || a.type === 'NPS')) {
      parts.push(isMF ? `SIP: ${fmt(a.monthly_sip)}/mo` : `${fmt(a.monthly_sip)}/mo`)
    }
    if (isMF && a.scheme_code) {
      parts.push('Market linked')
      if (a.scheme_name) {
        const plan = a.scheme_name.includes('Regular') ? 'Regular plan' : a.scheme_name.includes('Direct') ? 'Direct plan' : ''
        if (plan) parts.push(plan)
      }
    } else if (isMF) {
      parts.push('Not market linked')
    }
    if (isMF && a.units > 0) {
      const avg = Number(a.avg_nav || 0)
      const cur = Number(a.nav || 0)
      if (avg > 0 && cur > 0) {
        parts.push(`${a.units} units · Avg ₹${avg.toFixed(2)} → ₹${cur.toFixed(2)}`)
      } else if (cur > 0) {
        parts.push(`${a.units} units @ NAV ₹${Number(a.nav).toFixed(2)}`)
      } else {
        parts.push(`${a.units} units`)
      }
    }
    if (isStockHoldingsType(a.type)) {
      if (a.stock_symbol) parts.push('Market linked')
      if (a.quantity > 0) {
        const avg = Number(a.buy_price || 0)
        const cur = Number(a.nav || 0)
        if (avg > 0 && cur > 0) {
          parts.push(`${a.quantity} shares · Avg ₹${avg.toFixed(2)} → ₹${cur.toFixed(2)}`)
        } else {
          parts.push(`${a.quantity} shares`)
        }
      }
    } else if (isEsopHoldingsType(a.type)) {
      if (a.quantity > 0) {
        const avg = Number(a.buy_price || 0)
        const cur = Number(a.nav || 0)
        if (avg > 0 && cur > 0) {
          parts.push(`${a.quantity} shares · Ex ₹${avg.toFixed(2)} → ₹${cur.toFixed(2)}`)
        } else {
          parts.push(`${a.quantity} shares`)
        }
      }
    } else if (a.type === 'Gold') {
      if (a.stock_symbol) parts.push('Market linked')
      const isPhysical = isPhysicalGoldSymbol(a.stock_symbol)
      const qty = isPhysical ? Number(a.grams || 0) : Number(a.quantity || 0)
      const avg = Number(a.buy_price || 0)
      const cur = Number(a.nav || 0)
      if (qty > 0) {
        const unit = isPhysical ? 'g' : 'units'
        if (avg > 0 && cur > 0) {
          parts.push(`${qty}${unit} · Avg ₹${avg.toFixed(2)} → ₹${cur.toFixed(2)}`)
        } else {
          parts.push(`${qty}${unit}`)
        }
      } else if (a.grams > 0) {
        parts.push(`${a.grams}g`)
      }
    } else if (a.quantity > 0) {
      parts.push(`${a.quantity} shares`)
    }
    if (isPropertyAssetType(a.type)) {
      const input = propertyInputFromRecord(a)
      const purchase = input.purchasePrice
      const current = input.currentValue
      if (a.purchase_date) {
        parts.push(`Since ${new Date(a.purchase_date).toLocaleDateString('en-IN')}`)
      }
      if (purchase > 0 && current > 0) {
        parts.push(`Purchase ₹${purchase.toLocaleString('en-IN')} → ₹${current.toLocaleString('en-IN')}`)
      } else if (purchase > 0) {
        parts.push(`Purchase ₹${purchase.toLocaleString('en-IN')}`)
      }
      if (Number(a.loan_amount) > 0) parts.push(`Loan ₹${Number(a.loan_amount).toLocaleString('en-IN')}`)
      if (Number(a.emi_paid_total) > 0) parts.push(`EMI paid ₹${Number(a.emi_paid_total).toLocaleString('en-IN')}`)
      if (a.loan_outstanding != null && a.loan_outstanding !== '' && Number(a.loan_amount) > 0) {
        const principal = Number(a.loan_amount) - Number(a.loan_outstanding)
        const interest = Math.max(0, Number(a.emi_paid_total || 0) - principal)
        if (interest > 0) parts.push(`Interest to bank ₹${interest.toLocaleString('en-IN')}`)
      }
      if (Number(a.rent_received_total) > 0) parts.push(`Rent ₹${Number(a.rent_received_total).toLocaleString('en-IN')}`)
    }
    if (a.employer_contribution > 0) parts.push(`Employer: ${fmt(a.employer_contribution)}/mo`)
    if (isLicAssetType(a.type)) {
      const lic = licInputFromRecord(a)
      if (Number(a.sum_assured) > 0) {
        parts.push(`SA ₹${Number(a.sum_assured).toLocaleString('en-IN')}`)
      }
      if (lic.premiumAmount > 0) {
        parts.push(`${lic.premiumFrequency.replace('_', '-')} ₹${Number(lic.premiumAmount).toLocaleString('en-IN')}`)
      }
      if (Number(a.policy_term_years) > 0) {
        const ppt = Number(a.premium_payment_term_years || a.policy_term_years)
        parts.push(`${ppt}/${a.policy_term_years} yr`)
      }
      if (a.maturity_date) parts.push(`Maturity ${String(a.maturity_date).split('T')[0]}`)
    } else if (a.yearly_contribution > 0) parts.push(`Yearly: ${fmt(a.yearly_contribution)}`)
    if (a.interest_rate > 0) parts.push(`${a.interest_rate}% p.a.`)
    if (a.type !== 'Gold' && a.grams > 0) parts.push(`${a.grams}g`)
    if (a.maturity_date && !isLicAssetType(a.type)) parts.push(`Matures: ${new Date(a.maturity_date).toLocaleDateString('en-IN')}`)
    const goalLabels = getAssetGoalLabels(a.id, goalAllocations, goals)
    if (goalLabels.length > 0) parts.push(`Goals: ${goalLabels.join(', ')}`)
    return parts.join(' · ')
  }

  if (loading) return (
    <div style={{ minHeight: '100vh', background: '#080E1A', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#00D4AA', fontFamily: 'Sora, sans-serif' }}>
      Loading...
    </div>
  )

  return (
    <div style={{ minHeight: '100vh', background: '#080E1A', fontFamily: 'Sora, sans-serif' }}>
      <AppNav active="assets" />
      <MfCentralImportWizard
        open={showImportModal}
        userId={user?.id || ''}
        onClose={() => setShowImportModal(false)}
        onImported={reloadAssets}
      />

      <div style={{ maxWidth: 900, margin: '0 auto', padding: '40px 24px' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 32 }}>
          <div>
            <div style={{ fontSize: 24, fontWeight: 800, color: '#fff' }}>Assets & Liabilities</div>
            <div style={{ fontSize: 13, color: '#6B7280', marginTop: 4 }}>Track everything that makes up your net worth</div>
          </div>
          {tab === 'assets' ? (
            <div style={{ display: 'flex', gap: 10 }}>
              <button
                onClick={() => setShowImportModal(true)}
                style={{
                  background: 'rgba(255,255,255,0.05)',
                  color: '#fff',
                  fontSize: 14,
                  fontWeight: 600,
                  padding: '10px 20px',
                  borderRadius: 10,
                  border: '1px solid rgba(255,255,255,0.12)',
                  cursor: 'pointer',
                }}
              >
                Import holdings
              </button>
              <button
                onClick={openAddForm}
                style={{
                  background: 'linear-gradient(135deg, #00D4AA, #3B82F6)',
                  color: '#fff',
                  fontSize: 14,
                  fontWeight: 700,
                  padding: '10px 20px',
                  borderRadius: 10,
                  border: 'none',
                  cursor: 'pointer',
                }}
              >
                + Add manually
              </button>
            </div>
          ) : (
            <button
              onClick={openAddForm}
              style={{
                background: 'linear-gradient(135deg, #00D4AA, #3B82F6)',
                color: '#fff',
                fontSize: 14,
                fontWeight: 700,
                padding: '10px 20px',
                borderRadius: 10,
                border: 'none',
                cursor: 'pointer',
              }}
            >
              + Add Liability
            </button>
          )}
        </div>

        {/* Summary */}
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16, marginBottom: 24 }}>
          <div style={{ background: 'rgba(16,185,129,0.08)', border: '1px solid rgba(16,185,129,0.2)', borderRadius: 16, padding: 20 }}>
            <div style={{ fontSize: 12, color: '#6B7280', marginBottom: 6 }}>Total Assets</div>
            <div style={{ fontSize: 28, fontWeight: 800, color: '#10B981' }}>{fmt(totalAssets)}</div>
            <div style={{ fontSize: 12, color: '#6B7280', marginTop: 4 }}>{assets.length} items tracked</div>
          </div>
          <div style={{ background: 'rgba(239,68,68,0.08)', border: '1px solid rgba(239,68,68,0.2)', borderRadius: 16, padding: 20 }}>
            <div style={{ fontSize: 12, color: '#6B7280', marginBottom: 6 }}>Total Liabilities</div>
            <div style={{ fontSize: 28, fontWeight: 800, color: '#EF4444' }}>{fmt(totalLiabilities)}</div>
            <div style={{ fontSize: 12, color: '#6B7280', marginTop: 4 }}>{liabilities.length} items tracked</div>
          </div>
        </div>

        {/* Tabs */}
        <div style={{ display: 'flex', gap: 4, marginBottom: 20, background: 'rgba(255,255,255,0.03)', borderRadius: 10, padding: 4, width: 'fit-content' }}>
          {(['assets', 'liabilities'] as const).map(t => (
            <button key={t} onClick={() => { setTab(t); closeForm() }} style={{ padding: '8px 20px', borderRadius: 8, border: 'none', cursor: 'pointer', fontSize: 13, fontWeight: 600, fontFamily: 'Sora, sans-serif', background: tab === t ? 'rgba(255,255,255,0.08)' : 'transparent', color: tab === t ? '#fff' : '#6B7280' }}>
              {t.charAt(0).toUpperCase() + t.slice(1)}
            </button>
          ))}
        </div>

        {/* Add Form */}
        {showForm && (
          <div
            ref={formPanelRef}
            style={{ background: 'rgba(255,255,255,0.04)', border: '1px solid rgba(255,255,255,0.1)', borderRadius: 16, padding: 24, marginBottom: 20, scrollMarginTop: 80 }}
          >
            <div style={{ fontSize: 15, fontWeight: 700, color: '#fff', marginBottom: 16 }}>
              {editingId ? 'Edit' : 'Add'} {tab === 'assets' ? 'Asset' : 'Liability'}
            </div>

            {tab === 'assets' ? (
              <>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12, marginBottom: 12 }}>
                  {!isMarketForm && (
                    <input placeholder="Name (e.g. HDFC Midcap Fund)" value={form.name}
                      onChange={e => setForm({ ...form, name: e.target.value })} style={inputStyle} />
                  )}
                  <select value={form.type} onChange={e => handleTypeChange(e.target.value)} style={{ ...inputStyle, gridColumn: isMarketForm ? '1 / -1' : undefined }}>
                    {ASSET_TYPES.map(t => <option key={t} value={t}>{t}</option>)}
                  </select>
                  {!isMfForm && !isMarketForm && (
                    <input placeholder="Current Value (₹)" type="number" value={form.value}
                      onChange={e => setForm({ ...form, value: e.target.value })} style={inputStyle} />
                  )}
                  <input placeholder="Notes (optional)" value={form.notes}
                    onChange={e => setForm({ ...form, notes: e.target.value })} style={{ ...inputStyle, gridColumn: (isMfForm || isMarketForm) ? '1 / -1' : undefined }} />
                </div>

                {/* Mutual Fund: lump sum and/or SIP */}
                {form.type === 'Mutual Fund' && (
                  <div style={{ marginBottom: 12 }}>
                    <MfSchemeSearch
                      schemeCode={form.scheme_code}
                      schemeName={form.scheme_name}
                      onSelect={(scheme, latestNav, navDate) => patchForm({
                        scheme_code: scheme.schemeCode,
                        scheme_name: scheme.schemeName,
                        name: scheme.schemeName,
                        nav: latestNav ?? form.nav ?? '',
                        nav_date: navDate || '',
                      })}
                      onClear={() => patchForm({ scheme_code: null, scheme_name: '', nav: '', nav_date: '' })}
                    />
                    <div style={{ fontSize: 11, color: '#00D4AA', marginBottom: 10, letterSpacing: '0.08em', textTransform: 'uppercase' }}>
                      Investment Details
                    </div>
                    <div style={{ fontSize: 11, color: '#6B7280', marginBottom: 8 }}>Investment Mode</div>
                    <div style={{ display: 'flex', gap: 8, marginBottom: 14, flexWrap: 'wrap' }}>
                      {MF_MODES.map(m => (
                        <button
                          key={m.value}
                          type="button"
                          onClick={() => setForm({ ...form, mf_mode: m.value })}
                          style={{
                            padding: '8px 14px',
                            borderRadius: 8,
                            border: form.mf_mode === m.value ? '1px solid rgba(0,212,170,0.5)' : '1px solid rgba(255,255,255,0.08)',
                            background: form.mf_mode === m.value ? 'rgba(0,212,170,0.12)' : 'rgba(255,255,255,0.03)',
                            color: form.mf_mode === m.value ? '#00D4AA' : '#9CA3AF',
                            fontSize: 12,
                            fontWeight: 600,
                            cursor: 'pointer',
                            fontFamily: 'Sora, sans-serif',
                          }}
                        >
                          {m.label}
                        </button>
                      ))}
                    </div>
                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12, marginBottom: 12 }}>
                      {showMfLumpFields && (
                        <>
                          <div>
                            <div style={{ fontSize: 11, color: '#6B7280', marginBottom: 6 }}>Avg NAV (₹) — your buy price</div>
                            <input placeholder="166.63" type="number" step="0.01" value={form.avg_nav || ''}
                              onChange={e => patchForm({ avg_nav: e.target.value })} style={inputStyle} />
                          </div>
                          <div>
                            <div style={{ fontSize: 11, color: '#6B7280', marginBottom: 6, display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
                              <span>
                                Current NAV (₹){form.scheme_code ? ' — market' : ''}
                                {form.nav_date ? ` · as of ${form.nav_date}` : ''}
                              </span>
                              {form.scheme_code && (
                                <button
                                  type="button"
                                  onClick={() => refreshMfNav(Number(form.scheme_code))}
                                  style={{ background: 'transparent', border: 'none', color: '#00D4AA', fontSize: 11, cursor: 'pointer', padding: 0, fontFamily: 'Sora, sans-serif' }}
                                >
                                  Refresh NAV
                                </button>
                              )}
                            </div>
                            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                              <input
                                placeholder="45.20"
                                type="number"
                                value={form.nav || ''}
                                readOnly={Boolean(form.scheme_code)}
                                onChange={e => patchForm({ nav: e.target.value })}
                                style={form.scheme_code ? { ...readonlyInputStyle, flex: 1, marginBottom: 0 } : { ...inputStyle, flex: 1, marginBottom: 0 }}
                              />
                              <NavChangeIndicator
                                avgNav={Number(form.avg_nav || 0)}
                                currentNav={Number(form.nav || 0)}
                              />
                            </div>
                          </div>
                          <div style={{ gridColumn: '1 / -1' }}>
                            <div style={{ fontSize: 11, color: '#6B7280', marginBottom: 6 }}>Units Held</div>
                            <input placeholder="1368.205" type="number" step="0.001" value={form.units || ''}
                              onChange={e => patchForm({ units: e.target.value })} style={inputStyle} />
                          </div>
                          <div style={{ gridColumn: '1 / -1' }}>
                            <div style={{ fontSize: 11, color: '#6B7280', marginBottom: 6 }}>Total Invested (₹) — from broker app</div>
                            <input
                              placeholder={Number(form.units || 0) > 0 && Number(form.avg_nav || 0) > 0
                                ? String(computeMfInvested(Number(form.units), Number(form.avg_nav)).toFixed(3))
                                : '227988.600'}
                              type="number"
                              step="0.001"
                              value={form.total_invested || ''}
                              onChange={e => patchForm({
                                total_invested: e.target.value,
                                ...(Number(e.target.value || 0) > 0 && Number(form.value || 0) > 0 ? { value_is_manual: true } : {}),
                              })}
                              style={inputStyle}
                            />
                            <div style={{ fontSize: 10, color: '#6B7280', marginTop: 4, lineHeight: 1.5 }}>
                              Enter the exact invested amount from your broker. Apps show Avg NAV to 2 decimals (e.g. 166.63)
                              but total invested with 3 decimals (e.g. 227988.600).
                              {Number(form.units || 0) > 0 && Number(form.avg_nav || 0) > 0 && (
                                <span style={{ color: '#9CA3AF' }}>
                                  {' '}Units × Avg NAV = ₹{computeMfInvested(Number(form.units), Number(form.avg_nav)).toLocaleString('en-IN', { minimumFractionDigits: 3, maximumFractionDigits: 3 })}.
                                </span>
                              )}
                            </div>
                          </div>
                          <div style={{ gridColumn: '1 / -1' }}>
                            <div style={{ fontSize: 11, color: '#6B7280', marginBottom: 6 }}>P&L (₹) — from broker app</div>
                            <input
                              placeholder="-32366.15"
                              type="number"
                              step="0.001"
                              value={form.broker_pnl ?? ''}
                              onChange={e => {
                                const pnl = e.target.value
                                const invested = Number(form.total_invested || 0)
                                const updates: Record<string, unknown> = { broker_pnl: pnl }
                                if (invested > 0 && pnl !== '' && !Number.isNaN(Number(pnl))) {
                                  updates.value = String(brokerCurrentFromPnL(invested, Number(pnl)))
                                  updates.value_is_manual = true
                                }
                                patchForm(updates)
                              }}
                              style={inputStyle}
                            />
                            <div style={{ fontSize: 10, color: '#6B7280', marginTop: 4, lineHeight: 1.5 }}>
                              Enter exact P&L from broker. Current Value auto-fills from Invested + P&L.
                            </div>
                          </div>
                        </>
                      )}
                      {(form.mf_mode === 'sip' || form.mf_mode === 'both') && (
                        <div style={{ gridColumn: showMfLumpFields ? '1 / -1' : '1 / -1' }}>
                          <div style={{ fontSize: 11, color: '#6B7280', marginBottom: 6 }}>Monthly SIP Amount (₹)</div>
                          <input placeholder="5000" type="number" value={form.monthly_sip || ''}
                            onChange={e => setForm({ ...form, monthly_sip: e.target.value })} style={inputStyle} />
                        </div>
                      )}
                    </div>
                    <div style={{ marginBottom: 4 }}>
                      <div style={{ fontSize: 11, color: '#6B7280', marginBottom: 6 }}>
                        Current market value (₹){Number(form.total_invested || 0) > 0 ? ' — from broker app' : ''}
                        {canAutoMfValue && !form.value_is_manual && !Number(form.total_invested || 0) && (
                          <span style={{ color: '#00D4AA', marginLeft: 6 }}>auto: units × current NAV</span>
                        )}
                      </div>
                      <input
                        placeholder={canAutoMfValue ? String(computeMfMarketValue(Number(form.units), Number(form.nav))) : 'Enter value'}
                        type="number"
                        step="0.001"
                        value={form.value || ''}
                        readOnly={canAutoMfValue && !form.value_is_manual && !Number(form.total_invested || 0)}
                        onChange={e => setForm({ ...form, value: e.target.value, value_is_manual: true })}
                        style={canAutoMfValue && !form.value_is_manual && !Number(form.total_invested || 0) ? readonlyInputStyle : inputStyle}
                      />
                      {Number(form.total_invested || 0) > 0 && (
                        <div style={{ fontSize: 10, color: '#6B7280', marginTop: 6, lineHeight: 1.5 }}>
                          Enter exact current value from broker. P&L = Current Value − Total Invested.
                        </div>
                      )}
                      {showMfLumpFields && !Number(form.total_invested || 0) && (
                        <label style={{ display: 'flex', alignItems: 'center', gap: 8, marginTop: 10, fontSize: 12, color: '#9CA3AF', cursor: 'pointer' }}>
                          <input
                            type="checkbox"
                            checked={Boolean(form.value_is_manual)}
                            onChange={e => {
                              const manual = e.target.checked
                              setForm((f: any) => manual
                                ? { ...f, value_is_manual: true }
                                : withAutoMfValue({ ...f, value_is_manual: false }))
                            }}
                          />
                          Use custom value instead of market calculation
                        </label>
                      )}
                      {form.mf_mode === 'sip' && !showMfLumpFields && (
                        <div style={{ fontSize: 11, color: '#6B7280', marginTop: 6 }}>
                          SIP-only: enter estimated current value manually
                        </div>
                      )}
                      {Number(form.units || 0) > 0 && Number(form.avg_nav || 0) > 0 && (
                        <MfPnLDisplay
                          units={Number(form.units)}
                          avgNav={Number(form.avg_nav)}
                          currentNav={Number(form.nav || 0)}
                          currentValue={brokerPnLCurrentValue(form) ?? (form.value_is_manual ? Number(form.value || 0) : undefined)}
                          investedAmount={brokerPnLInvested(form)}
                          moneyFractionDigits={3}
                          showInvested
                        />
                      )}
                      {Number(form.units || 0) > 0 && !Number(form.avg_nav || 0) && (
                        <div style={{ fontSize: 11, color: '#F59E0B', marginTop: 10 }}>
                          Enter Avg NAV to see profit & loss
                        </div>
                      )}
                    </div>
                  </div>
                )}

                {isStockForm && (
                  <StockHoldingsForm
                    form={form}
                    onPatch={patchStockForm}
                    onSetForm={setForm}
                    withAutoValue={withAutoAssetValue}
                    assetLabel={form.type}
                  />
                )}

                {isEsopForm && (
                  <EsopHoldingsForm
                    form={form}
                    onPatch={patchEsopForm}
                    assetLabel={form.type}
                    fallbackDate={editingId ? assets.find(a => a.id === editingId)?.created_at : null}
                  />
                )}

                {isLicForm && (
                  <LicHoldingsForm
                    form={form}
                    onPatch={patchLicForm}
                  />
                )}

                {isGoldForm && (
                  <GoldHoldingsForm
                    form={form}
                    onPatch={patchGoldForm}
                    onSetForm={setForm}
                    withAutoValue={withAutoAssetValue}
                  />
                )}

                {isPropertyForm && (
                  <PropertyHoldingsForm
                    form={form}
                    onPatch={(updates) => setForm((f: any) => ({ ...f, ...updates }))}
                    allAssets={assets}
                    editingId={editingId}
                  />
                )}

                {/* Smart Extra Fields */}
                {extraFields.length > 0 && (
                  <div style={{ marginBottom: 12 }}>
                    <div style={{ fontSize: 11, color: '#00D4AA', marginBottom: 10, letterSpacing: '0.08em', textTransform: 'uppercase' }}>
                      {form.type} Details
                    </div>
                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
                      {extraFields.map(f => (
                        <div key={f.key}>
                          <div style={{ fontSize: 11, color: '#6B7280', marginBottom: 6 }}>{f.label}</div>
                          <input
                            placeholder={f.placeholder}
                            type={(f as any).type || 'number'}
                            value={form[f.key] || ''}
                            onChange={e => setForm({ ...form, [f.key]: e.target.value })}
                            style={{ ...(f as any).type === 'date' ? { ...inputStyle, colorScheme: 'dark' } : inputStyle }}
                          />
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </>
            ) : (
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12, marginBottom: 12 }}>
                <input placeholder="Name (e.g. Home Loan - SBI)" value={liabForm.name}
                  onChange={e => setLiabForm({ ...liabForm, name: e.target.value })} style={inputStyle} />
                <select value={liabForm.type} onChange={e => setLiabForm({ ...liabForm, type: e.target.value })} style={inputStyle}>
                  {LIABILITY_TYPES.map(t => <option key={t} value={t}>{t}</option>)}
                </select>
                <input placeholder="Outstanding Amount (₹)" type="number" value={liabForm.amount}
                  onChange={e => setLiabForm({ ...liabForm, amount: e.target.value })} style={inputStyle} />
                <input placeholder="Interest Rate (%)" type="number" value={liabForm.interest_rate}
                  onChange={e => setLiabForm({ ...liabForm, interest_rate: e.target.value })} style={inputStyle} />
                <input placeholder="Notes (optional)" value={liabForm.notes}
                  onChange={e => setLiabForm({ ...liabForm, notes: e.target.value })} style={{ ...inputStyle, gridColumn: '1 / -1' }} />
              </div>
            )}

            {saveError && tab === 'assets' && (
              <div style={{ fontSize: 12, color: '#EF4444', marginBottom: 10, lineHeight: 1.5 }}>
                {saveError}
              </div>
            )}

            <div style={{ display: 'flex', gap: 10 }}>
              <button onClick={tab === 'assets' ? saveAsset : saveLiability} disabled={saving}
                style={{ background: 'linear-gradient(135deg, #00D4AA, #3B82F6)', color: '#fff', fontSize: 14, fontWeight: 700, padding: '10px 24px', borderRadius: 10, border: 'none', cursor: 'pointer' }}>
                {saving ? 'Saving...' : editingId ? 'Update' : 'Save'}
              </button>
              <button onClick={closeForm}
                style={{ background: 'rgba(255,255,255,0.05)', color: '#6B7280', fontSize: 14, padding: '10px 24px', borderRadius: 10, border: '1px solid rgba(255,255,255,0.08)', cursor: 'pointer' }}>
                Cancel
              </button>
            </div>
          </div>
        )}

        {/* List */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          {(tab === 'assets' ? assets : liabilities).length === 0 ? (
            <div style={{ textAlign: 'center', padding: '60px 0', color: '#6B7280' }}>
              <div style={{ fontSize: 32, marginBottom: 12 }}>{tab === 'assets' ? '💰' : '💳'}</div>
              <div style={{ fontSize: 14 }}>No {tab} yet. Add your first one!</div>
            </div>
          ) : (
            (tab === 'assets' ? assets : liabilities).map((item: any) => (
              <div key={item.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '16px 20px', background: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.06)', borderRadius: 12 }}>
                <div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <div style={{ fontSize: 15, fontWeight: 600, color: '#fff' }}>{item.name}</div>
                    {tab === 'assets' && (
                      <span style={sourceBadgeStyle(item.source)}>
                        {SOURCE_LABELS[item.source || 'manual'] || 'Manual'}
                      </span>
                    )}
                  </div>
                  <div style={{ fontSize: 12, color: '#6B7280', marginTop: 3 }}>
                    {tab === 'assets' ? displayAssetType(item.type) : item.type}
                    {tab === 'assets' && getAssetSummary(item) ? ` · ${getAssetSummary(item)}` : ''}
                    {tab === 'liabilities' && item.interest_rate > 0 ? ` · ${item.interest_rate}% p.a.` : ''}
                  </div>
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
                  <div style={{ textAlign: 'right' }}>
                    <div style={{ fontSize: 18, fontWeight: 700, color: tab === 'assets' ? '#10B981' : '#EF4444' }}>
                      {fmt(tab === 'assets' ? assetDisplayValue(item) : Number(item.amount))}
                    </div>
                    {tab === 'assets' && isPropertyAssetType(item.type) && Number(item.purchase_price) > 0 && Number(item.value) > 0 && (
                      <div style={{ marginTop: 4, display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: 2 }}>
                        <PropertyPnLPanel
                          input={propertyInputFromRecord(item)}
                          allAssets={assets}
                          propertyAssetId={item.id}
                          fallbackDate={item.created_at}
                          compact
                        />
                      </div>
                    )}
                    {tab === 'assets' && (item.type === 'Mutual Fund' || item.type === 'SIP') && Number(item.units) > 0 && Number(item.avg_nav) > 0 && (
                      <div style={{ marginTop: 4, display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: 2 }}>
                        <MfPnLDisplay
                          units={Number(item.units)}
                          avgNav={Number(item.avg_nav)}
                          currentNav={Number(item.nav || 0)}
                          currentValue={brokerPnLCurrentValue(item)}
                          investedAmount={brokerPnLInvested(item)}
                          moneyFractionDigits={3}
                          compact
                        />
                      </div>
                    )}
                    {tab === 'assets' && isStockHoldingsType(item.type) && Number(item.quantity) > 0 && Number(item.buy_price) > 0 && (
                      <div style={{ marginTop: 4, display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: 2 }}>
                        <MfPnLDisplay
                          units={Number(item.quantity)}
                          avgNav={Number(item.buy_price)}
                          currentNav={Number(item.nav || 0)}
                          currentValue={brokerPnLCurrentValue(item)}
                          investedAmount={brokerPnLInvested(item)}
                          moneyFractionDigits={2}
                          compact
                        />
                      </div>
                    )}
                    {tab === 'assets' && isEsopHoldingsType(item.type) && Number(item.quantity) > 0 && Number(item.buy_price) > 0 && (() => {
                      const esop = computeEsopMetrics(esopInputFromRecord(item), item.created_at)
                      if (!esop.pnl) return null
                      return (
                        <div style={{ marginTop: 4, display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: 2 }}>
                          <MfPnLDisplay
                            units={Number(item.quantity)}
                            avgNav={Number(item.buy_price)}
                            currentNav={Number(item.nav || 0)}
                            currentValue={esop.currentValue}
                            investedAmount={esop.invested}
                            moneyFractionDigits={2}
                            compact
                          />
                          {esop.yearlyGainPct != null && (
                            <span style={{ fontSize: 11, color: '#3B82F6', fontWeight: 600 }}>
                              {formatPct(esop.yearlyGainPct)} p.a.
                            </span>
                          )}
                        </div>
                      )
                    })()}
                    {tab === 'assets' && isStockHoldingsType(item.type) && Number(item.buy_price) > 0 && Number(item.nav) > 0 && !(Number(item.quantity) > 0) && (
                      <div style={{ marginTop: 4, display: 'flex', justifyContent: 'flex-end' }}>
                        <NavChangeIndicator avgNav={Number(item.buy_price)} currentNav={Number(item.nav)} compact />
                      </div>
                    )}
                    {tab === 'assets' && (item.type === 'Mutual Fund' || item.type === 'SIP') && Number(item.avg_nav) > 0 && Number(item.nav) > 0 && !(Number(item.units) > 0) && (
                      <div style={{ marginTop: 4, display: 'flex', justifyContent: 'flex-end' }}>
                        <NavChangeIndicator avgNav={Number(item.avg_nav)} currentNav={Number(item.nav)} compact />
                      </div>
                    )}
                    {tab === 'assets' && isLicAssetType(item.type) && (() => {
                      const lic = computeLicMetrics(licInputFromRecord(item))
                      if (!lic) return null
                      return (
                        <div style={{ marginTop: 4, display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: 2 }}>
                          <span style={{ fontSize: 11, color: '#6B7280' }}>
                            Invested ₹{lic.invested.toLocaleString('en-IN')}
                          </span>
                          {lic.projectedMaturity > 0 && (
                            <span style={{ fontSize: 11, color: '#3B82F6', fontWeight: 600 }}>
                              Proj. ₹{lic.projectedMaturity.toLocaleString('en-IN')}
                            </span>
                          )}
                          {lic.currentPnL != null && (
                            <span style={{ fontSize: 11, fontWeight: 600, color: lic.currentPnL >= 0 ? '#10B981' : '#EF4444' }}>
                              P&L {lic.currentPnL >= 0 ? '+' : ''}₹{lic.currentPnL.toLocaleString('en-IN')}
                              {lic.pnl ? ` (${formatPct(lic.pnl.pnlPercent, 1)})` : ''}
                            </span>
                          )}
                          {lic.yearlyGainPct != null && (
                            <span style={{ fontSize: 11, color: '#3B82F6', fontWeight: 600 }}>
                              {formatPct(lic.yearlyGainPct)} p.a.
                            </span>
                          )}
                        </div>
                      )
                    })()}
                    {tab === 'assets' && item.monthly_sip > 0 && (item.type === 'Mutual Fund' || item.type === 'SIP' || item.type === 'EPF' || item.type === 'NPS') && (
                      <div style={{ fontSize: 11, color: '#6B7280', marginTop: 2 }}>+{fmt(item.monthly_sip)}/mo</div>
                    )}
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <button onClick={() => tab === 'assets' ? openEditAsset(item) : openEditLiability(item)}
                      style={{ background: 'rgba(59,130,246,0.1)', border: '1px solid rgba(59,130,246,0.2)', color: '#3B82F6', borderRadius: 8, padding: '6px 12px', fontSize: 12, cursor: 'pointer' }}>
                      Edit
                    </button>
                    <button onClick={() => tab === 'assets' ? deleteAsset(item.id) : deleteLiability(item.id)}
                      style={{ background: 'rgba(239,68,68,0.1)', border: '1px solid rgba(239,68,68,0.2)', color: '#EF4444', borderRadius: 8, padding: '6px 12px', fontSize: 12, cursor: 'pointer' }}>
                      Delete
                    </button>
                  </div>
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  )
}

const inputStyle: React.CSSProperties = {
  background: 'rgba(255,255,255,0.04)',
  border: '1px solid rgba(255,255,255,0.08)',
  borderRadius: 10, padding: '12px 14px',
  fontSize: 14, color: '#fff',
  outline: 'none', width: '100%',
  fontFamily: 'Sora, sans-serif',
}

const readonlyInputStyle: React.CSSProperties = {
  ...inputStyle,
  background: 'rgba(255,255,255,0.02)',
  border: '1px solid rgba(255,255,255,0.06)',
  color: '#9CA3AF',
  cursor: 'not-allowed',
}
