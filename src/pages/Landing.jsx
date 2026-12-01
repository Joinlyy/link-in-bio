import { Fragment, useEffect, useRef, useState } from 'react'
import { applySeo } from '../lib/seo'
import { useNavigate } from 'react-router-dom'
import {
  ArrowDown, ArrowUpRight, BellRing, CalendarClock, Check, ClipboardList, Handshake, IndianRupee,
  MessageCircle, Minus, Palette, Sparkles, TrendingUp, X, Zap,
} from 'lucide-react'
import PageRenderer from '../components/page/PageRenderer'
import PhoneFrame from '../components/PhoneFrame'
import { SiteFooter, SiteHeader } from '../components/SiteChrome'
import { InstagramIcon, LinkedinIcon, YoutubeIcon } from '../components/icons'
import { APP_NAME, INSTAGRAM_ENABLED, PUBLIC_DOMAIN, SUPABASE_KEY, SUPABASE_URL } from '../lib/config'
import { COMPARE, planDeal, shortFeatures } from '../lib/plans'
import { captureRef } from '../lib/referral'

const inTenDays = new Date(Date.now() + 10 * 86400000).toISOString().slice(0, 10)

const DEMO = {
  page: {
    id: 'demo',
    username: 'ayushpawar',
    display_name: 'Ayush Pawar',
    bio: 'Creator · Reels, growth tips and tools in Hindi & English 🚀',
    theme: { preset: 'cream' },
    language: 'en',
    socials: { instagram: 'ayushpawar', youtube: 'ayushpawar', whatsapp: '919999999999' },
    show_branding: true,
  },
  blocks: [
    { id: 'b1', type: 'link', data: { title: 'My Reels editing course — ₹499', url: 'https://example.com/course' } },
    { id: 'b2', type: 'webinar', data: { title: 'Live: Grow on Instagram in 30 days', date: inTenDays, time: '19:00', url: 'https://zoom.us' } },
    { id: 'b3', type: 'whatsapp', data: { title: 'Brand collabs on WhatsApp', phone: '9999999999' } },
    { id: 'b4', type: 'link', data: { title: 'Tools I use to edit my Reels', url: 'https://example.com/tools' } },
    { id: 'b5', type: 'lead_form', data: { title: 'Weekly creator tips', description: 'One simple growth tip every Sunday.', collect: 'email' } },
  ],
}

function ClaimBox({ dark = false }) {
  const [name, setName] = useState('')
  const navigate = useNavigate()
  const clean = name.toLowerCase().replace(/[^a-z0-9._]/g, '').slice(0, 30)
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault()
        navigate(`/signup${clean ? `?username=${clean}` : ''}`)
      }}
      className={`flex w-full max-w-md items-center gap-1 rounded-full p-1.5 pl-5 ${dark ? 'bg-white/10 ring-1 ring-white/15' : 'bg-white shadow-soft ring-1 ring-ink/5'}`}
    >
      <span className={`shrink-0 text-[15px] font-medium ${dark ? 'text-white/60' : 'text-ink-500'}`}>{PUBLIC_DOMAIN}/</span>
      <input
        value={clean}
        onChange={(e) => setName(e.target.value)}
        placeholder="yourname"
        aria-label="Choose your username"
        className={`h-11 min-w-0 flex-1 bg-transparent text-[15px] font-semibold outline-none ${dark ? 'text-white placeholder:text-white/40' : 'placeholder:text-ink-400'}`}
      />
      <button type="submit" className={`inline-flex h-11 shrink-0 items-center gap-1.5 rounded-full px-4 text-sm font-semibold sm:px-5 ${dark ? 'bg-lime text-ink' : 'bg-ink text-white'}`}>
        Claim <ArrowUpRight className="size-4" />
      </button>
    </form>
  )
}

