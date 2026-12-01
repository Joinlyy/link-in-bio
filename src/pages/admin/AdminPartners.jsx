import { useCallback, useEffect, useMemo, useState } from 'react'
import { Copy, Handshake, KeyRound, Plus, RefreshCw } from 'lucide-react'
import { errorMessage, invokeFunction, supabase } from '../../lib/supabase'
import { Alert, Badge, Button, Card, Empty, Input, Modal, Select, Spinner, Tabs, Textarea, useToast } from '../../components/ui'
import { DataTable } from '../../components/DataTable'
import { PageHeading } from '../dashboard/DashboardLayout'

const inr = (n) => `₹${Number(n || 0).toLocaleString('en-IN', { maximumFractionDigits: 2 })}`
const day = (d) => (d ? new Date(d).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }) : '—')
const STATUS = { active: ['green', 'Active'], paused: ['lilac', 'Paused'], stopped: ['red', 'Stopped'] }
const PRESETS = [
  ['standard', 'Standard: ₹30 per activated creator + 30% of payments for 12 months', { bounty_inr: 30, share_pct: 30, share_months: 12 }],
  ['bounty', 'Bounty only: ₹50 per activated creator, no share', { bounty_inr: 50, share_pct: 0, share_months: 0 }],
  ['share', 'Revenue share: no bounty, 40% of payments for 12 months', { bounty_inr: 0, share_pct: 40, share_months: 12 }],
  ['custom', 'Custom terms (set the numbers yourself)', null],
]
const linkOf = (code) => `${window.location.origin}/?ref=${code}`
const makePassword = () => {
  const chars = 'abcdefghjkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789'
  const a = new Uint32Array(14)
  crypto.getRandomValues(a)
  return Array.from(a, (n) => chars[n % chars.length]).join('')
}
const slug = (name) => name.toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 14)

const blank = () => ({
  name: '', email: '', password: makePassword(), code: '', contact: '', note: '', preset: 'standard', bounty_inr: 30, share_pct: 30, share_months: 12,
  withCoupon: true, couponCode: '', couponKind: 'percent', couponValue: 20, couponPlans: 'both', couponPeriod: 'any', couponMax: '', couponExpires: '', cyclesMonth: '6', cyclesYear: '1',
})

