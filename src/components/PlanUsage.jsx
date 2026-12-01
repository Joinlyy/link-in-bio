import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { Gauge } from 'lucide-react'
import { supabase } from '../lib/supabase'
import { useAuth } from '../context/AuthContext'
import { usePlan } from '../lib/usePlan'
import { Card } from './ui'

const NEXT = { free: 'pro', pro: 'business' }
const num = (v) => (typeof v === 'number' ? v : null)

/**
 * "720 of 1,000 DMs used this month" meters for the limits of the creator's plan, with a short upgrade prompt
 * when one of them reaches 80% or 100%. Only limits that exist on the plan are shown. The database enforces every limit.
 */
export default function PlanUsage({ pageId }) {
  const { user } = useAuth()
  const { plan, features: f } = usePlan()
  const [use, setUse] = useState(null)
  const [next, setNext] = useState(null)

  const planId = plan?.plan
  useEffect(() => {
    if (!planId) return
    let alive = true
    ;(async () => {
      const [dms, rules, prods, allow, nextPlan] = await Promise.all([
        supabase.rpc('dm_sent_this_month', { p_owner: user.id }),
        supabase.from('dm_rules').select('id', { count: 'exact', head: true }).eq('owner_id', user.id).eq('is_active', true),
        supabase.from('products').select('id', { count: 'exact', head: true }).eq('page_id', pageId).eq('is_published', true),
        supabase.rpc('my_post_allowance'),
        NEXT[planId] ? supabase.from('plans').select('name, features').eq('id', NEXT[planId]).maybeSingle() : Promise.resolve({ data: null }),
      ])
      if (!alive) return
      setUse({ dms: dms.data ?? 0, rules: rules.count ?? 0, prods: prods.count ?? 0, allow: allow.data || null })
      setNext(nextPlan.data)
    })()
    return () => { alive = false }
  }, [planId, user.id, pageId])

  if (!use || !plan) return null
  const nf = next?.features || {}
  const nextName = next?.name || 'a higher plan'
  const fmt = (n) => Number(n).toLocaleString('en-IN')
  const a = use.allow

  // Each meter: what is used, the plan's limit, and the one-sentence reason to move up
  const meters = [
    { key: 'dm', label: 'DMs sent this month', noun: 'monthly DMs', used: use.dms, limit: num(f.dm_monthly_limit), to: 'Instagram DMs stop going out at the limit',
      why: nf.dm_monthly_limit == null ? `${nextName} has no monthly DM limit.` : `${nextName} sends up to ${fmt(nf.dm_monthly_limit)} DMs a month.` },
    { key: 'auto', label: 'Comment → DM automations on', noun: 'comment → DM automations', used: use.rules, limit: num(f.max_automations),
      why: nf.max_automations == null ? `${nextName} has unlimited automations.` : `${nextName} allows ${fmt(nf.max_automations)} automations.` },
    { key: 'prod', label: 'Live products', noun: 'live products', used: use.prods, limit: num(f.max_products),
      why: nf.max_products == null ? `${nextName} has no product limit.` : `${nextName} lets you list ${fmt(nf.max_products)} products.` },
    { key: 'post', label: 'Scheduled posts this month', noun: 'monthly scheduled posts', used: a?.posts_this_month ?? 0, limit: num(a?.posts_per_month),
      why: nf.schedule_posts_per_month == null ? `${nextName} has no monthly post limit.` : `${nextName} schedules ${fmt(nf.schedule_posts_per_month)} posts a month.` },
  ].filter((m) => m.limit != null && m.limit > 0)

  if (meters.length === 0) return null
  const pct = (m) => Math.min(100, Math.round((m.used / m.limit) * 100))
  const worst = meters.reduce((w, m) => (pct(m) > pct(w) ? m : w), meters[0])
  // The card stays out of the way until a limit is close
  if (pct(worst) < 75) return null
  const hot = Boolean(NEXT[planId])
  const full = pct(worst) >= 100

  return (
    <Card className="p-5 sm:p-6">
      <div className="flex items-center justify-between gap-2">
        <p className="flex items-center gap-2 font-display text-lg font-bold"><Gauge className="size-5" /> Your {plan.plan === 'free' ? 'Starter' : ''} plan usage</p>
        {NEXT[planId] && <Link to="/dashboard/billing" className="text-sm font-semibold underline underline-offset-2">See plans</Link>}
      </div>

      {hot && (
        <div className={`mt-3 rounded-2xl px-4 py-3 text-sm font-medium ${full ? 'bg-red-100 text-ink' : 'bg-lime-200 text-ink'}`}>
          <b>{full ? `You have used all of your ${worst.noun}.` : `You have used ${pct(worst)}% of your ${worst.noun}.`}</b>{' '}
          {worst.why}{' '}
          <Link to="/dashboard/billing" className="font-semibold whitespace-nowrap underline underline-offset-2">Upgrade</Link>
        </div>
      )}

      <ul className="mt-4 grid gap-4 sm:grid-cols-2">
        {meters.map((m) => {
          const p = pct(m)
          return (
            <li key={m.key}>
              <div className="flex items-baseline justify-between gap-2 text-sm">
                <span className="font-semibold">{m.label}</span>
                <span className="text-ink-600">{fmt(m.used)} of {fmt(m.limit)}</span>
              </div>
              <div className="mt-1.5 h-2.5 overflow-hidden rounded-full bg-cream" role="progressbar" aria-valuenow={m.used} aria-valuemin={0} aria-valuemax={m.limit} aria-label={m.label}>
                <div className={`h-full rounded-full ${p >= 100 ? 'bg-rose' : p >= 75 ? 'bg-lime' : 'bg-ink'}`} style={{ width: `${Math.max(p, m.used > 0 ? 3 : 0)}%` }} />
              </div>
            </li>
          )
        })}
      </ul>
    </Card>
  )
}