function Hero() {
  return (
    <section className="card relative overflow-hidden mt-6">
      <div className="grid gap-10 p-6 sm:p-10 lg:grid-cols-[1.2fr_0.8fr] lg:gap-6 lg:p-14">
        <div className="relative z-10 flex flex-col">
          <div className="flex flex-wrap gap-2 sm:gap-2.5">
            <span className="inline-flex w-fit items-center gap-2 rounded-full bg-lilac-100 px-3.5 py-2 text-[13px] font-bold sm:px-4 sm:py-2 sm:text-[15px]">
              <Zap className="size-3.5 sm:size-4" /> For creators with less time
            </span>
            <span className="inline-flex w-fit items-center gap-2 rounded-full bg-lime px-3.5 py-2 text-[13px] font-bold sm:px-4 sm:py-2 sm:text-[15px]">
              <CalendarClock className="size-3.5 sm:size-4" /> Post scheduler free for 10 days
            </span>
            {INSTAGRAM_ENABLED && (
              <span className="inline-flex w-fit items-center gap-2 rounded-full bg-ink px-3.5 py-2 text-[13px] font-bold text-white sm:px-4 sm:py-2 sm:text-[15px]">
                <MessageCircle className="size-3.5 sm:size-4" /> Free comment to DM automation
              </span>
            )}
            <span className="inline-flex w-fit items-center gap-2 rounded-full bg-cream-200 px-3.5 py-2 text-[13px] font-bold sm:px-4 sm:py-2 sm:text-[15px]">
              <IndianRupee className="size-3.5 sm:size-4" /> Get paid by UPI
            </span>
          </div>
          <h1 className="display-lg mt-6">
            Create once.
            <br />
            <span className="display-italic">Post everywhere. Get paid.</span>
          </h1>
          <p className="mt-5 max-w-xl text-[17px] leading-relaxed text-ink-600 sm:text-lg">
            <b className="font-bold text-ink">Turn followers into customers with Joinlyy.</b> Build a fully customizable link in bio page for your Instagram, LinkedIn and YouTube profiles, schedule your posts and get paid by UPI. In Hindi and English.
          </p>
          <div className="relative mt-7 overflow-hidden rounded-3xl bg-lilac-100 p-5 sm:p-7 lg:mt-auto">
            <svg className="pointer-events-none absolute -right-10 -bottom-6 w-[420px] text-white/70" viewBox="0 0 400 120" fill="none" aria-hidden>
              <path d="M0 90 C 80 10, 140 130, 220 60 S 340 20, 400 70" stroke="currentColor" strokeWidth="14" strokeLinecap="round" />
            </svg>
            <p className="eyebrow relative text-ink-500">Claim your link</p>
            <div className="relative mt-3 flex flex-col gap-3 sm:flex-row sm:items-center">
              <ClaimBox />
            </div>
            <ul className="relative mt-4 flex flex-wrap gap-x-5 gap-y-1.5 text-sm font-medium text-ink-600">
              {['Free to start', 'Live in 2 minutes', 'No card needed'].map((t) => (
                <li key={t} className="flex items-center gap-1.5"><Check className="size-4 text-ink" strokeWidth={3} /> {t}</li>
              ))}
            </ul>
          </div>
        </div>
        <div className="relative flex items-center justify-center lg:justify-end">
          <div className="absolute top-6 right-0 size-72 rounded-full bg-lime/60 blur-3xl" aria-hidden />
          <PhoneFrame height={600} className="relative">
            <PageRenderer page={DEMO.page} blocks={DEMO.blocks} preview />
          </PhoneFrame>
          <div className="absolute top-20 -left-2 z-10 hidden items-center gap-3 rounded-2xl bg-white px-4 py-3 shadow-lift ring-1 ring-ink/5 sm:flex lg:-left-12" aria-hidden>
            <span className="grid size-9 place-items-center rounded-full bg-lime"><IndianRupee className="size-4" /></span>
            <span className="text-left">
              <span className="block text-sm font-bold">₹499 received</span>
              <span className="block text-xs text-ink-500">Reels editing course · UPI</span>
            </span>
          </div>
        </div>
      </div>
    </section>
  )
}