export default function AdminPartners() {
  const toast = useToast()
  const [rows, setRows] = useState(null)
  const [requests, setRequests] = useState([])
  const [error, setError] = useState('')
  const [creating, setCreating] = useState(false)
  const [open, setOpen] = useState(null)

  const load = useCallback(async () => {
    const [{ data, error: err }, { data: req }] = await Promise.all([supabase.rpc('admin_partners'), supabase.rpc('admin_partner_reset_requests')])
    if (err) return setError(errorMessage(err))
    setRows(data || [])
    setRequests(req || [])
  }, [])
  useEffect(() => {
    load()
  }, [load])

  const totals = useMemo(() => (rows || []).reduce((t, r) => ({ signups: t.signups + r.signups, activated: t.activated + r.activated, paid: t.paid + r.paid, owed: t.owed + Number(r.owed) }), { signups: 0, activated: 0, paid: 0, owed: 0 }), [rows])

  if (error) return <Alert>{error}</Alert>
  if (!rows) return <div className="grid h-60 place-items-center"><Spinner /></div>

  async function copy(text) {
    try {
      await navigator.clipboard.writeText(text)
      toast('Copied')
    } catch {
      toast(text)
    }
  }

  return (
    <div className="space-y-4">
      <PageHeading title="Partners." italic="Influencers who bring creators." actions={<Button onClick={() => setCreating(true)}><Plus className="size-4" /> New partner</Button>}>
        Each partner signs in with their own email and password, shares a link, and earns a bounty and a share of the plan payments of the creators they bring. You set the terms, pause or stop a partner, and record every payout.
      </PageHeading>

      {requests.length > 0 && (
        <Alert tone="info">
          <span><b>{requests.length} password reset request{requests.length === 1 ? '' : 's'}:</b> {requests.map((r) => r.name).join(', ')}. Open the partner and set a new password.</span>
        </Alert>
      )}

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
        {[['Partners', rows.length, 'bg-white'], ['Signups', totals.signups, 'bg-white'], ['Activated', totals.activated, 'bg-lilac-100'], ['Paid plans', totals.paid, 'bg-lime'], ['You owe them', inr(totals.owed), 'bg-ink text-white']].map(([k, v, cls]) => (
          <div key={k} className={`rounded-3xl p-4 shadow-soft sm:p-5 ${cls}`}>
            <p className={`text-xs font-semibold ${cls.includes('text-white') ? 'text-white/60' : 'text-ink-500'}`}>{k}</p>
            <p className="mt-1.5 font-display text-2xl font-bold">{v}</p>
          </div>
        ))}
      </div>

      {rows.length === 0 ? (
        <Empty icon={Handshake} title="No partners yet" action={<Button onClick={() => setCreating(true)}>Create your first partner</Button>}>
          Create a sign-in for an influencer, give them a code and, if you like, a coupon for their audience.
        </Empty>
      ) : (
        <Card className="overflow-hidden">
          <DataTable
            bare
            rows={rows}
            minWidth={1100}
            onRowClick={setOpen}
            columns={[
              { key: 'name', label: 'Partner', value: (r) => r.name, render: (r) => <span>{r.name} {r.reset_requested && <Badge tone="lilac">Reset asked</Badge>}<span className="block text-xs text-ink-500">{r.email} · code {r.code}</span></span> },
              { key: 'status', label: 'Status', value: (r) => r.status, render: (r) => <Badge tone={STATUS[r.status][0]}>{STATUS[r.status][1]}</Badge> },
              { key: 'terms', label: 'Terms', value: (r) => r.share_pct, className: 'whitespace-nowrap text-ink-600', render: (r) => `${inr(r.bounty_inr)} + ${Number(r.share_pct)}% × ${r.share_months} mo` },
              { key: 'signups', label: 'Signups', align: 'right', value: (r) => r.signups },
              { key: 'activated', label: 'Activated', align: 'right', value: (r) => r.activated },
              { key: 'paid', label: 'Paid', align: 'right', value: (r) => r.paid },
              { key: 'earned', label: 'Earned', align: 'right', value: (r) => Number(r.earned), render: (r) => inr(r.earned) },
              { key: 'paid_out', label: 'Paid out', align: 'right', value: (r) => Number(r.paid_out), render: (r) => inr(r.paid_out) },
              { key: 'owed', label: 'Owed', align: 'right', value: (r) => Number(r.owed), className: 'font-semibold', render: (r) => inr(r.owed) },
              { key: 'link', label: '', value: () => '', render: (r) => <button type="button" onClick={(e) => { e.stopPropagation(); copy(linkOf(r.code)) }} className="inline-flex items-center gap-1 text-xs font-semibold underline underline-offset-2"><Copy className="size-3.5" /> Link</button> },
            ]}
          />
        </Card>
      )}

      <NewPartner open={creating} onClose={() => setCreating(false)} onDone={() => { setCreating(false); load() }} />
      <PartnerDetail partner={open} onClose={() => setOpen(null)} onChanged={load} copy={copy} />
    </div>
  )
}

const MIN_PASSWORD = 8

