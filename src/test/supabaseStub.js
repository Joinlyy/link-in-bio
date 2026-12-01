// A stand-in for the Supabase client used by the page smoke tests. Every query resolves to an empty result,
// except a few tables where a signed-in creator needs one row (their profile and their page).
const USER = { id: '00000000-0000-4000-8000-000000000001', email: 'smoke@test.invalid', app_metadata: {}, user_metadata: {} }
const SESSION = { user: USER, access_token: 'x', refresh_token: 'y', expires_at: 9999999999 }

export const FIXTURES = {
  profiles: [{ id: USER.id, email: USER.email, full_name: 'Smoke Test', role: 'creator', status: 'active', plan: 'free', heard_from: 'social', username: 'smoke' }],
  pages: [{ id: '00000000-0000-4000-8000-000000000002', owner_id: USER.id, username: 'smoke', display_name: 'Smoke', bio: '', is_published: true, theme: {}, settings: {} }],
}

function query(table) {
  const rows = FIXTURES[table] || []
  const result = () => ({ data: rows, error: null, count: rows.length })
  const single = () => ({ data: rows[0] ?? null, error: null })
  const q = new Proxy(function () {}, {
    get(_t, prop) {
      if (prop === 'then') return (res, rej) => Promise.resolve(result()).then(res, rej)
      if (prop === 'maybeSingle' || prop === 'single') return () => Promise.resolve(single())
      return () => q
    },
    apply: () => q,
  })
  return q
}

export const supabase = {
  from: (table) => query(table),
  rpc: () => Promise.resolve({ data: null, error: null }),
  functions: { invoke: () => Promise.resolve({ data: {}, error: null }) },
  storage: { from: () => ({ getPublicUrl: () => ({ data: { publicUrl: '' } }), list: () => Promise.resolve({ data: [], error: null }) }) },
  channel: () => ({ on() { return this }, subscribe() { return this }, unsubscribe() {} }),
  removeChannel: () => {},
  auth: {
    getSession: () => Promise.resolve({ data: { session: SESSION } }),
    getUser: () => Promise.resolve({ data: { user: USER } }),
    onAuthStateChange: () => ({ data: { subscription: { unsubscribe() {} } } }),
    mfa: { listFactors: () => Promise.resolve({ data: { totp: [], all: [] }, error: null }), getAuthenticatorAssuranceLevel: () => Promise.resolve({ data: { currentLevel: 'aal1', nextLevel: 'aal1' } }) },
    signOut: () => Promise.resolve({ error: null }),
  },
}

export const errorMessage = (e, f = 'Something went wrong.') => e?.message || f
export const invokeFunction = () => Promise.resolve({})
