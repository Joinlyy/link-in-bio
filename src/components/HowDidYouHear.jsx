import { useEffect, useMemo, useState } from 'react'
import { Gift, Handshake, Share2, Users } from 'lucide-react'
import { useAuth } from '../context/AuthContext'
import { errorMessage, supabase } from '../lib/supabase'
import { Alert, Button, Input } from './ui'

const OPTIONS = [
  { key: 'social', label: 'Joinlyy social media', hint: 'Instagram, YouTube or LinkedIn', icon: Share2 },
  { key: 'friends', label: 'Friends or family', hint: 'Someone told me', icon: Users },
  { key: 'partner', label: 'Joinlyy partner creators', hint: 'A creator who works with Joinlyy', icon: Handshake },
]

/**
 * Shown once, on a new creator's first visit to the dashboard. Choosing a partner creator ties the new account to that partner,
 * and the partner's coupon is then offered on the Billing page. It cannot be closed without an answer.
 */
export default function HowDidYouHear() {
  const { profile, refreshProfile } = useAuth()
  const [source, setSource] = useState('')
  const [partners, setPartners] = useState(null)
  const [partner, setPartner] = useState('')
  const [q, setQ] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  const show = profile?.role === 'creator' && profile?.heard_from === null
  useEffect(() => {
    if (show && source === 'partner' && partners === null) supabase.rpc('partner_choices').then(({ data }) => setPartners(data || []))
  }, [show, source, partners])

  const shown = useMemo(() => (partners || []).filter((p) => p.name.toLowerCase().includes(q.trim().toLowerCase())), [partners, q])
  if (!show) return null

  async function submit() {
    if (!source) return setError('Please choose one option.')
    if (source === 'partner' && !partner) return setError('Please choose the creator who told you about Joinlyy.')
    setBusy(true)
    setError('')
    const { error: err } = await supabase.rpc('set_heard_from', { p_source: source, p_partner: source === 'partner' ? partner : null })
    setBusy(false)
    if (err) return setError(errorMessage(err))
    refreshProfile()
  }

  return (
    <div className="fixed inset-0 z-[80] grid place-items-center overflow-y-auto bg-ink/60 p-4" role="dialog" aria-modal="true" aria-labelledby="hdyh-title">
      <div className="card my-auto w-full max-w-lg p-6 sm:p-8">
        <span className="grid size-12 place-items-center rounded-2xl bg-lime"><Gift className="size-6" /></span>
        <h2 id="hdyh-title" className="mt-4 font-display text-2xl font-bold">Where did you hear about us?</h2>
        <p className="mt-1 text-sm text-ink-600">It helps us, and it can <b>get you a discount</b> on your first plan if a creator told you about Joinlyy.</p>

        <div className="mt-5 grid gap-2.5" role="radiogroup" aria-label="Where did you hear about us">
          {OPTIONS.map((o) => (
            <button key={o.key} type="button" role="radio" aria-checked={source === o.key} onClick={() => { setSource(o.key); setError('') }}
              className={`flex items-center gap-3 rounded-2xl border-2 p-4 text-left transition ${source === o.key ? 'border-ink bg-lime-200' : 'border-ink/10 hover:border-ink/30'}`}>
              <span className="grid size-10 shrink-0 place-items-center rounded-full bg-ink text-white"><o.icon className="size-5" /></span>
              <span><span className="block font-semibold">{o.label}</span><span className="block text-sm text-ink-500">{o.hint}</span></span>
            </button>
          ))}
        </div>

        {source === 'partner' && (
          <div className="mt-4">
            <p className="mb-2 text-sm font-semibold">Which creator?</p>
            {partners === null ? <p className="text-sm text-ink-500">Loading…</p> : partners.length === 0 ? <p className="text-sm text-ink-500">No partner creators yet. Please choose another option.</p> : (
              <>
                {partners.length > 6 && <Input noCount placeholder="Search by name" value={q} onChange={(e) => setQ(e.target.value)} />}
                <div className="mt-2 grid max-h-52 gap-2 overflow-y-auto pr-1">
                  {shown.map((p) => (
                    <button key={p.id} type="button" onClick={() => { setPartner(p.id); setError('') }} className={`rounded-2xl px-4 py-3 text-left text-sm font-semibold ${partner === p.id ? 'bg-ink text-white' : 'bg-cream hover:bg-cream-300'}`}>{p.name}</button>
                  ))}
                  {shown.length === 0 && <p className="text-sm text-ink-500">No creator with that name.</p>}
                </div>
              </>
            )}
          </div>
        )}

        {error && <div className="mt-4"><Alert>{error}</Alert></div>}
        <Button className="mt-6 w-full" size="lg" loading={busy} onClick={submit}>Continue</Button>
      </div>
    </div>
  )
}