/** The headline feature: schedule a week of posts to three platforms */
function Scheduler() {
  const rows = [
    { icon: InstagramIcon, name: 'Instagram Reel', when: 'Tue, 7:00 pm', tone: 'bg-lime' },
    { icon: LinkedinIcon, name: 'LinkedIn post', when: 'Wed, 9:00 am', tone: 'bg-white' },
    { icon: YoutubeIcon, name: 'YouTube Short', when: 'Thu, 6:00 pm', tone: 'bg-white' },
  ]
  const points = [
    'Upload once, post on Instagram, LinkedIn and YouTube',
    'Pick the time. Joinlyy posts it, even while you sleep',
    'A week of posts in about an hour',
  ]
  return (
    <section className="relative overflow-hidden rounded-3xl bg-ink p-7 text-white sm:p-12">
      <div className="absolute -top-20 -right-16 size-72 rounded-full bg-lilac/40" aria-hidden />
      <div className="relative grid items-center gap-8 lg:grid-cols-[1.05fr_0.95fr] lg:gap-12">
        <div>
          <span className="inline-flex items-center rounded-full bg-lime px-3 py-1 text-xs font-bold text-ink">FREE FOR 10 DAYS</span>
          <h2 className="display-lg mt-4">
            No time to post?
            <br />
            <span className="italic font-medium text-white/60">Schedule your week.</span>
          </h2>
          <ul className="mt-6 space-y-3 text-[15px]">
            {points.map((p) => (
              <li key={p} className="flex items-start gap-2.5">
                <span className="mt-0.5 grid size-5 shrink-0 place-items-center rounded-full bg-lime text-ink"><Check className="size-3" strokeWidth={3} /></span>
                <span className="text-white/85">{p}</span>
              </li>
            ))}
          </ul>
          <p className="mt-4 text-sm text-white/55">Then from ₹249 a month: 60 posts and 45 videos. Pro: 90 posts and 60 videos.</p>
          <div className="mt-7 flex flex-wrap items-center gap-x-5 gap-y-3">
            <a href="/signup" className="inline-flex h-12 items-center gap-2 rounded-full bg-lime px-6 text-sm font-semibold text-ink">
              Start free <ArrowUpRight className="size-4" />
            </a>
            <a href="/schedule-posts-instagram-linkedin-youtube" className="text-sm font-semibold text-white underline underline-offset-4">How scheduling works</a>
          </div>
        </div>
        <div className="relative mx-auto w-full max-w-sm space-y-3" aria-hidden>
          {rows.map((r) => (
            <div key={r.name} className={`flex items-center gap-3 rounded-2xl p-4 text-ink ${r.tone}`}>
              <span className="grid size-11 place-items-center rounded-xl bg-ink text-lime"><r.icon className="size-5" /></span>
              <div>
                <p className="text-sm font-semibold">{r.name}</p>
                <p className="text-xs text-ink-500">{r.when}</p>
              </div>
              <span className="ml-auto rounded-full bg-lilac-100 px-2.5 py-1 text-[11px] font-bold">Scheduled</span>
            </div>
          ))}
        </div>
      </div>
    </section>
  )
}

/** Everything else, as short tiles */
function MoreTiles() {
  const items = [
    ...(INSTAGRAM_ENABLED ? [{ icon: MessageCircle, title: 'Comment → DM', text: 'Reply to every comment with a DM that has your link. Free.', href: '/how-to-set-up-comment-to-dm', cls: 'bg-lime' }] : []),
    { icon: IndianRupee, title: 'Get paid by UPI', text: 'Sell products, courses and 1:1 calls. Your earning reaches your UPI in 2 days.', cls: 'bg-lilac-100' },
    { icon: ClipboardList, title: 'Forms', text: 'Collect collabs, bookings and giveaway entries with a link. Download as CSV.', href: '/free-online-form-builder-india', cls: 'bg-white' },
    { icon: Handshake, title: 'Brand deals', text: 'An enquiry form, deal tracker, GST invoices and a media kit PDF.', cls: 'bg-white' },
    { icon: TrendingUp, title: 'Analytics', text: 'Views, clicks and sales per link, and where your visitors come from.', cls: 'bg-white' },
    { icon: BellRing, title: 'Instant alerts', text: 'An email for every order and lead. WhatsApp alerts on Pro.', cls: 'bg-white' },
  ]
  return (
    <section id="features" className="scroll-mt-28 space-y-4">
      <div className="px-2 pt-6">
        <p className="eyebrow text-ink-500">Also in the same place</p>
        <h2 className="display-lg mt-3">
          Everything for your link
          <br />
          <span className="display-italic">in one dashboard.</span>
        </h2>
      </div>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {items.map((f) => {
          const inner = (
            <>
              <span className="grid size-11 place-items-center rounded-full bg-ink text-white"><f.icon size={18} className="size-[18px]" /></span>
              <h3 className="mt-6 text-lg font-bold">{f.title}</h3>
              <p className="mt-1.5 text-sm leading-relaxed text-ink-600">{f.text}</p>
            </>
          )
          return f.href
            ? <a key={f.title} href={f.href} className={`block rounded-3xl p-6 shadow-soft transition hover:-translate-y-0.5 ${f.cls}`}>{inner}</a>
            : <div key={f.title} className={`rounded-3xl p-6 shadow-soft ${f.cls}`}>{inner}</div>
        })}
      </div>
    </section>
  )
}

