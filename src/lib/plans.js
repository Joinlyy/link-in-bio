/** Display names for the plan IDs (IDs stay as they are in the database) */
export const PLAN_NAME = { free: 'Starter', pro: 'Creator', business: 'Pro' }

const UNLIMITED = (v) => v === null || v === undefined || v >= 10000
const fmt = (v) => Number(v).toLocaleString('en-IN')

/** A plan's features in plain words, for the home page pricing and the Plan screen. `on` is false for what it doesn't include */
export function featureList(f) {
  const n = (v, one, many) => (UNLIMITED(v) ? `Unlimited ${many}` : v === 1 ? `1 ${one}` : `${fmt(v ?? 0)} ${many}`)
  const dmLimits = [
    UNLIMITED(f.max_automations) ? 'Unlimited Instagram DM automations' : `${f.max_automations} comment → DM automations`,
    UNLIMITED(f.dm_monthly_limit) ? null : `${fmt(f.dm_monthly_limit)} DMs a month`,
  ].filter(Boolean).join(', ')
  return [
    { on: f.schedule_posts_per_month != null, text: f.schedule_trial_days ? `Schedule posts to Instagram, LinkedIn and YouTube: free for ${f.schedule_trial_days} days` : `Schedule posts to Instagram, LinkedIn and YouTube: ${f.schedule_posts_per_month} a month, ${f.schedule_videos_per_month} of them videos` },
    { on: true, text: n(f.max_pages, 'bio page', 'bio pages') },
    { on: true, text: `${n(f.max_site_pages, 'sub-page', 'sub-pages')} per page` },
    { on: true, text: `${n(f.max_products, 'live product', 'live products')}` },
    { on: true, text: f.commission_pct != null ? `${f.commission_pct}% platform charge on sales, the rest paid to your UPI in 2 working days` : 'No platform charge on sales' },
    { on: f.forms_active_max != null, text: f.forms_per_month != null ? `Public forms: ${f.forms_per_month} new forms a month, ${f.forms_active_max} active at a time, CSV download` : `Public forms: unlimited to create, ${f.forms_active_max} active at a time, CSV download` },
    { on: true, text: dmLimits },
    { on: !!f.dm_advanced, text: 'Story & DM keyword automations, follow to unlock, lead capture' },
    { on: true, text: 'Email alerts for orders, leads and posts' },
    { on: !!f.whatsapp, text: 'WhatsApp alerts for orders, leads and posts' },
    { on: true, text: `Analytics: ${(f.analytics_days ?? 7) >= 365 ? '1 year' : `${f.analytics_days ?? 7} days`} of history` },
    { on: !!f.sales_tools, text: 'Coupons, limited-time offers, pay what you want' },
    { on: !!f.advanced_products, text: 'Bundles, memberships & upsells' },
    { on: !!f.gst_invoices, text: 'GST invoices for brand deals' },
    { on: !!f.leads_export, text: 'Export leads & audience (CSV)' },
    { on: !!f.tracking, text: 'Meta Pixel, Google Analytics & UTM links' },
    { on: (f.max_team ?? 0) > 0, text: f.max_team ? n(f.max_team, 'team member', 'team members') : 'No team access' },
    { on: !!f.remove_branding, text: 'Remove our branding' },
    { on: !!f.custom_domain, text: 'Custom domain' },
    { on: true, text: f.support === 'priority' ? 'Priority support' : f.support === 'email' ? 'Email support' : 'Help centre' },
  ]
}

/** Five short lines for a compact pricing card */
export function shortFeatures(f) {
  const lim = (v, one, many) => (UNLIMITED(v) ? `Unlimited ${many}` : v === 1 ? `1 ${one}` : `${fmt(v ?? 0)} ${many}`)
  const dm = UNLIMITED(f.max_automations) ? 'Unlimited DM automations' : `${f.max_automations} comment → DM automations, free`
  const days = (f.analytics_days ?? 7) >= 365 ? '1 year' : `${f.analytics_days ?? 7} days`
  return [
    { on: f.schedule_posts_per_month != null, text: f.schedule_trial_days ? `Post scheduler (Instagram, LinkedIn, YouTube): ${f.schedule_trial_days} day free trial` : `Post scheduler (Instagram, LinkedIn, YouTube): ${f.schedule_posts_per_month} posts, ${f.schedule_videos_per_month} videos a month` },
    { on: true, text: `${lim(f.max_pages, 'bio page', 'bio pages')} · ${lim(f.max_products, 'product', 'products')}` },
    { on: true, text: dm },
    { on: f.forms_active_max != null, text: f.forms_per_month != null ? `Public forms: ${f.forms_per_month} new a month` : 'Public forms: unlimited' },
    { on: true, text: f.commission_pct != null ? `${f.commission_pct}% platform charge on sales` : 'No platform charge' },
    { on: !!f.whatsapp, text: 'WhatsApp alerts on top of email' },
    { on: !!(f.custom_domain && f.remove_branding), text: 'Your own domain, no branding' },
    { on: true, text: `Analytics: ${days} of history` },
  ]
}

