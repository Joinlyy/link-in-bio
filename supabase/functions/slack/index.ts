// Posts a short message to the team's Slack channel. Called only by the database (pg_net) with the cron secret.
import { handle, HttpError, json } from '../_shared/utils.ts'

const CRON_SECRET = Deno.env.get('CRON_SECRET') ?? ''
const HOOK = Deno.env.get('SLACK_WEBHOOK_URL') ?? ''
// Support requests and disputes go to their own channel (#user-problems)
const HOOK_SUPPORT = Deno.env.get('SLACK_WEBHOOK_SUPPORT') ?? HOOK

function sameSecret(a: string, b: string) {
  if (!a || !b || a.length !== b.length) return false
  let diff = 0
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i)
  return diff === 0
}

Deno.serve(handle(async (req) => {
  if (req.method !== 'POST') throw new HttpError(405, 'Method not allowed')
  if (!sameSecret(req.headers.get('x-cron-secret') ?? '', CRON_SECRET)) throw new HttpError(401, 'Unauthorized')
  const body = await req.json().catch(() => ({}))
  const hook = body.channel === 'support' ? HOOK_SUPPORT : HOOK
  if (!hook.startsWith('https://hooks.slack.com/')) throw new HttpError(500, 'Slack is not set up')
  const text = String(body.text ?? '').slice(0, 3000)
  if (!text) throw new HttpError(400, 'No text')
  const res = await fetch(hook, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ text }) })
  if (!res.ok) throw new HttpError(502, `Slack answered ${res.status}`)
  return json({ ok: true })
}))
