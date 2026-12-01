import { useEffect, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { Download, RefreshCw, Trash2, Unplug } from 'lucide-react'
import { usePage } from '../../context/PageContext'
import { useOwnerFeatures } from '../../lib/usePlan'
import { UpgradeNote } from '../../components/PlanGate'
import { useAuth } from '../../context/AuthContext'
import { errorMessage, invokeFunction, supabase } from '../../lib/supabase'
import { disconnectInstagram, onInstagramConnected, startInstagramConnect, syncInstagram } from '../../lib/instagram'
import { INSTAGRAM_ENABLED, PUBLIC_DOMAIN } from '../../lib/config'
import { formatNumber } from '../../lib/embeds'
import { LANGUAGES, NICHES } from '../../lib/i18n'
import { Alert, Badge, Button, Card, InfoButton, Input, Modal, PasswordInput, Select, Toggle, useToast, askConfirm } from '../../components/ui'
import { savePassword as storePassword, validatePasswords } from '../../components/SetPassword'
import { InstagramIcon, SOCIAL_ICONS } from '../../components/icons'
import { MAIN_SOCIALS, SOCIALS } from '../../lib/socials'
import { PageHeading } from './DashboardLayout'
import { useUsernameCheck } from '../../lib/useUsernameCheck'
import { CustomDomainCard, SeoTrackingCard, TwoFactorCard } from './SettingsExtra'
import { Link } from 'react-router-dom'
import { KYC_LABEL, usePayouts } from '../../lib/payouts'
import { disconnectSocial, FACEBOOK_COMING_SOON, SOCIAL, socialStatus, startSocialConnect } from '../../lib/social'

const SHOW_DOMAIN_AND_SEO = false

/** The creator's own UPI ID: buyers pay it directly, and the creator confirms each payment */
function PayoutsPointer() {
  const { account, route, hasUpi } = usePayouts()
  const status = account?.status || 'not_started'
  const ok = route ? status === 'activated' : hasUpi
  return (
    <Card className="p-5 sm:p-7">
      <div className="flex flex-wrap items-center gap-2">
        <h2 className="text-lg font-bold">Payouts</h2>
        <Badge tone={ok ? 'green' : 'neutral'}>{route ? KYC_LABEL[status] : hasUpi ? 'UPI ID set' : 'Not set'}</Badge>
      </div>
      <p className="mt-1 text-sm text-ink-500">Buyers pay Joinlyy, and we send your earnings, minus our commission, to your payout UPI ID. Add it once to start selling.</p>
      <div className="mt-4"><Button to="/dashboard/payouts" variant={ok ? 'outline' : 'primary'}>{ok ? 'See earnings and payouts' : 'Add your UPI ID'}</Button></div>
    </Card>
  )
}

function PaymentsCard() {
  return <PayoutsPointer />
}

const ALERT_EVENT = { new_order: 'New order', new_contact: 'New lead or brand enquiry', post_status: 'Scheduled post update', new_lead: 'New lead', brand_enquiry: 'Brand enquiry', test: 'Test message' }
const ALERT_STATUS = { queued: 'Sending', sent: 'Sent', delivered: 'Delivered', read: 'Read', failed: 'Failed', skipped: 'Not sent' }

/** WhatsApp alerts from Joinlyy's number about orders, payments, leads and enquiries */
function WhatsappAlertsCard() {
  const { page, updatePage, canEdit } = usePage()
  const toast = useToast()
  const [phone, setPhone] = useState(page.alert_whatsapp ? `+${page.alert_whatsapp}` : page.whatsapp?.number ? `+${String(page.whatsapp.number).replace(/\D/g, '')}` : '')
  const [busy, setBusy] = useState(false)
  const [tested, setTested] = useState(null) // the number we just sent a test to
  const [recent, setRecent] = useState([])
  const features = useOwnerFeatures(page.owner_id)
  const allowed = features?.whatsapp ?? true
  const digits = (() => {
    let p = phone.replace(/[^\d+]/g, '')
    if (p.startsWith('+')) return p.slice(1)
    if (p.startsWith('0')) p = p.slice(1)
    return p.length === 10 ? `91${p}` : p
  })()
  const wrong = phone.trim() && !/^\d{10,15}$/.test(digits)
  const changed = (digits || null) !== (page.alert_whatsapp || null)

  useEffect(() => {
    if (window.location.hash === '#whatsapp-alerts') setTimeout(() => document.getElementById('whatsapp-alerts')?.scrollIntoView({ block: 'center' }), 300)
  }, [])

  useEffect(() => {
    supabase.from('notifications').select('id, event, status, error, created_at').eq('page_id', page.id).order('created_at', { ascending: false }).limit(5)
      .then(({ data }) => setRecent(data || []))
  }, [page.id, busy])

  function save(on = page.alert_on) {
    updatePage({ alert_whatsapp: digits || null, alert_on: Boolean(on && digits) }, { immediate: true })
    toast(on && digits ? 'WhatsApp alerts are on' : 'Saved')
  }

  async function test() {
    setBusy(true)
    try {
      const r = await invokeFunction('whatsapp', { action: 'test', page_id: page.id })
      if (r.status !== 'failed') { toast('Test sent. Check WhatsApp.'); setTested(digits) }
      else toast(r.error || 'WhatsApp couldn’t send it yet', 'error')
    } catch (err) {
      toast(err.message, 'error')
    }
    setBusy(false)
  }

  return (
    <Card className="p-5 sm:p-7">
      <div id="whatsapp-alerts" className="flex scroll-mt-24 flex-wrap items-center gap-2">
        <h2 className="text-lg font-bold">WhatsApp alerts</h2>
        {page.alert_on && page.alert_whatsapp ? <Badge tone="green">On</Badge> : <Badge>Off</Badge>}
      </div>
      <p className="mt-1 text-sm text-ink-500">Get a WhatsApp message when someone buys something, joins your lead form, sends a brand enquiry, or when a scheduled Instagram post goes live or fails. Every plan gets the same alerts by email.</p>
      {!allowed ? (
        <UpgradeNote className="mt-5">WhatsApp alerts come with the Pro plan (₹449 a month). You still get every alert by email on your current plan.</UpgradeNote>
      ) : (
        <>
          <div className="mt-5 grid gap-4">
            <Input label="Your WhatsApp number" inputMode="tel" placeholder="98765 43210" value={phone} disabled={!canEdit} error={wrong ? 'Enter a mobile number, e.g. 98765 43210' : undefined} hint="Indian numbers get +91 automatically" onChange={(e) => setPhone(e.target.value)} />
            <Toggle label="Send me alerts" checked={page.alert_on} disabled={!canEdit || !digits || wrong} onChange={(v) => save(v)} />
          </div>
          {canEdit && (
            <div className="mt-4 flex flex-wrap gap-2">
              <Button onClick={() => save(true)} disabled={(!changed && page.alert_on) || !digits || wrong}>{page.alert_on ? 'Save number' : 'Save and turn on alerts'}</Button>
              <Button variant="outline" loading={busy} disabled={!page.alert_whatsapp || changed || tested === page.alert_whatsapp} onClick={test}>{tested === page.alert_whatsapp ? 'Test sent' : 'Send a test'}</Button>
            </div>
          )}
          {canEdit && (
            <p className="mt-2 text-xs text-ink-500">
              {!digits ? 'Type your WhatsApp number to turn on alerts.'
                : wrong ? 'That number does not look right yet.'
                : changed ? 'Save the number first. Then you can send a test.'
                : tested === page.alert_whatsapp ? 'Test sent. Change the number if you want to test another one.'
                : !page.alert_whatsapp ? 'Save the number to send a test.'
                : 'You can send one test to this number.'}
            </p>
          )}
        </>
      )}
      {recent.length > 0 && (
        <ul className="mt-5 divide-y divide-ink/5 rounded-2xl bg-cream px-4 text-sm">
          {recent.map((n) => (
            <li key={n.id} className="flex items-center justify-between gap-3 py-2.5">
              <span className="min-w-0 truncate">{ALERT_EVENT[n.event] || n.event}</span>
              <span className={`shrink-0 text-xs font-semibold ${n.status === 'failed' || n.status === 'skipped' ? 'text-red-600' : 'text-ink-500'}`} title={n.error || undefined}>
                {ALERT_STATUS[n.status] || n.status} · {new Date(n.created_at).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' })}
              </span>
            </li>
          ))}
        </ul>
      )}
    </Card>
  )
}

/** LinkedIn and YouTube: connect once, then tick them when scheduling a post */
export function ConnectedAccountsCard() {
  const toast = useToast()
  const [status, setStatus] = useState(null)
  const [busy, setBusy] = useState('')
  const load = () => socialStatus().then(setStatus).catch(() => setStatus({ available: {}, accounts: [] }))
  useEffect(() => {
    load()
    if (window.location.hash === '#connected-accounts') setTimeout(() => document.getElementById('connected-accounts')?.scrollIntoView({ block: 'center' }), 400)
    const done = new URLSearchParams(window.location.search).get('connected')
    if (done && SOCIAL[done]) toast(`${SOCIAL[done].name} connected.`)
  }, [])
  async function connect(platform) {
    setBusy(platform)
    try {
      await startSocialConnect(platform, window.location.pathname)
    } catch (err) {
      toast(err.message, 'error')
      setBusy('')
    }
  }
  async function disconnect(platform) {
    if (!(await askConfirm({ title: `Disconnect ${SOCIAL[platform].name}?`, message: 'Posts waiting for it will be cancelled.', confirmLabel: 'Disconnect' }))) return
    setBusy(platform)
    try {
      await disconnectSocial(platform)
      await load()
    } catch (err) {
      toast(err.message, 'error')
    }
    setBusy('')
  }
  return (
    <Card className="p-5 sm:p-7">
      <div id="connected-accounts" className="scroll-mt-24">
        <h2 className="text-lg font-bold">Connected accounts</h2>
        <p className="mt-1 text-sm text-ink-500">Post to LinkedIn and YouTube from Schedule posts, next to Instagram. Facebook Pages are coming soon.</p>
      </div>
      <div className="mt-4 divide-y divide-ink/5">
        {['linkedin', 'youtube', 'facebook'].map((pf) => {
          const accs = (status?.accounts || []).filter((a) => a.platform === pf)
          const acc = accs[0]
          const available = status?.available?.[pf]
          return (
            <div key={pf} className="flex flex-wrap items-center gap-3 py-3.5">
              <div className="min-w-0 flex-1">
                <p className="font-semibold">{SOCIAL[pf].name} {acc && <Badge tone="green">Connected</Badge>}</p>
                <p className="text-sm text-ink-500">{acc ? `${pf === 'facebook' ? 'Pages' : 'Posting as'}: ${accs.map((a) => a.display_name || SOCIAL[pf].name).join(', ')}` : SOCIAL[pf].note}</p>
              </div>
              {acc ? (
                <div className="flex gap-2">
                  <Button size="sm" variant="outline" loading={busy === pf} onClick={() => connect(pf)}>Reconnect</Button>
                  <Button size="sm" variant="ghost" disabled={!!busy} onClick={() => disconnect(pf)}>Disconnect</Button>
                </div>
              ) : (
                <Button size="sm" loading={busy === pf} disabled={status === null || !available || (pf === 'facebook' && FACEBOOK_COMING_SOON)} onClick={() => connect(pf)}>{pf === 'facebook' && FACEBOOK_COMING_SOON ? 'Coming soon' : available === false ? 'Opening soon' : 'Connect'}</Button>
              )}
            </div>
          )
        })}
      </div>
    </Card>
  )
}

export function InstagramCard() {
  const { instagram, setInstagram, isOwner } = usePage()
  const toast = useToast()
  const [busy, setBusy] = useState('')
  useEffect(() => onInstagramConnected(() => toast('Instagram connected!')), [toast])

  async function run(kind, fn) {
    setBusy(kind)
    try {
      await fn()
    } catch (err) {
      toast(err.message, 'error')
    } finally {
      setBusy('')
    }
  }

  return (
    <Card className="p-5 sm:p-7">
      <div className="flex items-start gap-4">
        <span className="grid size-12 shrink-0 place-items-center rounded-2xl bg-gradient-to-br from-[#F58529] via-[#DD2A7B] to-[#8134AF] text-white">
          <InstagramIcon size={22} />
        </span>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-lg font-bold">Instagram</h2>
            {instagram ? <Badge tone="green">Connected</Badge> : <Badge>Not connected</Badge>}
          </div>
          <p className="mt-1 text-sm text-ink-500">
            Uses Meta’s official Instagram API. Needs a Creator or Business account. We read your profile, posts and insights, and send the DMs and comment replies you set up in DM automation.
          </p>
        </div>
      </div>

      {!isOwner ? (
        <p className="mt-5 rounded-2xl bg-cream p-4 text-sm text-ink-600">
          {instagram ? `Connected as @${instagram.username}. ` : ''}Only the page owner can connect or change Instagram.
        </p>
      ) : instagram ? (
        <>
          <div className="mt-5 flex items-center gap-3 rounded-2xl bg-cream p-3">
            {instagram.profile_picture_url && <img src={instagram.profile_picture_url} alt="" className="size-11 rounded-full object-cover" referrerPolicy="no-referrer" />}
            <div className="min-w-0 flex-1">
              <p className="truncate font-semibold">@{instagram.username}</p>
              <p className="text-xs text-ink-500">
                {formatNumber(instagram.followers_count)} followers · synced {new Date(instagram.last_synced_at).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}
              </p>
            </div>
          </div>
          <div className="mt-4 flex flex-wrap gap-2">
            <Button variant="outline" size="sm" loading={busy === 'sync'} onClick={() => run('sync', async () => { setInstagram(await syncInstagram()); toast('Instagram data refreshed') })}>
              {busy !== 'sync' && <RefreshCw className="size-4" />} Sync now
            </Button>
            <Button
              variant="dangerSoft"
              size="sm"
              loading={busy === 'disconnect'}
              onClick={async () => (await askConfirm({ title: 'Disconnect Instagram?', message: 'Your media kit stats will be removed.', confirmLabel: 'Disconnect' })) && run('disconnect', async () => { await disconnectInstagram(); setInstagram(null); toast('Instagram disconnected') })}
            >
              {busy !== 'disconnect' && <Unplug className="size-4" />} Disconnect
            </Button>
          </div>
        </>
      ) : (
        <Button className="mt-5" loading={busy === 'connect'} onClick={() => run('connect', () => startInstagramConnect({ returnTo: window.location.pathname, importProfile: true }))}>
          <InstagramIcon size={16} /> Connect Instagram
        </Button>
      )}
    </Card>
  )
}

function PageSettingsCard() {
  const { page, updatePage } = usePage()
  const toast = useToast()
  const [username, setUsername] = useState(page.username)
  const check = useUsernameCheck(username, page.username)
  const [saving, setSaving] = useState(false)

  async function saveUsername() {
    setSaving(true)
    const { error } = await supabase.from('pages').update({ username }).eq('id', page.id)
    setSaving(false)
    if (error) return toast(errorMessage(error), 'error')
    updatePage({ username })
    toast('Username updated — remember to update your bio link')
  }

  return (
    <Card className="p-5 sm:p-7">
      <h2 className="text-lg font-bold">Page</h2>
      <div className="mt-5 grid gap-4">
        <div>
          <label className="mb-1.5 block text-sm font-medium text-ink-700" htmlFor="username">Username</label>
          <div className="flex flex-col gap-2 sm:flex-row">
            <div className="flex flex-1 items-center rounded-2xl border border-ink/10 bg-cream pl-4 focus-within:border-lilac focus-within:bg-white">
              <span className="text-[15px] text-ink-500">{PUBLIC_DOMAIN}/</span>
              <input id="username" className="h-12 min-w-0 flex-1 bg-transparent pr-4 text-[15px] font-semibold outline-none" value={username} onChange={(e) => setUsername(e.target.value.toLowerCase().replace(/[^a-z0-9._]/g, '').slice(0, 30))} />
            </div>
            <Button onClick={saveUsername} loading={saving} disabled={username === page.username || check.status !== 'ok'}>Save</Button>
          </div>
          {username !== page.username && <p className={`mt-1.5 text-xs font-medium ${check.status === 'ok' ? 'text-teal' : 'text-ink-500'}`}>{check.message}</p>}
          <p className="mt-1.5 text-xs text-ink-500">Changing it breaks old links and QR codes.</p>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <Select label="Niche" value={page.niche || ''} onChange={(e) => updatePage({ niche: e.target.value })} options={[{ value: '', label: 'Choose…' }, ...NICHES.map((n) => ({ value: n, label: n }))]} />
          <Select label="Page language" value={page.language} onChange={(e) => updatePage({ language: e.target.value })} options={LANGUAGES} />
        </div>
      </div>
    </Card>
  )
}

function AccountCard() {
  const { profile, user, refreshProfile } = useAuth()
  const toast = useToast()
  const [name, setName] = useState(profile?.full_name || '')
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')

  async function saveName() {
    const { error } = await supabase.from('profiles').update({ full_name: name.trim() }).eq('id', user.id)
    if (error) return toast(errorMessage(error), 'error')
    refreshProfile()
    toast('Name updated')
  }
  async function savePassword() {
    const problem = validatePasswords(password, confirmPassword)
    if (problem) return toast(problem, 'error')
    try {
      await storePassword(password)
    } catch (err) {
      return toast(err.message, 'error')
    }
    setPassword('')
    setConfirmPassword('')
    toast('Password saved')
  }

  return (
    <Card className="p-5 sm:p-7">
      <h2 className="text-lg font-bold">Account</h2>
      <div className="mt-5 grid gap-4">
        <Input label="Email" value={user.email} disabled hint={user.app_metadata?.provider === 'google' ? 'Signed in with Google' : undefined} />
        <div className="flex flex-col gap-2 sm:flex-row sm:items-end">
          <Input className="flex-1" label="Full name" value={name} maxLength={120} onChange={(e) => setName(e.target.value)} />
          <Button variant="soft" onClick={saveName} disabled={name === (profile?.full_name || '')}>Save</Button>
        </div>
        <PasswordInput label="New password" autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="At least 8 characters" />
        <PasswordInput label="Confirm password" autoComplete="new-password" value={confirmPassword} onChange={(e) => setConfirmPassword(e.target.value)} />
        <Button variant="soft" className="w-fit" onClick={savePassword} disabled={!password}>Save password</Button>
      </div>
    </Card>
  )
}

function PrivacyCard() {
  const { page, blocks, instagram } = usePage()
  const { profile, signOut } = useAuth()
  const toast = useToast()
  const [open, setOpen] = useState(false)
  const [confirmText, setConfirmText] = useState('')
  const [deleting, setDeleting] = useState(false)

  async function exportData() {
    const { data: leads } = await supabase.from('leads').select('*').eq('page_id', page.id).limit(10000)
    const { data: daily } = await supabase.from('page_daily').select('*').eq('page_id', page.id)
    const blob = new Blob([JSON.stringify({ exported_at: new Date().toISOString(), profile, page, blocks, instagram, leads, analytics_daily: daily }, null, 2)], { type: 'application/json' })
    const a = document.createElement('a')
    a.href = URL.createObjectURL(blob)
    a.download = `${page.username}-data-export.json`
    a.click()
    URL.revokeObjectURL(a.href)
  }

  async function deleteAccount() {
    setDeleting(true)
    try {
      await invokeFunction('account', { action: 'delete' })
      await signOut()
      window.location.assign('/')
    } catch (err) {
      toast(err.message, 'error')
      setDeleting(false)
    }
  }

  return (
    <Card className="p-5 sm:p-7">
      <h2 className="text-lg font-bold">Your data</h2>
      <p className="mt-1 text-sm text-ink-500">Download everything we store about you, or permanently delete your account (DPDP Act rights).</p>
      <div className="mt-5 flex flex-wrap gap-2">
        <Button variant="outline" size="sm" onClick={exportData}><Download className="size-4" /> Export my data</Button>
        <Button variant="dangerSoft" size="sm" onClick={() => setOpen(true)}><Trash2 className="size-4" /> Delete account</Button>
      </div>
      <Modal open={open} onClose={() => setOpen(false)} title="Delete your account?">
        <Alert>This permanently deletes your page, blocks, leads, analytics and Instagram connection. It can’t be undone.</Alert>
        <Input
          className="mt-4"
          label={<>Type <strong>{page.username}</strong> to confirm</>}
          value={confirmText}
          onChange={(e) => setConfirmText(e.target.value)}
        />        <div className="mt-5 flex justify-end gap-2">
          <Button variant="ghost" onClick={() => setOpen(false)}>Cancel</Button>
          <Button variant="danger" loading={deleting} disabled={confirmText !== page.username} onClick={deleteAccount}>Delete forever</Button>
        </div>
      </Modal>
    </Card>
  )
}

function SocialLinksCard() {
  const { page, updatePage } = usePage()
  const [expanded, setExpanded] = useState(false)
  const socials = page.socials || {}
  const list = expanded ? SOCIALS : SOCIALS.filter((s, i) => i < MAIN_SOCIALS || socials[s.key])
  return (
    <Card className="p-5 sm:p-7">
      <h2 className="flex items-center gap-1 text-lg font-bold">Social links <InfoButton label="Social icons" /></h2>
      <p className="mt-1 text-sm text-ink-500">Each one you fill in shows as an icon under your name on your site. Paste a username or a full link.</p>
      <div className="mt-5 grid gap-3">
        {list.map((s) => {
          const Icon = SOCIAL_ICONS[s.key]
          return (
            <label key={s.key} className="flex items-center gap-2 rounded-2xl border border-ink/10 bg-cream py-1 pr-1 pl-3 focus-within:border-lilac focus-within:bg-white">
              <Icon size={18} className="shrink-0" />
              <span className="sr-only">{s.label}</span>
              <input
                className="h-10 min-w-0 flex-1 bg-transparent text-sm outline-none placeholder:text-ink-400"
                placeholder={`${s.label} ${s.placeholder}`}
                value={socials[s.key] || ''}
                maxLength={200}
                onChange={(e) => {
                  const value = e.target.value.trim()
                  updatePage((p) => ({ socials: { ...p.socials, [s.key]: value } }))
                }}
              />
            </label>
          )
        })}
      </div>
      {!expanded && list.length < SOCIALS.length && (
        <button type="button" onClick={() => setExpanded(true)} className="mt-3 text-sm font-semibold underline underline-offset-4">
          Show all platforms
        </button>
      )}
    </Card>
  )
}

export default function Settings() {
  const [params, setParams] = useSearchParams()
  const toast = useToast()
  const { reload } = usePage()

  useEffect(() => {
    if (params.get('instagram') === 'connected') {
      toast('Instagram connected!')
      reload()
      setParams({}, { replace: true })
    }
  }, [params, setParams, toast, reload])

  return (
    <div className="space-y-4">
      <PageHeading title="Settings." />
      {/* Cards flow into two columns of balanced height, whatever their sizes */}
      <div className="gap-4 lg:columns-2 [&>*]:mb-4 [&>*]:break-inside-avoid">
        <SocialLinksCard />
        <AccountCard />
        <PaymentsCard />
        <TwoFactorCard />
        <WhatsappAlertsCard />
        {INSTAGRAM_ENABLED && <InstagramCard />}
        <ConnectedAccountsCard />
        <PageSettingsCard />
        <PrivacyCard />
        {/* Hidden for now: custom domain and SEO & sharing */}
        {SHOW_DOMAIN_AND_SEO && <CustomDomainCard />}
        {SHOW_DOMAIN_AND_SEO && <SeoTrackingCard />}
      </div>
    </div>
  )
}
