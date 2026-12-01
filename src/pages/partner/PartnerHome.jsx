import { useCallback, useEffect, useState } from 'react'
import { Check, Copy, LogOut } from 'lucide-react'
import { useAuth } from '../../context/AuthContext'
import { errorMessage, supabase } from '../../lib/supabase'
import { Logo } from '../../components/icons'
import { Alert, Badge, Button, Card, Input, PasswordInput, Spinner, askConfirm, useToast } from '../../components/ui'
import { APP_NAME } from '../../lib/config'

const inr = (n) => `₹${Number(n || 0).toLocaleString('en-IN', { maximumFractionDigits: 2 })}`
const day = (d) => new Date(d).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })

/** The partner's own page: their link and coupons, how many creators they brought, what they earned and what is paid */
export default function PartnerHome() {
  const { signOut, profile } = useAuth()
  const toast = useToast()
  const [p, setP] = useState(undefined)
  const [coupons, setCoupons] = useState([])
  const [upi, setUpi] = useState('')
  const [upiName, setUpiName] = useState('')
  const [pw, setPw] = useState('')
  const [busy, setBusy] = useState('')

  const load = useCallback(async () => {
    const [{ data }, { data: c }] = await Promise.all([supabase.rpc('my_partner'), supabase.rpc('my_partner_coupons')])
    setP(data || null)
    setCoupons(c || [])
    if (data) {
      setUpi(data.upi_id || '')
      setUpiName(data.upi_name || '')
    }
  }, [])
  useEffect(() => {
    load()
  }, [load])

  async function out() {
    if (await askConfirm({ title: 'Sign out?', message: 'You will need to sign in again to see your numbers.', confirmLabel: 'Sign out', danger: false })) signOut()
  }
  async function copy(text) {
    try {
      await navigator.clipboard.writeText(text)
      toast('Copied')
    } catch {
      toast(text)
    }
  }
  async function saveUpi() {
    setBusy('upi')
    const { error } = await supabase.rpc('partner_set_upi', { p_upi: upi, p_name: upiName })
    setBusy('')
    if (error) return toast(errorMessage(error), 'error')
    toast('Payout UPI ID saved')
    load()
  }
  async function savePw() {
    if (pw.length < 8) return toast(`The password needs at least 8 characters (now ${pw.length}).`, 'error')
    setBusy('pw')
    const { error } = await supabase.auth.updateUser({ password: pw })
    setBusy('')
    if (error) return toast(error.message, 'error')
    setPw('')
    toast('Password changed')
  }

  if (p === undefined) return <div className="grid min-h-dvh place-items-center"><Spinner /></div>
  const link = `${window.location.origin}/?ref=${p?.code}`

  return (
    <div className="mx-auto min-h-dvh max-w-4xl space-y-4 p-3 sm:p-5">
      <header className="flex items-center justify-between gap-3 rounded-3xl bg-ink p-4 text-white">
        <div className="flex items-center gap-3">
          <span className="rounded-full ring-2 ring-lime"><Logo size={40} /></span>
          <span>
            <span className="block font-display text-lg leading-tight font-semibold">{APP_NAME}</span>
            <span className="block text-xs font-semibold tracking-widest text-lime uppercase">Partner</span>
          </span>
        </div>
        <button type="button" onClick={out} className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-4 py-2 text-sm font-semibold hover:bg-white/20"><LogOut className="size-4" /> Sign out</button>
      </header>

      {!p ? (
        <Alert>Your partner details were not found. Please contact {APP_NAME}.</Alert>
      ) : (
        <>
          <div>
            <h1 className="font-display text-3xl font-bold">Hi, {p.name.split(' ')[0] || profile?.full_name}.</h1>
            <p className="mt-1 text-ink-600">Share your link. When a creator signs up and starts using {APP_NAME}, you earn.</p>
          </div>

          {p.status !== 'active' && (
            <Alert tone="info">{p.status === 'paused' ? 'Your partnership is paused. New signups are not counted and your coupons are off for now, but earnings on creators you already brought continue.' : 'Your partnership has stopped. Nothing new is counted. You are still paid what you already earned.'}</Alert>
          )}

          <Card className="space-y-3 p-5 sm:p-7">
            <p className="eyebrow text-ink-500">Your link</p>
            <div className="flex flex-col gap-2 sm:flex-row">
              <input readOnly value={link} className="field flex-1 font-mono text-sm" aria-label="Your link" onFocus={(e) => e.target.select()} />
              <Button onClick={() => copy(link)}><Copy className="size-4" /> Copy link</Button>
            </div>
            <p className="text-sm text-ink-500">Your code is <b className="text-ink">{p.code}</b>. Everyone who signs up through this link is counted as yours for good.</p>
            {coupons.length > 0 && (
              <div className="grid gap-2 pt-2">
                <p className="text-sm font-semibold">Coupon for your audience</p>
                {coupons.map((c) => (
                  <div key={c.code} className="flex flex-wrap items-center gap-3 rounded-2xl bg-cream px-4 py-3 text-sm">
                    <b className="font-mono text-base">{c.code.toUpperCase()}</b>
                    <span>{c.percent_off ? `${Number(c.percent_off)}% off` : `${inr(c.amount_off_inr)} off`} {c.plans.length === 1 ? (c.plans[0] === 'pro' ? 'Creator plan' : 'Pro plan') : 'Creator and Pro plans'}</span>
                    <span className="text-ink-500">first {c.cycles_month ?? 'every'} monthly or {c.cycles_year ?? 'every'} yearly payment · used {c.used_count}{c.max_uses ? ` of ${c.max_uses}` : ''}{c.expires_at ? ` · until ${day(c.expires_at)}` : ''}</span>
                    <Badge tone={c.status === 'active' ? 'green' : 'neutral'}>{c.status}</Badge>
                    <button type="button" onClick={() => copy(c.code.toUpperCase())} className="ml-auto inline-flex items-center gap-1 text-xs font-semibold underline underline-offset-2"><Copy className="size-3.5" /> Copy</button>
                  </div>
                ))}
              </div>
            )}
          </Card>

          <div className="grid grid-cols-2 gap-3 lg:grid-cols-3">
            {[['Signed up', p.stats.signups, 'bg-white'], ['Activated', p.stats.activated, 'bg-lilac-100'], ['On a paid plan', p.stats.paid, 'bg-lime'], ['Earned', inr(p.stats.earned), 'bg-white'], ['Paid to you', inr(p.stats.paid_out), 'bg-white'], ['Owed to you', inr(p.stats.owed), 'bg-ink text-white']].map(([k, v, cls]) => (
              <div key={k} className={`rounded-3xl p-4 shadow-soft sm:p-5 ${cls}`}>
                <p className={`text-xs font-semibold ${cls.includes('text-white') ? 'text-white/60' : 'text-ink-500'}`}>{k}</p>
                <p className="mt-1.5 font-display text-3xl font-bold">{v}</p>
              </div>
            ))}
          </div>

          <Card className="p-5 sm:p-7">
            <p className="eyebrow text-ink-500">How you earn</p>
            <ul className="mt-3 space-y-2 text-[15px]">
              {Number(p.bounty_inr) > 0 && <li className="flex gap-2"><Check className="mt-1 size-4 shrink-0" /> <span><b>{inr(p.bounty_inr)}</b> for each creator who becomes active: they publish a page and connect an account, schedule a post, add a product or make a form.</span></li>}
              {Number(p.share_pct) > 0 && Number(p.share_months) > 0 && <li className="flex gap-2"><Check className="mt-1 size-4 shrink-0" /> <span><b>{Number(p.share_pct)}%</b> of each plan payment (before GST) of the creators you bring, for <b>{p.share_months} months</b> from their first payment.</span></li>}
              <li className="flex gap-2"><Check className="mt-1 size-4 shrink-0" /> <span>If a payment is refunded, the share on it is taken back. Payouts are sent to your UPI ID by {APP_NAME}.</span></li>
            </ul>
          </Card>

          <Card className="space-y-3 p-5 sm:p-7">
            <p className="eyebrow text-ink-500">Where we send your money</p>
            <div className="grid gap-3 sm:grid-cols-2">
              <Input label="Your UPI ID" placeholder="name@bank" value={upi} onChange={(e) => setUpi(e.target.value)} />
              <Input label="Name on the UPI account" value={upiName} onChange={(e) => setUpiName(e.target.value)} />
            </div>
            <Button loading={busy === 'upi'} onClick={saveUpi}>Save payout details</Button>
          </Card>

          {p.payouts.length > 0 && (
            <Card className="p-5 sm:p-7">
              <p className="eyebrow text-ink-500">Payments sent to you</p>
              <ul className="mt-3 divide-y divide-ink/5 text-sm">
                {p.payouts.map((x) => (
                  <li key={x.created_at + x.amount_inr} className="flex items-center justify-between gap-3 py-2.5">
                    <span>{day(x.created_at)}{x.reference && <span className="text-ink-500"> · ref {x.reference}</span>}</span>
                    <b>{inr(x.amount_inr)}</b>
                  </li>
                ))}
              </ul>
            </Card>
          )}

          <Card className="space-y-3 p-5 sm:p-7">
            <p className="eyebrow text-ink-500">Change your password</p>
            <div className="flex flex-col gap-2 sm:flex-row sm:items-end">
              <div className="flex-1"><PasswordInput label="New password" value={pw} onChange={(e) => setPw(e.target.value)} autoComplete="new-password" /></div>
              <Button variant="outline" loading={busy === 'pw'} onClick={savePw}>Change password</Button>
            </div>
            <p className="text-xs text-ink-500">At least 8 characters. If you forget it, ask for a reset on the sign-in page and the admin will send you a new one.</p>
          </Card>
        </>
      )}
    </div>
  )
}