function NewPartner({ open, onClose, onDone }) {
  const toast = useToast()
  const [f, setF] = useState(blank)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [showErrors, setShowErrors] = useState(false)
  useEffect(() => {
    if (open) {
      setF(blank())
      setError('')
      setShowErrors(false)
    }
  }, [open])
  const set = (patch) => setF((x) => ({ ...x, ...patch }))
  const code = f.code || slug(f.name)

  // Every rule is checked when you press Create, and each problem is shown next to its box
  const errors = {}
  if (!f.name.trim()) errors.name = 'Enter the partner’s name'
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(f.email.trim())) errors.email = 'Enter a valid email address'
  if (f.password.length < MIN_PASSWORD) errors.password = `The password needs at least ${MIN_PASSWORD} characters (now ${f.password.length})`
  if (code.length < 3) errors.code = 'The code needs 3 to 20 letters or digits'
  if (f.withCoupon && f.couponCode.trim()) {
    if (f.couponCode.trim().length < 3) errors.couponCode = 'The coupon code needs 3 to 24 letters or digits'
    const v = Number(f.couponValue)
    if (!(v > 0)) errors.couponValue = 'Enter an amount above zero'
    else if (f.couponKind === 'percent' && v > 90) errors.couponValue = 'Percent off can be 90 at most'
  }
  const err = (key) => (showErrors ? errors[key] : undefined)

  function pickPreset(key) {
    const p = PRESETS.find((x) => x[0] === key)
    set({ preset: key, ...(p[2] || {}) })
  }

  async function create() {
    setError('')
    const n = Object.keys(errors).length
    if (n) {
      setShowErrors(true)
      return setError(`Please fix ${n === 1 ? 'the highlighted box' : `the ${n} highlighted boxes`} first.`)
    }
    setBusy(true)
    try {
      await invokeFunction('partners', {
        action: 'create', name: f.name, email: f.email, password: f.password, code, contact: f.contact, note: f.note,
        bounty_inr: Number(f.bounty_inr), share_pct: Number(f.share_pct), share_months: Number(f.share_months),
        coupon: f.withCoupon && f.couponCode.trim() ? {
          code: f.couponCode, label: `${f.name} audience coupon`,
          ...(f.couponKind === 'percent' ? { percent_off: Number(f.couponValue) } : { amount_off_inr: Number(f.couponValue) }),
          plans: f.couponPlans === 'both' ? ['pro', 'business'] : [f.couponPlans], period: f.couponPeriod,
          max_uses: f.couponMax ? Number(f.couponMax) : null, expires_at: f.couponExpires ? `${f.couponExpires}T23:59:59+05:30` : null,
          cycles_month: f.cyclesMonth === '' ? null : Number(f.cyclesMonth), cycles_year: f.cyclesYear === '' ? null : Number(f.cyclesYear),
        } : null,
      })
      toast('Partner created. Send them the email and password.')
      onDone()
    } catch (e) {
      setError(e.message)
    }
    setBusy(false)
  }

  const section = 'rounded-2xl bg-cream p-4 sm:p-5'
  return (
    <Modal open={open} onClose={onClose} title="New partner" wide>
      <div className="grid gap-4">
        <div className={section}>
          <p className="mb-3 font-semibold">Sign-in</p>
          <div className="grid gap-4 sm:grid-cols-2">
            <Input noCount label="Partner name" value={f.name} maxLength={100} error={err('name')} onChange={(e) => set({ name: e.target.value, ...(f.code === '' || f.code === slug(f.name) ? { code: slug(e.target.value) } : {}) })} />
            <Input noCount label="Email (they sign in with it)" type="email" value={f.email} maxLength={200} error={err('email')} onChange={(e) => set({ email: e.target.value })} />
            <div>
              <Input noCount label="Password" value={f.password} maxLength={100} error={err('password')} onChange={(e) => set({ password: e.target.value })} />
              <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs">
                <button type="button" onClick={() => set({ password: makePassword() })} className="inline-flex items-center gap-1 font-semibold underline underline-offset-2"><RefreshCw className="size-3.5" /> Make a new one</button>
                <button type="button" onClick={() => navigator.clipboard.writeText(f.password).then(() => toast('Password copied'))} className="inline-flex items-center gap-1 font-semibold underline underline-offset-2"><Copy className="size-3.5" /> Copy</button>
                <span className="text-ink-500">At least {MIN_PASSWORD} characters. You send it to them yourself.</span>
              </div>
            </div>
            <div>
              <Input noCount label="Referral code" value={f.code} maxLength={20} error={err('code')} onChange={(e) => set({ code: e.target.value.toLowerCase().replace(/[^a-z0-9]/g, '') })} />
              <p className="mt-2 truncate text-xs text-ink-500">Their link: <b className="text-ink">{window.location.origin}/?ref={code || 'code'}</b></p>
            </div>
            <Input noCount label="Instagram or phone (optional)" value={f.contact} maxLength={200} onChange={(e) => set({ contact: e.target.value })} />
            <Input noCount label="Note for yourself (optional)" value={f.note} maxLength={500} onChange={(e) => set({ note: e.target.value })} />
          </div>
        </div>

        <div className={section}>
          <p className="mb-3 font-semibold">Money terms</p>
          <Select label="Choose a plan or set your own" value={f.preset} onChange={(e) => pickPreset(e.target.value)} options={PRESETS.map(([v, l]) => ({ value: v, label: l }))} />
          <div className="mt-4 grid gap-4 sm:grid-cols-3">
            <Input noCount label="Bounty (₹)" type="number" min={0} max={5000} value={f.bounty_inr} onChange={(e) => set({ preset: 'custom', bounty_inr: e.target.value })} />
            <Input noCount label="Share of payments (%)" type="number" min={0} max={100} value={f.share_pct} onChange={(e) => set({ preset: 'custom', share_pct: e.target.value })} />
            <Input noCount label="For how many months" type="number" min={0} max={60} value={f.share_months} onChange={(e) => set({ preset: 'custom', share_months: e.target.value })} />
          </div>
          <p className="mt-3 text-xs text-ink-500">The bounty is paid once for each creator who becomes active (published a page and connected an account, scheduled a post, added a product or made a form). The share is taken from each plan payment before GST, from the creator’s first payment.</p>
        </div>

        <div className={section}>
          <label className="flex items-center gap-2 font-semibold"><input type="checkbox" className="size-4 accent-ink" checked={f.withCoupon} onChange={(e) => set({ withCoupon: e.target.checked })} /> Give their audience a coupon</label>
          {f.withCoupon && (
            <>
              <div className="mt-4 grid gap-4 sm:grid-cols-3">
                <Input noCount label="Coupon code" value={f.couponCode} maxLength={24} placeholder={`${slug(f.name) || 'rahul'}20`} error={err('couponCode')} onChange={(e) => set({ couponCode: e.target.value.toLowerCase().replace(/[^a-z0-9]/g, '') })} />
                <Select label="Discount type" value={f.couponKind} onChange={(e) => set({ couponKind: e.target.value })} options={[{ value: 'percent', label: '% off' }, { value: 'amount', label: '₹ off' }]} />
                <Input noCount label={f.couponKind === 'percent' ? 'Percent off' : 'Amount off (₹)'} type="number" min={1} value={f.couponValue} error={err('couponValue')} onChange={(e) => set({ couponValue: e.target.value })} />
                <Select label="For which plan" value={f.couponPlans} onChange={(e) => set({ couponPlans: e.target.value })} options={[{ value: 'both', label: 'Creator and Pro' }, { value: 'pro', label: 'Creator only' }, { value: 'business', label: 'Pro only' }]} />
                <Select label="Billing period" value={f.couponPeriod} onChange={(e) => set({ couponPeriod: e.target.value })} options={[{ value: 'any', label: 'Any period' }, { value: 'month', label: 'Monthly only' }, { value: 'half', label: '6 months only' }, { value: 'year', label: 'Yearly only' }]} />
                <Input noCount label="Max uses (empty = none)" type="number" min={1} value={f.couponMax} onChange={(e) => set({ couponMax: e.target.value })} />
                <Input noCount label="Valid until (optional)" type="date" value={f.couponExpires} onChange={(e) => set({ couponExpires: e.target.value })} />
                <Input noCount label="Monthly plan: discounted payments" type="number" min={1} max={60} placeholder="empty = every payment" value={f.cyclesMonth} onChange={(e) => set({ cyclesMonth: e.target.value })} />
                <Input noCount label="Yearly plan: discounted payments" type="number" min={1} max={10} placeholder="empty = every payment" value={f.cyclesYear} onChange={(e) => set({ cyclesYear: e.target.value })} />
              </div>
              <p className="mt-3 text-xs text-ink-500">The amount comes off the plan price before GST (percent off can be 90 at most). With the numbers above, a person who buys a monthly plan gets the discount on their first {f.cyclesMonth || 'every'} monthly payment{f.cyclesMonth === '1' ? '' : 's'}, and one who buys a yearly plan on their first {f.cyclesYear || 'every'} yearly payment{f.cyclesYear === '1' ? '' : 's'}. After that the plan continues at the full price. The coupon only works while the partner is active. Leave the code empty to skip the coupon.</p>
            </>
          )}
        </div>

        {error && <Alert>{error}</Alert>}
        <div className="flex justify-end gap-2">
          <Button variant="ghost" onClick={onClose}>Cancel</Button>
          <Button loading={busy} onClick={create}>Create partner</Button>
        </div>
      </div>
    </Modal>
  )
}

