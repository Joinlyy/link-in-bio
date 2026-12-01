import { useEffect, useState } from 'react'
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom'
import { askConfirm } from '../../components/ui'
import { Activity, Gauge, Handshake, LifeBuoy, LogOut, Users, Wallet } from 'lucide-react'
import { useAuth } from '../../context/AuthContext'
import { Logo } from '../../components/icons'
import { APP_NAME } from '../../lib/config'
import { supabase } from '../../lib/supabase'
import PasswordBanner from '../../components/SetPassword'

// Six modules. A module with several pages shows them as tabs at the top.
const NAV = [
  { key: 'overview', label: 'Overview', icon: Gauge, tabs: [['/admin', 'Overview']] },
  { key: 'creators', label: 'Creators', icon: Users, tabs: [['/admin/creators', 'Creators'], ['/admin/reports', 'Reports'], ['/admin/fraud', 'Fraud flags'], ['/admin/domains', 'Domains & links']] },
  { key: 'support', label: 'Support', icon: LifeBuoy, badge: 'tickets', tabs: [['/admin/support', 'Buyer support', 'tickets'], ['/admin/messages', 'Creator messages'], ['/admin/disputes', 'Disputes']] },
  { key: 'money', label: 'Money', icon: Wallet, tabs: [['/admin/money', 'Money'], ['/admin/orders', 'Orders'], ['/admin/payouts', 'Creator payouts'], ['/admin/subscriptions', 'Subscriptions'], ['/admin/plans', 'Plans & pricing'], ['/admin/coupons', 'Coupons'], ['/admin/razorpay', 'Razorpay']] },
  { key: 'growth', label: 'Growth', icon: Handshake, badge: 'resets', tabs: [['/admin/partners', 'Partners', 'resets'], ['/admin/forms', 'Public forms']] },
  { key: 'system', label: 'System', icon: Activity, tabs: [['/admin/status', 'System status'], ['/admin/audit', 'Audit log']] },
]
const onTab = (path, to) => (to === '/admin' ? path === '/admin' : path === to || path.startsWith(`${to}/`))
const moduleOf = (path) => NAV.find((m) => m.tabs.some(([to]) => onTab(path, to))) || NAV[0]

const IDLE_MS = 30 * 60 * 1000 // signed out after 30 minutes without activity

export default function AdminLayout() {
  const { profile, signOut } = useAuth()
  async function confirmSignOut() {
    if (await askConfirm({ title: 'Sign out?', message: 'You will need to sign in again to open your dashboard.', confirmLabel: 'Sign out', danger: false })) signOut()
  }
  const [tickets, setTickets] = useState(0)
  const [resets, setResets] = useState(0)
  const { pathname } = useLocation()
  const current = moduleOf(pathname)
  const counts = { tickets, resets }

  // Admin sessions end on their own when left open
  useEffect(() => {
    let timer
    const reset = () => {
      clearTimeout(timer)
      timer = setTimeout(signOut, IDLE_MS)
    }
    const events = ['pointerdown', 'keydown', 'scroll', 'visibilitychange']
    events.forEach((e) => window.addEventListener(e, reset, { passive: true }))
    reset()
    return () => {
      clearTimeout(timer)
      events.forEach((e) => window.removeEventListener(e, reset))
    }
  }, [signOut])

  // Each admin sign-in goes in the audit log
  useEffect(() => {
    supabase.rpc('admin_log_login').then(() => {}) // the request only runs once it is awaited
  }, [])

  // Open buyer requests, shown next to the menu item
  useEffect(() => {
    const load = () => {
      supabase.from('support_tickets').select('id', { count: 'exact', head: true }).neq('status', 'resolved').then(({ count }) => setTickets(count || 0))
      supabase.rpc('admin_partner_reset_requests').then(({ data }) => setResets(data?.length || 0))
    }
    load()
    const timer = setInterval(load, 60000)
    return () => clearInterval(timer)
  }, [])
  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-[1440px] flex-col gap-4 p-3 sm:p-4 lg:flex-row">
      <aside className="flex shrink-0 flex-col gap-3 rounded-3xl bg-ink p-4 text-white lg:sticky lg:top-4 lg:h-[calc(100dvh-2rem)] lg:w-[260px]">
        <div className="flex items-center justify-between gap-3 px-1 lg:pt-1 lg:pb-5">
          <Link to="/admin" className="flex items-center gap-3">
            <span className="rounded-full ring-2 ring-lime"><Logo size={40} /></span>
            <span>
              <span className="block font-display text-lg leading-tight font-semibold">{APP_NAME}</span>
              <span className="block text-xs font-semibold tracking-widest text-lime uppercase">Super admin</span>
            </span>
          </Link>
          <button type="button" onClick={confirmSignOut} className="grid size-10 place-items-center rounded-full bg-white/10 lg:hidden" aria-label="Sign out">
            <LogOut className="size-4" />
          </button>
        </div>
        <nav className="scrollbar-none -mx-1 flex gap-1 overflow-x-auto px-1 lg:mx-0 lg:flex-1 lg:flex-col lg:px-0" aria-label="Admin">
          {NAV.map((n) => {
            const active = n.key === current.key
            const count = n.badge ? counts[n.badge] : 0
            return (
              <Link key={n.key} to={n.tabs[0][0]} className={`flex shrink-0 items-center gap-3 rounded-2xl px-4 py-3 text-[15px] font-medium transition ${active ? 'bg-lime text-ink' : 'text-white/70 hover:bg-white/10 hover:text-white'}`}>
                <n.icon className="size-[18px]" />
                {n.label}
                {count > 0 && <span className="ml-auto rounded-full bg-rose px-2 py-0.5 text-xs font-bold text-white">{count}</span>}
              </Link>
            )
          })}
        </nav>
        <div className="hidden rounded-2xl bg-white/5 p-3 lg:block">
          <p className="truncate text-sm font-semibold">{profile?.full_name || 'Admin'}</p>
          <p className="truncate text-xs text-white/50">{profile?.email}</p>
          <div className="mt-2 flex gap-3 text-xs font-semibold text-white/70">
            <button type="button" onClick={confirmSignOut} className="inline-flex items-center gap-1 hover:text-white"><LogOut className="size-3.5" /> Sign out</button>
          </div>
        </div>
      </aside>
      <main className="min-w-0 flex-1 space-y-4">
        <PasswordBanner />
        {current.tabs.length > 1 && (
          <nav className="scrollbar-none flex gap-1.5 overflow-x-auto rounded-full bg-white p-1.5 shadow-soft" aria-label={`${current.label} pages`}>
            {current.tabs.map(([to, label, badge]) => (
              <NavLink key={to} to={to} end className={({ isActive }) => `flex shrink-0 items-center gap-2 rounded-full px-4 py-2 text-sm font-semibold transition ${isActive ? 'bg-ink text-white' : 'text-ink-600 hover:bg-cream'}`}>
                {label}
                {badge && counts[badge] > 0 && <span className="rounded-full bg-rose px-1.5 py-0.5 text-[11px] font-bold text-white">{counts[badge]}</span>}
              </NavLink>
            ))}
          </nav>
        )}
        <Outlet />
      </main>
    </div>
  )
}
