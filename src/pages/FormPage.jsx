import { useEffect, useState } from 'react'
import { useParams } from 'react-router-dom'
import { CircleCheck } from 'lucide-react'
import { errorMessage, supabase } from '../lib/supabase'
import { Alert, Button, Card, FullScreenLoader, Input, Select, Textarea } from '../components/ui'

/** The public page of a form: /f/<link>. Anyone can fill it in, no sign-in. */
export default function FormPage() {
  const { slug } = useParams()
  const [form, setForm] = useState(undefined)
  const [base, setBase] = useState({ name: '', email: '', phone: '' })
  const [answers, setAnswers] = useState({})
  const [hp, setHp] = useState('')
  const [state, setState] = useState({ status: 'idle', error: '', message: '' })

  useEffect(() => {
    document.title = 'Form · Joinlyy'
    let meta = document.querySelector('meta[name="robots"]')
    if (!meta) {
      meta = document.createElement('meta')
      meta.name = 'robots'
      document.head.appendChild(meta)
    }
    meta.content = 'noindex'
    supabase.rpc('get_public_form', { p_slug: slug }).then(({ data }) => {
      setForm(data || null)
      if (data?.title) document.title = `${data.title} · Joinlyy`
    })
  }, [slug])

  if (form === undefined) return <FullScreenLoader />

  const shell = (children) => (
    <div className="min-h-screen bg-cream px-4 py-8 sm:py-14">
      <div className="mx-auto w-full max-w-xl">{children}</div>
      <p className="mt-8 text-center text-xs text-ink-400">Made with <a href="https://www.joinlyy.com" className="font-semibold underline underline-offset-2">Joinlyy</a>. Your answers go to the form owner.</p>
    </div>
  )

  if (!form) {
    return shell(
      <Card className="p-8 text-center">
        <h1 className="font-display text-2xl font-bold">This form is closed</h1>
        <p className="mt-2 text-sm text-ink-500">The link may be wrong, or the owner has turned the form off.</p>
      </Card>,
    )
  }

  async function onSubmit(e) {
    e.preventDefault()
    setState({ status: 'loading', error: '', message: '' })
    const { data, error } = await supabase.rpc('submit_form_response', {
      p_slug: slug, p_name: base.name, p_email: base.email.trim() || null, p_phone: base.phone.trim() || null, p_answers: answers, p_hp: hp,
    })
    if (error) return setState({ status: 'idle', error: errorMessage(error), message: '' })
    setState({ status: 'done', error: '', message: data?.message || 'Thank you!' })
  }

  if (state.status === 'done') {
    return shell(
      <Card className="p-8 text-center">
        <CircleCheck className="mx-auto size-10 text-ink" />
        <h1 className="mt-3 font-display text-2xl font-bold">Sent</h1>
        <p className="mt-2 text-ink-600">{state.message}</p>
      </Card>,
    )
  }

  const set = (id, v) => setAnswers((a) => ({ ...a, [id]: v }))

  return shell(
    <Card className="p-6 sm:p-8">
      <p className="eyebrow text-ink-500">By {form.by}</p>
      <h1 className="mt-1 font-display text-3xl leading-tight font-bold">{form.title}</h1>
      {form.description && <p className="mt-2 whitespace-pre-line text-ink-600">{form.description}</p>}
      <form onSubmit={onSubmit} className="mt-6 grid gap-4">
        <Input label="Your name *" required maxLength={100} autoComplete="name" value={base.name} onChange={(e) => setBase({ ...base, name: e.target.value })} />
        <div className="grid gap-4 sm:grid-cols-2">
          <Input label="Email" type="email" maxLength={254} autoComplete="email" value={base.email} onChange={(e) => setBase({ ...base, email: e.target.value })} />
          <Input label="Phone / WhatsApp" type="tel" inputMode="tel" maxLength={20} autoComplete="tel" value={base.phone} onChange={(e) => setBase({ ...base, phone: e.target.value })} />
        </div>
        <p className="-mt-2 text-xs text-ink-500">Please add an email or a phone number so they can reach you.</p>

        {form.fields.map((f) => {
          const label = `${f.label}${f.required ? ' *' : ''}`
          if (f.type === 'long') return <Textarea key={f.id} label={label} rows={4} maxLength={3000} required={f.required} value={answers[f.id] || ''} onChange={(e) => set(f.id, e.target.value)} />
          if (f.type === 'select') {
            return <Select key={f.id} label={label} required={f.required} value={answers[f.id] || ''} onChange={(e) => set(f.id, e.target.value)} options={[{ value: '', label: 'Choose…' }, ...f.options.map((o) => ({ value: o, label: o }))]} />
          }
          if (f.type === 'multi') {
            const chosen = answers[f.id] || []
            return (
              <fieldset key={f.id}>
                <legend className="mb-2 text-sm font-semibold">{label}</legend>
                <div className="grid gap-2">
                  {f.options.map((o) => (
                    <label key={o} className="flex cursor-pointer items-center gap-3 rounded-2xl bg-cream px-4 py-3 text-sm">
                      <input type="checkbox" className="size-4 accent-ink" checked={chosen.includes(o)} onChange={(e) => set(f.id, e.target.checked ? [...chosen, o] : chosen.filter((x) => x !== o))} />
                      {o}
                    </label>
                  ))}
                </div>
              </fieldset>
            )
          }
          return <Input key={f.id} label={label} maxLength={500} required={f.required} value={answers[f.id] || ''} onChange={(e) => set(f.id, e.target.value)} />
        })}

        {/* Hidden from people: only bots fill this in */}
        <div aria-hidden="true" className="absolute -left-[9999px] h-0 w-0 overflow-hidden">
          <label>Leave this empty<input tabIndex={-1} autoComplete="off" value={hp} onChange={(e) => setHp(e.target.value)} /></label>
        </div>

        {state.error && <Alert>{state.error}</Alert>}
        <Button type="submit" loading={state.status === 'loading'} className="h-12">{form.submit_label}</Button>
      </form>
    </Card>,
  )
}