function PartnerDetail({ partner, onClose, onChanged, copy }) {
  const toast = useToast()
  const [tab, setTab] = useState('terms')
  const [f, setF] = useState(null)
  const [people, setPeople] = useState(null)
  const [payouts, setPayouts] = useState(null)
  const [coupons, setCoupons] = useState(null)
  const [amount, setAmount] = useState('')
  const [reference, setReference] = useState('')
  const [pw, setPw] = useState('')
  const [busy, setBusy] = useState('')
  const [error, setError] = useState('')

  useEffect(() => {
    if (!partner) return
    setTab('terms')
    setF({ name: partner.name, contact: partner.contact || '', note: partner.note || '', bounty_inr: partner.bounty_inr, share_pct: partner.share_pct, share_months: partner.share_months, status: partner.status })
    setAmount(String(Number(partner.owed) > 0 ? Number(partner.owed) : ''))
    setReference('')
    setPw('')
    setError('')
    setPeople(null)
    setPayouts(null)
    setCoupons(null)
    supabase.rpc('admin_partner_referrals', { p_partner: partner.id }).then(({ data }) => setPeople(data || []))
    supabase.rpc('admin_partner_payouts', { p_partner: partner.id }).then(({ data }) => setPayouts(data || []))
    supabase.from('plan_coupons').select('*').eq('partner_id', partner.id).order('created_at', { ascending: false }).then(({ data }) => setCoupons(data || []))
  }, [partner])

  if (!partner || !f) return <Modal open={false} onClose={onClose} title="" />
  const set = (patch) => setF((x) => ({ ...x, ...patch }))

  async function run(key, fn, done) {
    setBusy(key)
    setError('')
    try {
      await fn()
      toast(done)
      onChanged()
    } catch (e) {
      setError(e.message || errorMessage(e))
    }
    setBusy('')
  }

  const save = () => run('save', async () => {
    const { error: err } = await supabase.rpc('admin_update_partner', {
      p_id: partner.id, p_name: f.name, p_contact: f.contact, p_note: f.note, p_bounty: Number(f.bounty_inr), p_share: Number(f.share_pct), p_months: Number(f.share_months), p_status: f.status,
    })
    if (err) throw err
  }, 'Saved')

  const payout = () => {
    if (!(Number(amount) > 0)) return setError('Enter how much you sent, above zero.')
    return run('payout', async () => {
    const { error: err } = await supabase.rpc('admin_record_partner_payout', { p_partner: partner.id, p_amount: Number(amount), p_reference: reference, p_note: null })
    if (err) throw err
    setReference('')
    const { data } = await supabase.rpc('admin_partner_payouts', { p_partner: partner.id })
    setPayouts(data || [])
  }, 'Payout recorded')
  }

  const resetPw = () => {
    if (pw.length < MIN_PASSWORD) return setError(`The password needs at least ${MIN_PASSWORD} characters (now ${pw.length}).`)
    return run('pw', async () => {
      await invokeFunction('partners', { action: 'reset_password', partner_id: partner.id, password: pw })
      setPw('')
    }, 'New password set. Send it to the partner.')
  }

  const toggleCoupon = (c) => run(`c${c.id}`, async () => {
    const next = c.status === 'active' ? 'paused' : 'active'
    const { error: err } = await supabase.from('plan_coupons').update({ status: next }).eq('id', c.id)
    if (err) throw err
    setCoupons((list) => list.map((x) => (x.id === c.id ? { ...x, status: next } : x)))
  }, 'Coupon updated')

  return (
    <Modal open onClose={onClose} title={`${partner.name} · ${partner.code}`} wide>
      <div className="space-y-4">
        <div className="flex flex-wrap items-center gap-2 text-sm">
          <Badge tone={STATUS[partner.status][0]}>{STATUS[partner.status][1]}</Badge>
          <span className="text-ink-600">{partner.email}</span>
          <button type="button" onClick={() => copy(linkOf(partner.code))} className="inline-flex items-center gap-1 font-semibold underline underline-offset-2"><Copy className="size-3.5" /> Copy link</button>
          <span className="text-ink-500">UPI: {partner.upi_id || 'not added yet'}</span>
        </div>
        <Tabs label="Partner" value={tab} onChange={setTab} tabs={[['terms', 'Terms'], ['people', `Creators (${partner.signups})`], ['money', `Money (${inr(partner.owed)} owed)`], ['coupons', `Coupons (${partner.coupons})`], ['password', 'Password']].map(([key, label]) => ({ key, label }))} />

        {tab === 'terms' && (
          <div className="grid gap-3">
            <div className="grid gap-3 sm:grid-cols-2">
              <Input label="Name" value={f.name} onChange={(e) => set({ name: e.target.value })} />
              <Input label="Instagram or phone" value={f.contact} onChange={(e) => set({ contact: e.target.value })} />
            </div>
            <Textarea label="Note for yourself" rows={2} maxLength={1000} value={f.note} onChange={(e) => set({ note: e.target.value })} />
            <div className="grid gap-3 sm:grid-cols-3">
              <Input label="Bounty per activated creator (₹)" type="number" min={0} max={5000} value={f.bounty_inr} onChange={(e) => set({ bounty_inr: e.target.value })} />
              <Input label="Share of each payment (%)" type="number" min={0} max={100} value={f.share_pct} onChange={(e) => set({ share_pct: e.target.value })} />
              <Input label="For how many months" type="number" min={0} max={60} value={f.share_months} onChange={(e) => set({ share_months: e.target.value })} />
            </div>
            <Select label="Status" value={f.status} onChange={(e) => set({ status: e.target.value })} options={[{ value: 'active', label: 'Active: earning, link and coupons work' }, { value: 'paused', label: 'Paused: no new signups or coupon use, earnings on existing creators continue' }, { value: 'stopped', label: 'Stopped: nothing new works and nothing more is earned' }]} />
            <p className="text-xs text-ink-500">New terms apply to money earned from now on. What was already earned stays.</p>
            <div><Button loading={busy === 'save'} onClick={save}>Save changes</Button></div>
          </div>
        )}

        {tab === 'people' && (
          people === null ? <div className="grid h-24 place-items-center"><Spinner /></div> : people.length === 0 ? <p className="text-sm text-ink-500">Nobody has signed up with this link yet.</p> : (
            <DataTable bare rows={people} rowKey={(r) => r.email + r.created_at} minWidth={720} columns={[
              { key: 'n', label: 'Creator', value: (r) => r.name || r.email, render: (r) => <span>{r.name || '—'}<span className="block text-xs text-ink-500">{r.email}</span></span> },
              { key: 'c', label: 'Joined', value: (r) => r.created_at, render: (r) => day(r.created_at) },
              { key: 'v', label: 'Came by', value: (r) => r.via, render: (r) => (r.via === 'coupon' ? 'Coupon' : 'Link') },
              { key: 'a', label: 'Activated', value: (r) => r.activated_at || '', render: (r) => (r.activated_at ? <Badge tone="green">{day(r.activated_at)}</Badge> : <Badge>Not yet</Badge>) },
              { key: 'p', label: 'First payment', value: (r) => r.first_paid_at || '', render: (r) => (r.first_paid_at ? `${day(r.first_paid_at)} · ${r.plan}` : '—') },
            ]} />
          )
        )}

        {tab === 'money' && (
          <div className="space-y-4">
            <div className="grid grid-cols-3 gap-3 text-center text-sm">
              {[['Earned', inr(partner.earned)], ['Paid out', inr(partner.paid_out)], ['Owed', inr(partner.owed)]].map(([k, v]) => <div key={k} className="rounded-2xl bg-cream p-3"><p className="text-xs text-ink-500">{k}</p><p className="font-display text-xl font-bold">{v}</p></div>)}
            </div>
            <div className="grid gap-3 sm:grid-cols-[1fr_1fr_auto] sm:items-end">
              <Input noCount label="Amount you sent (₹)" type="number" min={0} value={amount} onChange={(e) => setAmount(e.target.value)} />
              <Input label="UPI reference (UTR)" value={reference} onChange={(e) => setReference(e.target.value)} />
              <Button loading={busy === 'payout'} onClick={payout}>Record payout</Button>
            </div>
            <p className="text-xs text-ink-500">Send the money to {partner.upi_id ? <b>{partner.upi_id}</b> : 'their UPI ID (they have not added one yet)'} from your own UPI app, then record it here.</p>
            {payouts === null ? <Spinner /> : payouts.length > 0 && (
              <DataTable bare rows={payouts} minWidth={520} columns={[
                { key: 'd', label: 'Date', value: (r) => r.created_at, render: (r) => day(r.created_at) },
                { key: 'a', label: 'Amount', align: 'right', value: (r) => Number(r.amount_inr), render: (r) => inr(r.amount_inr) },
                { key: 'u', label: 'Sent to', value: (r) => r.upi_id || '', render: (r) => r.upi_id || '—' },
                { key: 'r', label: 'Reference', value: (r) => r.reference || '', render: (r) => r.reference || '—' },
              ]} />
            )}
          </div>
        )}

        {tab === 'coupons' && (
          coupons === null ? <Spinner /> : coupons.length === 0 ? <p className="text-sm text-ink-500">No coupon yet. Create one under Money, Coupons, and choose this partner.</p> : (
            <DataTable bare rows={coupons} minWidth={640} columns={[
              { key: 'c', label: 'Code', value: (r) => r.code, className: 'font-semibold', render: (r) => r.code.toUpperCase() },
              { key: 'd', label: 'Discount', value: (r) => r.percent_off || r.amount_off_inr, render: (r) => (r.percent_off ? `${Number(r.percent_off)}% off` : `${inr(r.amount_off_inr)} off`) },
              { key: 'u', label: 'Used', value: (r) => r.used_count, render: (r) => `${r.used_count}${r.max_uses ? ` of ${r.max_uses}` : ''}` },
              { key: 's', label: 'Status', value: (r) => r.status, render: (r) => <Badge tone={STATUS[r.status][0]}>{STATUS[r.status][1]}</Badge> },
              { key: 'a', label: '', value: () => '', render: (r) => <Button size="sm" variant="outline" loading={busy === `c${r.id}`} onClick={() => toggleCoupon(r)}>{r.status === 'active' ? 'Pause' : 'Activate'}</Button> },
            ]} />
          )
        )}

        {tab === 'password' && (
          <div className="space-y-3">
            {partner.reset_requested && <Alert tone="info">This partner asked for a password reset.</Alert>}
            <div className="grid gap-3 sm:grid-cols-[1fr_auto_auto] sm:items-end">
              <Input noCount label="New password" value={pw} onChange={(e) => setPw(e.target.value)} hint={`At least ${MIN_PASSWORD} characters. Send it to the partner yourself.`} />
              <Button variant="outline" onClick={() => setPw(makePassword())}><RefreshCw className="size-4" /> Make one</Button>
              <Button loading={busy === 'pw'} onClick={resetPw}><KeyRound className="size-4" /> Set password</Button>
            </div>
          </div>
        )}
        {error && <Alert>{error}</Alert>}
      </div>
    </Modal>
  )
}
