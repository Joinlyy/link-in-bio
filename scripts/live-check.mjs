// Quick check of the live site after a release. Exits with an error (so the GitHub run turns red and you hear about it) when something basic is broken.
// Usage: node scripts/live-check.mjs
const SITE = 'https://www.joinlyy.com'
const SUPABASE = 'https://sdxvwmkzjqwmvsyscxup.supabase.co'
// The public (anon) key is not a secret: it is already in the website
const ANON = process.env.SUPABASE_ANON_KEY || ''

const problems = []
const check = async (name, fn) => {
  try {
    await fn()
    console.log('ok  ', name)
  } catch (e) {
    problems.push(`${name}: ${e.message}`)
    console.log('FAIL', name, '-', e.message)
  }
}
const get = async (url, init) => {
  const res = await fetch(url, { redirect: 'follow', ...init })
  if (!res.ok) throw new Error(`HTTP ${res.status}`)
  return res
}

await check('home page loads', async () => {
  const html = await (await get(SITE + '/')).text()
  if (!/<div id="root"/.test(html)) throw new Error('no app root in the page')
  const script = html.match(/src="(\/assets\/index-[^"]+\.js)"/)?.[1]
  if (!script) throw new Error('main script not found')
  await get(SITE + script)
})
for (const path of ['/signin', '/signup', '/sitemap.xml', '/robots.txt']) {
  await check(`${path} loads`, () => get(SITE + path))
}
await check('payment and email functions answer', async () => {
  for (const fn of ['razorpay', 'email']) {
    const res = await fetch(`${SUPABASE}/functions/v1/${fn}`, { method: 'OPTIONS' })
    if (res.status >= 500) throw new Error(`${fn} returned ${res.status}`)
  }
})
if (ANON) {
  await check('plans are readable and priced', async () => {
    const res = await get(`${SUPABASE}/rest/v1/plans?select=id,price_monthly_inr,price_halfyear_inr,price_yearly_inr&is_active=eq.true`, { headers: { apikey: ANON } })
    const plans = await res.json()
    const paid = plans.filter((p) => p.price_monthly_inr > 0)
    if (paid.length < 2) throw new Error('fewer than 2 paid plans')
    if (paid.some((p) => !(p.price_halfyear_inr > 0 && p.price_yearly_inr > 0))) throw new Error('a paid plan has a missing price')
  })
}

if (problems.length) {
  console.error('\nLive check failed:\n- ' + problems.join('\n- '))
  process.exit(1)
}
console.log('\nLive site looks fine')