/** Every feature, grouped, for the "Compare all features" table. A value is true/false or a short string */
export const COMPARE = [
  { group: 'Your page', rows: [
    ['Bio pages', (f) => String(f.max_pages ?? 1)],
    ['Sub-pages per page', (f) => String(f.max_site_pages ?? 0)],
    ['Remove our branding', (f) => !!f.remove_branding],
    ['Custom domain', (f) => !!f.custom_domain],
  ] },
  { group: 'Selling', rows: [
    ['Live products', (f) => (UNLIMITED(f.max_products) ? 'Unlimited' : String(f.max_products))],
    ['Digital products, 1:1 calls, webinars, courses', () => true],
    ['Coupons, offers, pay what you want', (f) => !!f.sales_tools],
    ['Bundles, memberships, upsells', (f) => !!f.advanced_products],
    ['GST invoices', (f) => !!f.gst_invoices],
    ['Platform charge on each sale', (f) => (f.commission_pct != null ? `${f.commission_pct}%` : '—')],
  ] },
  { group: 'Instagram', rows: [
    ['Comment → DM automations', (f) => (UNLIMITED(f.max_automations) ? 'Unlimited' : `${f.max_automations} free`)],
    ['DMs per month', (f) => (UNLIMITED(f.dm_monthly_limit) ? 'Unlimited' : fmt(f.dm_monthly_limit))],
    ['Story-reply and DM-keyword automations', (f) => !Array.isArray(f.dm_triggers) || f.dm_triggers.length > 1],
    ['Follow to unlock, lead capture, follow-ups', (f) => !!f.dm_advanced],
    ['Post scheduler (Instagram, LinkedIn, YouTube)', (f) => (f.schedule_trial_days ? `${f.schedule_trial_days} day free trial` : 'Included')],
    ['Scheduled posts a month', (f) => (f.schedule_posts_per_month != null ? String(f.schedule_posts_per_month) : '—')],
    ['Scheduled posts a day', (f) => (f.ig_posts_per_day != null ? String(f.ig_posts_per_day) : '—')],
    ['Scheduled videos a month', (f) => (f.schedule_videos_per_month != null ? String(f.schedule_videos_per_month) : '—')],
    ['Multi-photo carousels and Reels', () => true],
    ['Public forms: new forms a month', (f) => (f.forms_per_month != null ? String(f.forms_per_month) : 'Unlimited')],
    ['Public forms: active at a time', (f) => (f.forms_active_max != null ? String(f.forms_active_max) : '—')],
    ['Form responses as CSV', () => true],
    ['Profile import, media kit, latest Reel', () => true],
  ] },
  { group: 'Alerts & audience', rows: [
    ['Email alerts for orders, leads and posts', () => true],
    ['WhatsApp alerts', (f) => !!f.whatsapp],
    ['Analytics history', (f) => ((f.analytics_days ?? 7) >= 365 ? '1 year' : `${f.analytics_days ?? 7} days`)],
    ['Export leads and audience (CSV)', (f) => !!f.leads_export],
    ['Meta Pixel, Google Analytics, UTM links', (f) => !!f.tracking],
  ] },
  { group: 'Team & support', rows: [
    ['Team members', (f) => (f.max_team ? String(f.max_team) : '—')],
    ['Support', (f) => (f.support === 'priority' ? 'Priority' : f.support === 'email' ? 'Email' : 'Help centre')],
  ] },
]

/** The offer shown on a plan card: price for the period, the crossed-out list price, % saved and the daily cost. */
export function planDeal(p, period) {
  const f = p.features || {}
  const year = period === 'year'
  const half = period === 'half'
  const months = year ? 12 : half ? 6 : 1
  const price = year ? p.price_yearly_inr : half ? p.price_halfyear_inr : p.price_monthly_inr
  const was = f.compare_monthly_inr ? f.compare_monthly_inr * months : null
  const save = was && price && was > price ? was - price : 0
  const perDay = price ? Math.max(1, Math.round(price / (year ? 365 : half ? 183 : 30))) : null
  return {
    price, was: save ? was : null, save, savePct: save ? Math.round((save / was) * 100) : 0, perDay,
    badge: f.badge || null, tagline: f.tagline || p.description,
    // Two months free on the yearly price against paying monthly
    yearSave: year && p.price_monthly_inr ? p.price_monthly_inr * 12 - p.price_yearly_inr : 0,
    // One month free on the 6 month price (pay for 5, get 6)
    halfSave: half && p.price_monthly_inr ? p.price_monthly_inr * 6 - p.price_halfyear_inr : 0,
  }
}
