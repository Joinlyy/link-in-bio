// Super admin tools for influencer partners.
//   POST { action: 'create', name, email, password, code, contact?, note?, bounty_inr, share_pct, share_months,
//          coupon?: { code, label?, percent_off? | amount_off_inr?, plans?, period?, max_uses?, expires_at? } }
//        makes the partner's sign-in (role "partner"), the partner record and, if asked, a plan coupon for their audience.
//   POST { action: 'reset_password', partner_id, password }   the super admin sets a new password for a partner who asked.
// Only an active super admin can call it. Partners cannot create themselves: the "partner" mark is app metadata that only this function sets.
import type { SupabaseClient } from 'npm:@supabase/supabase-js@2'
import { adminClient, handle, HttpError, json, requireUser } from '../_shared/utils.ts'

async function requireAdmin(req: Request, db: SupabaseClient) {
  const user = await requireUser(req, db)
  const { data: p } = await db.from('profiles').select('role, status').eq('id', user.id).maybeSingle()
  if (p?.role !== 'admin' || p?.status !== 'active') throw new HttpError(403, 'Not allowed')
  return user
}

const audit = (db: SupabaseClient, actor: string, action: string, id: string, details: Record<string, unknown>) =>
  db.from('admin_audit').insert({ actor_id: actor, action, target_table: 'partners', target_id: id, details })

const num = (v: unknown, min: number, max: number, label: string) => {
  const n = Number(v)
  if (!Number.isFinite(n) || n < min || n > max) throw new HttpError(400, `${label} must be between ${min} and ${max}`)
  return n
}

Deno.serve(handle(async (req) => {
  const db = adminClient()
  const admin = await requireAdmin(req, db)
  const body = await req.json().catch(() => ({}))

  if (body.action === 'create') {
    const name = String(body.name ?? '').trim()
    const email = String(body.email ?? '').trim().toLowerCase()
    const password = String(body.password ?? '')
    const code = String(body.code ?? '').trim().toLowerCase()
    if (name.length < 1 || name.length > 100) throw new HttpError(400, 'Enter the partner’s name')
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) throw new HttpError(400, 'Enter a valid email address')
    if (password.length < 8) throw new HttpError(400, `The password needs at least 8 characters (now ${password.length})`)
    if (!/^[a-z0-9]{3,20}$/.test(code)) throw new HttpError(400, 'The code must be 3 to 20 letters or digits')
    const terms = {
      bounty_inr: num(body.bounty_inr ?? 30, 0, 5000, 'The bounty'),
      share_pct: num(body.share_pct ?? 30, 0, 100, 'The share'),
      share_months: Math.round(num(body.share_months ?? 12, 0, 60, 'The months')),
    }
    const { data: clash } = await db.from('profiles').select('id').eq('referral_code', code).maybeSingle()
    if (clash) throw new HttpError(409, 'That code is already used. Pick another.')
    const { data: codeUsed } = await db.from('partners').select('id').eq('code', code).maybeSingle()
    if (codeUsed) throw new HttpError(409, 'That code is already used by another partner')

    const c = body.coupon && typeof body.coupon === 'object' ? body.coupon : null
    let coupon: Record<string, unknown> | null = null
    if (c && String(c.code ?? '').trim()) {
      const ccode = String(c.code).trim().toLowerCase()
      if (!/^[a-z0-9]{3,24}$/.test(ccode)) throw new HttpError(400, 'The coupon code must be 3 to 24 letters or digits')
      const pct = c.percent_off ? num(c.percent_off, 1, 90, 'The coupon percentage') : null
      const amt = c.amount_off_inr ? num(c.amount_off_inr, 1, 5000, 'The coupon amount') : null
      if ((pct === null) === (amt === null)) throw new HttpError(400, 'Give the coupon either a percentage or an amount')
      const plans = Array.isArray(c.plans) && c.plans.length ? c.plans.filter((p: string) => ['pro', 'business'].includes(p)) : ['pro', 'business']
      coupon = {
        code: ccode, label: String(c.label ?? '').slice(0, 100) || null, percent_off: pct, amount_off_inr: amt, plans,
        period: ['any', 'month', 'half', 'year'].includes(String(c.period)) ? String(c.period) : 'any',
        max_uses: c.max_uses ? Math.round(num(c.max_uses, 1, 100000, 'The coupon uses')) : null,
        cycles_month: c.cycles_month === null || c.cycles_month === '' ? null : Math.round(num(c.cycles_month ?? 6, 1, 60, 'The monthly payments')),
        cycles_half: c.cycles_half === null || c.cycles_half === '' ? null : Math.round(num(c.cycles_half ?? 1, 1, 20, 'The 6 month payments')),
        cycles_year: c.cycles_year === null || c.cycles_year === '' ? null : Math.round(num(c.cycles_year ?? 1, 1, 10, 'The yearly payments')),
        expires_at: c.expires_at ? new Date(String(c.expires_at)).toISOString() : null,
      }
      const { data: used } = await db.from('plan_coupons').select('id').eq('code', ccode).maybeSingle()
      if (used) throw new HttpError(409, 'That coupon code already exists')
    }

    // Marks the new account as a partner from its first moment (see the partner_invites migration)
    await db.from('partner_invites').upsert({ email })
    const { data: made, error: createErr } = await db.auth.admin.createUser({
      email, password, email_confirm: true, app_metadata: { partner: true }, user_metadata: { full_name: name },
    })
    await db.from('partner_invites').delete().eq('email', email)
    if (createErr || !made.user) throw new HttpError(400, createErr?.message || 'Could not create the sign-in')
    const { data: partner, error: pErr } = await db.from('partners').insert({
      user_id: made.user.id, code, name, contact: String(body.contact ?? '').slice(0, 200) || null, note: String(body.note ?? '').slice(0, 1000) || null, ...terms,
    }).select('id').single()
    if (pErr || !partner) {
      await db.auth.admin.deleteUser(made.user.id)
      throw new HttpError(400, pErr?.message || 'Could not create the partner')
    }
    if (coupon) {
      const { error: cErr } = await db.from('plan_coupons').insert({ ...coupon, partner_id: partner.id })
      if (cErr) throw new HttpError(400, `The partner was created, but the coupon was not: ${cErr.message}`)
    }
    await audit(db, admin.id, 'partner_created', partner.id, { code, email, ...terms, coupon: coupon?.code ?? null })
    return json({ ok: true, id: partner.id })
  }

  if (body.action === 'reset_password') {
    const password = String(body.password ?? '')
    if (password.length < 8) throw new HttpError(400, `The password needs at least 8 characters (now ${password.length})`)
    const { data: p } = await db.from('partners').select('id, user_id').eq('id', String(body.partner_id ?? '')).maybeSingle()
    if (!p) throw new HttpError(404, 'Partner not found')
    const { error } = await db.auth.admin.updateUserById(p.user_id, { password })
    if (error) throw new HttpError(400, error.message)
    await db.from('partner_reset_requests').update({ resolved_at: new Date().toISOString() }).eq('partner_id', p.id).is('resolved_at', null)
    await audit(db, admin.id, 'partner_password_reset', p.id, {})
    return json({ ok: true })
  }

  throw new HttpError(400, 'Unknown action')
}))
