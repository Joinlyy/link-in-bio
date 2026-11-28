import { useCallback, useEffect, useMemo, useState } from 'react'
import { ArrowDown, ArrowLeft, ArrowUp, ClipboardList, Copy, Download, ExternalLink, Plus, Trash2 } from 'lucide-react'
import { useAuth } from '../context/AuthContext'
import { errorMessage, supabase } from '../lib/supabase'
import { useOwnerFeatures } from '../lib/usePlan'
import { blankForm, downloadCsv, FIELD_TYPES, formUrl, fromTemplate, FORM_TEMPLATES, MAX_FIELDS, newField, TYPE_LABEL } from '../lib/forms'
import { Alert, Badge, Button, Card, Empty, Input, Modal, Select, Spinner, Textarea, Toggle, useToast, askConfirm } from './ui'
import { DataTable } from './DataTable'

const when = (d) => new Date(d).toLocaleString('en-IN', { day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit' })
const show = (v) => (Array.isArray(v) ? v.join(', ') : v || '')

/** Build public forms, share the link, read the responses. Used on the creator dashboard and in admin. */
export default function FormsManager() {
  const { user } = useAuth()
  const toast = useToast()
  const features = useOwnerFeatures(user?.id)
  const [forms, setForms] = useState(null)
  const [view, setView] = useState({ mode: 'list' })
  const [picking, setPicking] = useState(false)

  const load = useCallback(async () => {
    const { data } = await supabase.from('forms').select('*').order('created_at', { ascending: false })
    setForms(data || [])
  }, [])
  useEffect(() => {
    load()
  }, [load])

  const activeMax = features?.forms_active_max ?? 5
  const perMonth = features?.forms_per_month
  const activeCount = (forms || []).filter((f) => f.is_active).length

  async function toggle(f, on) {
    const { error } = await supabase.from('forms').update({ is_active: on }).eq('id', f.id)
    if (error) return toast(errorMessage(error), 'error')
    load()
  }
  async function remove(f) {
    if (!(await askConfirm({ title: `Delete "${f.title}"?`, message: `The link stops working and all ${f.response_count} responses are deleted. Download them first if you need them.`, confirmLabel: 'Delete form' }))) return
    const { error } = await supabase.from('forms').delete().eq('id', f.id)
    if (error) return toast(errorMessage(error), 'error')
    toast('Form deleted')
    load()
  }
  async function copy(f) {
    try {
      await navigator.clipboard.writeText(formUrl(f.slug))
      toast('Link copied')
    } catch {
      toast(formUrl(f.slug))
    }
  }

  if (view.mode === 'edit') return <FormEditor initial={view.form} onClose={() => { setView({ mode: 'list' }); load() }} />
  if (view.mode === 'responses') return <Responses form={view.form} onBack={() => { setView({ mode: 'list' }); load() }} />

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-ink-600">
          {activeCount} of {activeMax} forms active
          {perMonth != null ? ` · ${perMonth} new forms a month on your plan` : ' · no limit on creating forms'}
        </p>
        <Button onClick={() => setPicking(true)}><Plus className="size-4" /> New form</Button>
      </div>

      {forms === null ? (
        <div className="grid h-40 place-items-center"><Spinner /></div>
      ) : forms.length === 0 ? (
        <Empty icon={ClipboardList} title="No forms yet" action={<Button onClick={() => setPicking(true)}>Create your first form</Button>}>
          Collect names, contacts and answers with a link you can share anywhere.
        </Empty>
      ) : (
        <div className="grid gap-3">
          {forms.map((f) => (
            <Card key={f.id} className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:p-5">
              <div className="min-w-0 flex-1">
                <p className="flex flex-wrap items-center gap-2 font-semibold">{f.title} {f.is_active ? <Badge tone="green">Active</Badge> : <Badge>Off</Badge>}</p>
                <p className="truncate text-sm text-ink-500">{f.response_count} response{f.response_count === 1 ? '' : 's'} · {f.fields.length} question{f.fields.length === 1 ? '' : 's'} · {formUrl(f.slug)}</p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <Toggle label="" checked={f.is_active} onChange={(v) => toggle(f, v)} />
                <Button variant="outline" size="sm" onClick={() => copy(f)}><Copy className="size-4" /> Copy link</Button>
                <Button variant="soft" size="sm" onClick={() => setView({ mode: 'responses', form: f })}>Responses</Button>
                <Button variant="outline" size="sm" onClick={() => setView({ mode: 'edit', form: f })}>Edit</Button>
                <button type="button" onClick={() => remove(f)} className="grid size-9 place-items-center rounded-full text-ink-500 hover:bg-cream" aria-label="Delete form"><Trash2 className="size-4" /></button>
              </div>
            </Card>
          ))}
        </div>
      )}

      <Modal open={picking} onClose={() => setPicking(false)} title="Start a form" wide>
        <div className="grid gap-3 sm:grid-cols-2">
          <button type="button" onClick={() => { setPicking(false); setView({ mode: 'edit', form: blankForm() }) }} className="rounded-2xl border-2 border-dashed border-ink/15 p-4 text-left hover:border-ink/40">
            <p className="text-2xl">✏️</p>
            <p className="mt-1 font-semibold">Blank form</p>
            <p className="text-sm text-ink-500">Start from scratch and add your own questions.</p>
          </button>
          {FORM_TEMPLATES.map((t) => (
            <button key={t.key} type="button" onClick={() => { setPicking(false); setView({ mode: 'edit', form: fromTemplate(t) }) }} className="rounded-2xl bg-cream p-4 text-left hover:bg-cream-300">
              <p className="text-2xl">{t.emoji}</p>
              <p className="mt-1 font-semibold">{t.name}</p>
              <p className="text-sm text-ink-500">{t.desc}</p>
            </button>
          ))}
        </div>
      </Modal>
    </div>
  )
}

function FormEditor({ initial, onClose }) {
  const toast = useToast()
  const { user } = useAuth()
  const [form, setForm] = useState(initial)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [saved, setSaved] = useState(initial.id ? initial : null)
  const set = (patch) => setForm((f) => ({ ...f, ...patch }))
  const setField = (i, patch) => set({ fields: form.fields.map((f, j) => (j === i ? { ...f, ...patch } : f)) })
  const move = (i, d) => {
    const next = [...form.fields]
    ;[next[i], next[i + d]] = [next[i + d], next[i]]
    set({ fields: next })
  }

  async function save() {
    setError('')
    if (!form.title.trim()) return setError('Give your form a title')
    const fields = form.fields.map((f) => ({
      id: f.id, label: f.label.trim(), type: f.type, required: !!f.required,
      ...(f.type === 'select' || f.type === 'multi' ? { options: [...new Set((f.options || []).map((o) => o.trim()).filter(Boolean))] } : {}),
    }))
    if (fields.some((f) => !f.label)) return setError('Every question needs a label')
    if (fields.some((f) => f.options && f.options.length < 2)) return setError('Choice questions need at least 2 options')
    const body = { title: form.title.trim(), description: form.description || '', fields, submit_label: form.submit_label || 'Submit', success_message: form.success_message || 'Thank you!' }
    setBusy(true)
    const res = saved
      ? await supabase.from('forms').update(body).eq('id', saved.id).select().single()
      : await supabase.from('forms').insert({ ...body, owner_id: user.id, is_active: true }).select().single()
    setBusy(false)
    if (res.error) return setError(errorMessage(res.error))
    setSaved(res.data)
    toast(saved ? 'Form saved' : 'Form created. Copy the link to share it.')
  }

  return (
    <div className="space-y-4">
      <button type="button" onClick={onClose} className="inline-flex items-center gap-1 text-sm font-semibold text-ink-500 hover:text-ink"><ArrowLeft className="size-4" /> All forms</button>

      {saved && (
        <Card className="flex flex-col gap-2 bg-lime-200 p-4 sm:flex-row sm:items-center sm:justify-between">
          <p className="min-w-0 truncate text-sm font-semibold">Share this link: {formUrl(saved.slug)}</p>
          <div className="flex gap-2">
            <Button size="sm" variant="outline" onClick={() => navigator.clipboard.writeText(formUrl(saved.slug)).then(() => toast('Link copied'))}><Copy className="size-4" /> Copy</Button>
            <Button size="sm" variant="outline" href={formUrl(saved.slug)} target="_blank" rel="noreferrer"><ExternalLink className="size-4" /> Open</Button>
          </div>
        </Card>
      )}

      <Card className="grid gap-4 p-5 sm:p-7">
        <Input label="Form title" value={form.title} maxLength={100} onChange={(e) => set({ title: e.target.value })} />
        <Textarea label="Short description (optional)" rows={2} maxLength={500} value={form.description} onChange={(e) => set({ description: e.target.value })} />
      </Card>

      <Card className="p-5 sm:p-7">
        <h2 className="text-lg font-bold">Questions</h2>
        <p className="mt-1 text-sm text-ink-500">Name and an email or phone number are always asked. Add your own questions below.</p>
        <div className="mt-4 grid gap-2">
          <div className="flex items-center justify-between rounded-2xl bg-cream px-4 py-3 text-sm"><span className="font-semibold">Name</span><Badge>Always asked, required</Badge></div>
          <div className="flex items-center justify-between rounded-2xl bg-cream px-4 py-3 text-sm"><span className="font-semibold">Email and phone number</span><Badge>Always asked, one is required</Badge></div>
        </div>

        <div className="mt-4 grid gap-3">
          {form.fields.map((f, i) => (
            <div key={f.id} className="rounded-2xl border border-ink/10 p-4">
              <div className="grid gap-3 sm:grid-cols-[1fr_220px]">
                <Input label={`Question ${i + 1}`} value={f.label} maxLength={120} onChange={(e) => setField(i, { label: e.target.value })} />
                <Select label="Type" value={f.type} options={FIELD_TYPES} onChange={(e) => setField(i, { type: e.target.value, ...(e.target.value === 'select' || e.target.value === 'multi' ? { options: f.options || ['Option 1', 'Option 2'] } : {}) })} />
              </div>
              {(f.type === 'select' || f.type === 'multi') && (
                <Textarea className="mt-3" label="Options (one on each line)" rows={4} maxLength={2400} value={(f.options || []).join('\n')} onChange={(e) => setField(i, { options: e.target.value.split('\n') })} />
              )}
              <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
                <Toggle label="Required" checked={!!f.required} onChange={(v) => setField(i, { required: v })} />
                <span className="flex gap-1">
                  <button type="button" disabled={i === 0} onClick={() => move(i, -1)} className="grid size-9 place-items-center rounded-full bg-cream disabled:opacity-30" aria-label="Move up"><ArrowUp className="size-4" /></button>
                  <button type="button" disabled={i === form.fields.length - 1} onClick={() => move(i, 1)} className="grid size-9 place-items-center rounded-full bg-cream disabled:opacity-30" aria-label="Move down"><ArrowDown className="size-4" /></button>
                  <button type="button" onClick={() => set({ fields: form.fields.filter((_, j) => j !== i) })} className="grid size-9 place-items-center rounded-full bg-cream text-red-600" aria-label="Remove question"><Trash2 className="size-4" /></button>
                </span>
              </div>
            </div>
          ))}
        </div>

        {form.fields.length < MAX_FIELDS ? (
          <div className="mt-4 flex flex-wrap gap-2">
            {FIELD_TYPES.map((t) => <Button key={t.value} variant="outline" size="sm" onClick={() => set({ fields: [...form.fields, newField(t.value)] })}><Plus className="size-4" /> {t.label}</Button>)}
          </div>
        ) : <p className="mt-4 text-sm text-ink-500">A form can have up to {MAX_FIELDS} questions.</p>}
      </Card>

      <Card className="grid gap-4 p-5 sm:grid-cols-2 sm:p-7">
        <Input label="Button text" maxLength={30} value={form.submit_label} onChange={(e) => set({ submit_label: e.target.value })} />
        <Input label="Message after sending" maxLength={300} value={form.success_message} onChange={(e) => set({ success_message: e.target.value })} />
      </Card>

      {error && <Alert>{error}</Alert>}
      <div className="flex gap-2">
        <Button loading={busy} onClick={save}>{saved ? 'Save changes' : 'Create form'}</Button>
        <Button variant="ghost" onClick={onClose}>{saved ? 'Done' : 'Cancel'}</Button>
      </div>
    </div>
  )
}

function Responses({ form, onBack }) {
  const toast = useToast()
  const [rows, setRows] = useState(null)
  const [open, setOpen] = useState(null)

  const load = useCallback(async () => {
    const { data } = await supabase.from('form_responses').select('*').eq('form_id', form.id).order('created_at', { ascending: false }).limit(5000)
    setRows(data || [])
  }, [form.id])
  useEffect(() => {
    load()
  }, [load])

  const columns = useMemo(() => [
    { key: 'when', label: 'Date', value: (r) => r.created_at, className: 'whitespace-nowrap text-ink-600', render: (r) => when(r.created_at) },
    { key: 'name', label: 'Name', value: (r) => r.name, className: 'font-semibold' },
    { key: 'email', label: 'Email', value: (r) => r.email || '', render: (r) => r.email || '—' },
    { key: 'phone', label: 'Phone', value: (r) => r.phone || '', render: (r) => r.phone || '—' },
    ...form.fields.map((f) => ({ key: f.id, label: f.label, value: (r) => show(r.answers?.[f.id]), className: 'max-w-56 truncate', render: (r) => show(r.answers?.[f.id]) || '—' })),
  ], [form.fields])

  async function remove(r) {
    if (!(await askConfirm({ title: 'Delete this response?', message: `The answer from ${r.name} is deleted for good.`, confirmLabel: 'Delete' }))) return
    const { error } = await supabase.from('form_responses').delete().eq('id', r.id)
    if (error) return toast(errorMessage(error), 'error')
    setOpen(null)
    load()
  }

  return (
    <div className="space-y-4">
      <button type="button" onClick={onBack} className="inline-flex items-center gap-1 text-sm font-semibold text-ink-500 hover:text-ink"><ArrowLeft className="size-4" /> All forms</button>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-xl font-bold">{form.title} · {rows ? rows.length : '…'} response{rows?.length === 1 ? '' : 's'}</h2>
        <Button variant="outline" size="sm" disabled={!rows?.length} onClick={() => downloadCsv(form, rows)}><Download className="size-4" /> Download CSV</Button>
      </div>
      {rows === null ? <div className="grid h-40 place-items-center"><Spinner /></div> : rows.length === 0 ? (
        <Empty icon={ClipboardList} title="No responses yet">Share the form link and the answers appear here.</Empty>
      ) : (
        <Card className="overflow-hidden"><DataTable bare rows={rows} columns={columns} minWidth={720 + form.fields.length * 120} onRowClick={setOpen} /></Card>
      )}

      <Modal open={Boolean(open)} onClose={() => setOpen(null)} title="Full response">
        {open && (
          <div className="space-y-3 text-sm">
            <p className="text-ink-500">{when(open.created_at)}</p>
            {[['Name', open.name], ['Email', open.email], ['Phone', open.phone], ...form.fields.map((f) => [f.label, show(open.answers?.[f.id])])].map(([k, v]) => (
              <div key={k}><p className="text-xs font-semibold text-ink-500">{k} <span className="font-normal">({k === 'Name' || k === 'Email' || k === 'Phone' ? 'contact' : TYPE_LABEL[form.fields.find((f) => f.label === k)?.type] || ''})</span></p><p className="whitespace-pre-wrap">{v || '—'}</p></div>
            ))}
            <div className="flex justify-end pt-2"><Button variant="dangerSoft" size="sm" onClick={() => remove(open)}><Trash2 className="size-4" /> Delete response</Button></div>
          </div>
        )}
      </Modal>
    </div>
  )
}