function HowItWorks() {
  const steps = [
    { n: '01', icon: Sparkles, title: 'Claim your name', text: `Pick ${PUBLIC_DOMAIN}/yourname. Free, no card.`, cls: 'bg-cream-200' },
    { n: '02', icon: Palette, title: 'Build your page', text: 'Choose a design, add links, products and your payout UPI ID.', cls: 'bg-lilac-100' },
    { n: '03', icon: Zap, title: 'Schedule your week', text: 'Connect Instagram, LinkedIn and YouTube, upload your posts and pick the times.', cls: 'bg-lime' },
  ]
  return (
    <section id="how" className="card scroll-mt-28 p-6 sm:p-12">
      <div className="flex flex-col justify-between gap-6 sm:flex-row sm:items-end">
        <h2 className="display-lg">
          Live in three steps.
          <br />
          <span className="display-italic">Then it runs itself.</span>
        </h2>
        <a href="/signup" className="inline-flex h-11 w-fit items-center gap-2 rounded-full border border-ink/15 px-5 text-sm font-semibold hover:border-ink/40">
          Create your page <ArrowUpRight className="size-4" />
        </a>
      </div>
      <div className="mt-8 grid gap-4 md:grid-cols-3">
        {steps.map((st) => (
          <div key={st.n} className={`rounded-3xl p-6 sm:p-7 ${st.cls}`}>
            <div className="flex items-start justify-between">
              <span className="grid size-11 place-items-center rounded-full bg-ink text-white"><st.icon size={18} className="size-[18px]" /></span>
              <span className="font-display text-4xl font-bold text-ink/15">{st.n}</span>
            </div>
            <h3 className="mt-8 text-xl font-bold">{st.title}</h3>
            <p className="mt-2 text-[15px] leading-relaxed text-ink-600">{st.text}</p>
          </div>
        ))}
      </div>
    </section>
  )
}

/** The same plans and limits as the Plan screen in the dashboard, read straight from the database */
function usePlans() {
  const [plans, setPlans] = useState(null)
  useEffect(() => {
    fetch(`${SUPABASE_URL}/rest/v1/plans?select=id,name,description,price_monthly_inr,price_halfyear_inr,price_yearly_inr,features&is_active=eq.true&order=position`, { headers: { apikey: SUPABASE_KEY } })
      .then((r) => (r.ok ? r.json() : []))
      .then(setPlans)
      .catch(() => setPlans([]))
  }, [])
  return plans
}

const inr = (n) => `₹${Number(n || 0).toLocaleString('en-IN')}`

