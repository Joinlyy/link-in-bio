import { useCallback, useEffect, useState } from 'react'
import { Plus, Ticket } from 'lucide-react'
import { errorMessage, supabase } from '../../lib/supabase'
import { Alert, Badge, Button, Card, Empty, Input, Modal, Select, Spinner, useToast } from '../../components/ui'
import { DataTable } from '../../components/DataTable'
import { PageHeading } from '../dashboard/DashboardLayout'

const inr = (n) => `₹${Number(n || 0).toLocaleString('en-IN', { maximumFractionDigits: 2 })}`
const day = (d) => (d ? new Date(d).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }) : 'No end date')
const STATUS = { active: ['green', 'Active'], paused: ['lilac', 'Paused'], stopped: ['red', 'Stopped'] }
const PLAN_LABEL = { pro: 'Creator', business: 'Pro' }
const blank = () => ({ code: '', label: '', kind: 'percent', value: 20, plans: 'both', period: 'any', max: '', expires: '', partner: '', note: '', cyclesMonth: '6', cyclesYear: '1' })

/** Coupons for buying a Creator or Pro plan. Shown to a creator on the Billing page before the payment window. */
export default function AdminCoupons() {
  const toast = useToast()
  const [rows, setRows] = useState(null)
  const [partners, setPartners] = useState([])
  const [error, setError] = useState('')
  const [open, setOpen] = useState(false)
  const [f, setF] = useState(blank)
  const [busy, setBusy] = useState(false)
  const [formError, setFormError] = useState('')

  const load = useCallback(async () => {
    const [{ data, error: err }, { data: pr }] = await Promise.all([
      supabase.from('plan_coupons').select('*').order('created_at', { ascending: false }),
      supabase.rpc('admin_partners'),
    ])
    if (err) return setError(errorMessage(err))
    const names = Object.fromEntries((pr || []).map((p) => [p.id, p.name]))
    setRows((data || []).map((c) => ({ ...c, partners: c.partner_id ? { name: names[c.partner_id] || 'Partner' } : null })))
    setPartners((pr || []).map((p) => ({ id: p.id, name: p.name })))
  }, [])
  useEffect(() => {
    load()
  }, [load])

  const set = (patch) => setF((x) => ({ ...x, ...patch }))

  async function create() {
    setFormError('')
    const v = Number(f.value)
    if (f.code.length < 3) return setFormError('The code needs 3 to 24 lowercase letters or digits.')
    if (!(v > 0)) return setFormError('Enter how much the coupon takes off, above zero.')
    if (f.kind === 'percent' && v > 90) return setFormError('Percent off can be 90 at most.')
    setBusy(true)
    const { error: err } = await supabase.from('plan_coupons').insert({
      code: f.code.trim().toLowerCase(), label: f.label.trim() || null,
      percent_off: f.kind === 'percent' ? Number(f.value) : null, amount_off_inr: f.kind === 'amount' ? Number(f.value) : null,
      plans: f.plans === 'both' ? ['pro', 'business'] : [f.plans], period: f.period,
      max_uses: f.max ? Number(f.max) : null, expires_at: f.expires ? new Date(`${f.expires}T23:59:59+05:30`).toISOString() : null,
      partner_id: f.partner || null, note: f.note.trim() || null,
      cycles_month: f.cyclesMonth === '' ? null : Number(f.cyclesMonth), cycles_year: f.cyclesYear === '' ? null : Number(f.cyclesYear),
    })
    setBusy(false)
    if (err) return setFormError(/plan_coupons_code_key/.test(err.message) ? 'That code already exists' : /plan_coupons_code_check/.test(err.message) ? 'The code needs 3 to 24 lowercase letters or digits' : errorMessage(err))
    toast('Coupon created')
    setOpen(false)
    setF(blank())
    load()
  }

  async function setStatus(c, status) {
    const { error: err } = await supabase.from('plan_coupons').update({ status }).eq('id', c.id)
    if (err) return toast(errorMessage(err), 'error')
    load()
  }

  if (error) return <Alert>{error}</Alert>
  if (!rows) return <div className="grid h-60 place-items-center"><Spinner /></div>

  return (
    <div className="space-y-4">
      <PageHeading title="Coupons." italic="For plan purchases." actions={<Button onClick={() => { setF(blank()); setFormError(''); setOpen(true) }}><Plus className="size-4" /> New coupon</Button>}>
        A creator enters a coupon on the Billing page before the payment window opens. The discount comes off the plan price before GST and lasts as long as they stay subscribed. A coupon tied to a partner stops working when you pause or stop that partner.
      </PageHeading>

      {rows.length === 0 ? (
        <Empty icon={Ticket} title="No coupons yet" action={<Button onClick={() => setOpen(true)}>Create a coupon</Button>}>Make a launch offer, or a code for one person.</Empty>
      ) : (
        <Card className="overflow-hidden">
          <DataTable bare rows={rows} minWidth={980} columns={[
            { key: 'c', label: 'Code', value: (r) => r.code, render: (r) => <span className="font-semibold">{r.code.toUpperCase()}{r.label && <span className="block text-xs font-normal text-ink-500">{r.label}</span>}</span> },
            { key: 'd', label: 'Discount', value: (r) => Number(r.percent_off || r.amount_off_inr), render: (r) => (r.percent_off ? `${Number(r.percent_off)}% off` : `${inr(r.amount_off_inr)} off`) },
            { key: 'p', label: 'For', value: (r) => r.plans.join(), className: 'text-ink-600', render: (r) => <span>{r.plans.map((p) => PLAN_LABEL[p]).join(' and ')} · {r.period === 'any' ? 'any period' : r.period === 'year' ? 'yearly' : r.period === 'half' ? '6 months' : 'monthly'}<span className="block text-xs text-ink-500">first {r.cycles_month ?? 'every'} monthly / {r.cycles_year ?? 'every'} yearly payment{r.cycles_year === 1 ? '' : 's'}</span></span> },
            { key: 'pa', label: 'Partner', value: (r) => r.partners?.name || '', render: (r) => r.partners?.name || '—' },
            { key: 'u', label: 'Used', align: 'right', value: (r) => r.used_count, render: (r) => `${r.used_count}${r.max_uses ? ` of ${r.max_uses}` : ''}` },
            { key: 'e', label: 'Valid until', value: (r) => r.expires_at || '', className: 'whitespace-nowrap text-ink-600', render: (r) => day(r.expires_at) },
            { key: 's', label: 'Status', value: (r) => r.status, render: (r) => <Badge tone={STATUS[r.status][0]}>{STATUS[r.status][1]}</Badge> },
            { key: 'a', label: '', value: () => '', render: (r) => (
              <span className="inline-flex gap-1.5">
                {r.status === 'active' ? <Button size="sm" variant="outline" onClick={() => setStatus(r, 'paused')}>Pause</Button> : r.status === 'paused' ? <Button size="sm" variant="outline" onClick={() => setStatus(r, 'active')}>Activate</Button> : null}
                {r.status !== 'stopped' && <Button size="sm" variant="dangerSoft" onClick={() => setStatus(r, 'stopped')}>Stop</Button>}
              </span>
            ) },
          ]} />
        </Card>
      )}

      <Modal open={open} onClose={() => setOpen(false)} title="New coupon" wide>
        <div className="grid gap-4">
          <div className="grid gap-3 sm:grid-cols-3">
            <Input label="Code" value={f.code} maxLength={24} placeholder="launch50" onChange={(e) => set({ code: e.target.value.toLowerCase().replace(/[^a-z0-9]/g, '') })} />
            <Select label="Discount type" value={f.kind} onChange={(e) => set({ kind: e.target.value })} options={[{ value: 'percent', label: '% off' }, { value: 'amount', label: '₹ off (before GST)' }]} />
            <Input label={f.kind === 'percent' ? 'Percent off (max 90)' : 'Amount off (₹)'} type="number" min={1} value={f.value} onChange={(e) => set({ value: e.target.value })} />
            <Select label="For which plan" value={f.plans} onChange={(e) => set({ plans: e.target.value })} options={[{ value: 'both', label: 'Creator and Pro' }, { value: 'pro', label: 'Creator only' }, { value: 'business', label: 'Pro only' }]} />
            <Select label="Billing period" value={f.period} onChange={(e) => set({ period: e.target.value })} options={[{ value: 'any', label: 'Any period' }, { value: 'month', label: 'Monthly only' }, { value: 'half', label: '6 months only' }, { value: 'year', label: 'Yearly only' }]} />
            <Input label="Max uses (empty = no limit)" type="number" min={1} value={f.max} onChange={(e) => set({ max: e.target.value })} />
            <Input label="Valid until (optional)" type="date" value={f.expires} onChange={(e) => set({ expires: e.target.value })} />
            <Select label="Partner (optional)" value={f.partner} onChange={(e) => set({ partner: e.target.value })} options={[{ value: '', label: 'No partner' }, ...partners.map((p) => ({ value: p.id, label: p.name }))]} />
            <Input label="Label (optional)" value={f.label} onChange={(e) => set({ label: e.target.value })} />
            <Input label="Monthly plan: discounted payments" type="number" min={1} max={60} placeholder="empty = every payment" value={f.cyclesMonth} onChange={(e) => set({ cyclesMonth: e.target.value })} />
            <Input label="Yearly plan: discounted payments" type="number" min={1} max={10} placeholder="empty = every payment" value={f.cyclesYear} onChange={(e) => set({ cyclesYear: e.target.value })} />
          </div>
          <p className="text-xs text-ink-500">The discount applies to the first {f.cyclesMonth || 'every'} monthly payment{f.cyclesMonth === '1' ? '' : 's'}, or the first {f.cyclesYear || 'every'} yearly payment{f.cyclesYear === '1' ? '' : 's'}. After that the plan continues at the full price. If you tie the coupon to a partner, people who use it count as that partner’s creators, and it stops working when the partner is paused or stopped.</p>
          {formError && <Alert>{formError}</Alert>}
          <div className="flex justify-end gap-2">
            <Button variant="ghost" onClick={() => setOpen(false)}>Cancel</Button>
            <Button loading={busy} onClick={create}>Create coupon</Button>
          </div>
        </div>
      </Modal>
    </div>
  )
}