/** Every feature of every plan, in a pop-up table */
function CompareModal({ plans, period, onClose }) {
  const closeRef = useRef(null)
  useEffect(() => {
    const onKey = (e) => e.key === 'Escape' && onClose()
    document.addEventListener('keydown', onKey)
    const previous = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    closeRef.current?.focus()
    return () => {
      document.removeEventListener('keydown', onKey)
      document.body.style.overflow = previous
    }
  }, [onClose])

  const cell = (v) =>
    v === true ? <Check className="mx-auto size-4" strokeWidth={3} aria-label="Included" />
    : v === false ? <Minus className="mx-auto size-4 text-ink-300" aria-label="Not included" />
    : <span className="font-semibold">{v}</span>

  return (
    <div className="fixed inset-0 z-[70] grid place-items-center p-3 sm:p-6" role="dialog" aria-modal="true" aria-label="Compare all plan features">
      <button type="button" aria-label="Close" onClick={onClose} className="absolute inset-0 bg-ink/50 backdrop-blur-sm" tabIndex={-1} />
      <div className="relative flex max-h-[88vh] w-full max-w-3xl flex-col overflow-hidden rounded-3xl bg-white shadow-lift">
        <div className="flex items-center justify-between gap-3 border-b border-ink/10 px-5 py-4 sm:px-7">
          <h2 className="font-display text-xl font-bold tracking-tight">All features, side by side</h2>
          <button ref={closeRef} type="button" onClick={onClose} aria-label="Close" className="grid size-9 place-items-center rounded-full bg-cream hover:bg-cream-300">
            <X className="size-4" />
          </button>
        </div>
        <div className="overflow-auto">
          <table className="w-full table-fixed border-collapse text-[13px] sm:text-sm">
            <colgroup>
              <col />
              {plans.map((p) => <col key={p.id} className="w-[66px] sm:w-24" />)}
            </colgroup>
            <thead className="sticky top-0 z-10 bg-white">
              <tr>
                <th className="px-4 py-3 text-left text-xs font-semibold text-ink-500 sm:px-7" scope="col">Feature</th>
                {plans.map((p) => (
                  <th key={p.id} scope="col" className="px-1 py-3 text-center">
                    <span className="block font-display text-sm font-bold sm:text-base">{p.name}</span>
                    <span className="block text-[11px] font-medium text-ink-500 sm:text-xs">
                      {p.price_monthly_inr ? `${inr(period === 'year' ? p.price_yearly_inr : period === 'half' ? p.price_halfyear_inr : p.price_monthly_inr)}/${period === 'year' ? 'yr' : period === 'half' ? '6mo' : 'mo'}` : 'Free'}
                    </span>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {COMPARE.map((g) => (
                <Fragment key={g.group}>
                  <tr>
                    <th colSpan={plans.length + 1} className="bg-cream px-4 py-2 text-left text-[11px] font-semibold tracking-[0.14em] text-ink-500 uppercase sm:px-7" scope="colgroup">{g.group}</th>
                  </tr>
                  {g.rows.map(([label, value]) => (
                    <tr key={label} className="border-b border-ink/5">
                      <th scope="row" className="px-4 py-2.5 text-left font-medium sm:px-7">{label}</th>
                      {plans.map((p) => (
                        <td key={p.id} className="px-1 py-2.5 text-center">{cell(value(p.features || {}))}</td>
                      ))}
                    </tr>
                  ))}
                </Fragment>
              ))}
            </tbody>
          </table>
        </div>
        <div className="border-t border-ink/10 px-5 py-3 text-center text-xs text-ink-500 sm:px-7">
          Prices are before 18% GST. The platform charge is taken from each sale and the rest is paid to your UPI ID within 2 working days.
        </div>
      </div>
    </div>
  )
}

function Pricing() {
  const plans = usePlans()
  const [period, setPeriod] = useState('month')
  const [open, setOpen] = useState(false)
  return (
    <section id="pricing" className="card scroll-mt-28 p-6 sm:p-12">
      <div className="flex flex-col justify-between gap-5 sm:flex-row sm:items-end">
        <h2 className="display-lg">
          Start free.
          <br />
          <span className="display-italic">Upgrade when you earn.</span>
        </h2>
        <div className="flex w-fit gap-1 rounded-full bg-cream-200 p-1" role="group" aria-label="Billing period">
          {[['month', 'Monthly'], ['half', '6 months · 1 month free'], ['year', 'Yearly · 2 months free']].map(([v, l]) => (
            <button key={v} type="button" aria-pressed={period === v} onClick={() => setPeriod(v)} className={`h-10 rounded-full px-4 text-sm font-semibold ${period === v ? 'bg-ink text-white' : 'text-ink-600'}`}>{l}</button>
          ))}
        </div>
      </div>
      {plans === null ? (
        <div className="mt-10 h-72 animate-pulse rounded-3xl bg-cream-200" />
      ) : (
        <>
          {Math.max(0, ...plans.map((x) => planDeal(x, period).savePct)) > 0 && <p className="mt-6 inline-flex rounded-full bg-lime px-4 py-1.5 text-sm font-bold text-ink">Launch offer: save up to {Math.max(...plans.map((x) => planDeal(x, period).savePct))}% on every paid plan</p>}
          <div className={`mt-8 grid gap-5 ${plans.length > 2 ? 'lg:grid-cols-3' : 'lg:grid-cols-2'}`}>
            {plans.map((p) => {
              const d = planDeal(p, period)
              const dark = d.badge === 'Best seller'
              return (
                <div key={p.id} className={`relative flex flex-col rounded-3xl p-7 sm:p-9 ${dark ? 'bg-ink text-white ring-4 ring-lime lg:-my-3' : 'bg-cream-200'}`}>
                  {d.badge && (
                    <span className={`absolute -top-3.5 left-7 rounded-full px-3.5 py-1 text-xs font-bold tracking-wide shadow-sm sm:left-9 ${dark ? 'bg-lime text-ink' : 'bg-ink text-white'}`}>
                      {dark ? '🔥 ' : ''}{d.badge}
                    </span>
                  )}
                  <div className="flex items-center justify-between gap-2">
                    <p className={`eyebrow ${dark ? 'text-lime' : 'text-ink-500'}`}>{p.name}</p>
                    {d.savePct > 0 && <span className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${dark ? 'bg-white/15 text-lime' : 'bg-lime text-ink'}`}>Save {d.savePct}%</span>}
                  </div>
                  <div className="mt-4 flex flex-wrap items-baseline gap-x-3 gap-y-1">
                    {d.was && <span className={`text-2xl font-medium line-through decoration-2 ${dark ? 'text-white/40' : 'text-ink-400'}`}>{inr(d.was)}</span>}
                    <span className="font-display text-5xl font-bold">{inr(d.price)}</span>
                    <span className={`text-lg font-medium ${dark ? 'text-white/50' : 'text-ink-500'}`}>{p.price_monthly_inr ? (period === 'year' ? '/ year' : period === 'half' ? '/ 6 months' : '/ month') : '/ forever'}</span>
                  </div>
                  <p className={`mt-1 min-h-5 text-sm font-medium ${dark ? 'text-lime' : 'text-teal'}`}>
                    {d.perDay ? `Just ₹${d.perDay} a day${d.yearSave ? ` · 2 months free, you save ${inr(d.yearSave)}` : d.halfSave ? ` · 1 month free, you save ${inr(d.halfSave)}` : ''}` : 'No card needed'}
                  </p>
                  <p className={`mt-1 text-sm ${dark ? 'text-white/70' : 'text-ink-600'}`}>{d.tagline}</p>
                  <ul className="mt-6 space-y-3 text-[15px]">
                    {shortFeatures(p.features || {}).map((f) => (
                      <li key={f.text} className={`flex items-start gap-2.5 ${f.on ? '' : 'opacity-45'}`}>
                        {f.on ? <Check className="mt-0.5 size-4 shrink-0" strokeWidth={3} /> : <Minus className="mt-0.5 size-4 shrink-0" />}
                        {f.text}
                      </li>
                    ))}
                  </ul>
                  <div className="mt-auto pt-8">
                    <a href="/signup" className={`inline-flex h-12 w-full items-center justify-center gap-2 rounded-full text-sm font-semibold ${dark ? 'bg-lime text-ink' : 'bg-ink text-white'}`}>
                      {p.price_monthly_inr ? (dark ? 'Get the best seller' : 'Start free, upgrade anytime') : 'Start free'} <ArrowUpRight className="size-4" />
                    </a>
                  </div>
                </div>
              )
            })}
          </div>
          <div className="mt-6 flex flex-col items-center justify-between gap-3 sm:flex-row">
            <p className="text-sm text-ink-500">Every plan has your own website, products, bookings, lead forms, public forms and media kit. The post scheduler is free for your first 10 days. No setup fees. Prices are before 18% GST; paid plans renew automatically and you can turn that off any time.</p>
            <button type="button" onClick={() => setOpen(true)} className="inline-flex h-11 shrink-0 items-center gap-2 rounded-full border border-ink/15 px-5 text-sm font-semibold hover:border-ink/40">
              Compare all features <ArrowUpRight className="size-4" />
            </button>
          </div>
          {open && <CompareModal plans={plans} period={period} onClose={() => setOpen(false)} />}
        </>
      )}
    </section>
  )
}

const FAQ = [
  ['Is it really free?', 'Yes. The free plan includes your website, products, bookings, lead capture, public forms, analytics and media kit, plus comment-to-DM automation on up to 30 posts. The post scheduler is free for your first 10 days. Paid plans add higher limits, your own domain, and WhatsApp alerts on Pro.'],
  ['How does the post scheduler work?', 'Upload photos, a carousel, a Reel or a video, write the caption, tick Instagram, LinkedIn and YouTube, and pick a time. Joinlyy posts it for you. Free for 10 days (30 posts, 20 of them videos). After that Creator allows 60 posts and 45 videos a month, up to 6 a day, and Pro 90 posts and 60 videos, up to 10 a day.'],
  ['How do I get paid, and do you take a cut?', 'Buyers pay on your page by UPI, card or net banking. We keep a platform charge of 15% on Starter, 10% on Creator and 5% on Pro, and send the rest to your UPI ID within 2 working days of each sale. The price you set is final: we never add anything on top.'],
  ...(INSTAGRAM_ENABLED
    ? [['How does comment-to-DM work?', 'Connect Instagram, pick a keyword like “GUIDE” and write your message. When someone comments it, they get a DM with your link. We follow Instagram’s rules: one private reply per comment, within seven days.']]
    : []),
  ['What are public forms?', 'Forms with a shareable link for collabs, bookings, giveaways and feedback. Name and an email or phone number are always collected, and you read every answer in a table you can download as CSV.'],
  ['Can I write my page in Hindi?', 'Yes: Hindi, English or a mix. We translate buttons like “Share” and “Register” for your visitors.'],
]

function Faq() {
  return (
    <section id="faq" className="grid scroll-mt-28 gap-4 lg:grid-cols-[1fr_2fr]">
      <div className="px-2 pt-4">
        <p className="eyebrow text-ink-500">Questions</p>
        <h2 className="display-lg mt-3">
          Good to know
          <br />
          <span className="display-italic">before you start.</span>
        </h2>
        <p className="mt-4 text-sm text-ink-500">More answers in the <a href="/blog" className="font-semibold underline underline-offset-4">guides</a>. We keep your data private: <a href="/privacy" className="underline underline-offset-4">Privacy</a> · <a href="/terms" className="underline underline-offset-4">Terms</a>.</p>
      </div>
      <div className="card divide-y divide-ink/10 px-6 sm:px-9">
        {FAQ.map(([q, a]) => (
          <details key={q} className="group py-5">
            <summary className="flex cursor-pointer list-none items-center justify-between gap-4 text-[17px] font-semibold [&::-webkit-details-marker]:hidden">
              {q}
              <span className="grid size-8 shrink-0 place-items-center rounded-full bg-cream text-lg transition group-open:rotate-45">+</span>
            </summary>
            <p className="mt-3 pr-10 text-[15px] leading-relaxed text-ink-600">{a}</p>
          </details>
        ))}
      </div>
    </section>
  )
}

function FinalCta() {
  return (
    <section className="relative overflow-hidden rounded-3xl bg-lilac-100 px-6 py-14 text-center sm:py-20">
      <div className="absolute -bottom-20 -left-16 size-64 rounded-full bg-lilac-200" aria-hidden />
      <div className="absolute -top-16 -right-10 size-48 rounded-full bg-lime/70" aria-hidden />
      <div className="relative mx-auto flex max-w-2xl flex-col items-center">
        <h2 className="display-lg">
          Spend your time creating.
          <br />
          <span className="display-italic">We will post it.</span>
        </h2>
        <p className="mt-5 text-[17px] text-ink-600">Claim your name, schedule your first week and start getting paid. Free, in about two minutes.</p>
        <div className="mt-8 flex w-full justify-center">
          <ClaimBox />
        </div>
      </div>
    </section>
  )
}

export default function Landing() {
  useEffect(() => {
    applySeo({ title: `${APP_NAME}: Schedule Instagram, LinkedIn & YouTube Posts + Link in Bio (India)`, description: 'Schedule posts to Instagram, LinkedIn and YouTube, sell with one link in bio, auto-DM every comment and get paid by UPI. Made for Indian creators with less time. Free to start.', path: '/' })
    captureRef()
  }, [])
  return (
    <>
      <SiteHeader />
      <main className="container-page mt-4 space-y-4">
        <Hero />
        <Scheduler />
        <MoreTiles />
        <HowItWorks />
        <Pricing />
        <Faq />
        <FinalCta />
      </main>
      <SiteFooter />
    </>
  )
}
