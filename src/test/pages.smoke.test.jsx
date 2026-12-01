// Smoke test: every main screen must render without throwing or logging a React error, even while its data is still loading.
// This would have caught the Billing page crash (reading .length of a list that had not loaded yet).
// Run it with: npm test
import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, render, waitFor } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { Suspense } from 'react'

vi.mock('../lib/supabase', async () => await import('./supabaseStub.js'))

import { AuthProvider, useAuth } from '../context/AuthContext'
import { PageProvider, usePage } from '../context/PageContext'

// The app only shows a screen once the user and their page are loaded (see RequireAuth and DashboardLayout): do the same here
function Ready({ children }) {
  const { loading, user } = useAuth()
  const { page } = usePage() || {}
  return !loading && user && page ? children : null
}

const pages = {
  'Billing': () => import('../pages/dashboard/Billing.jsx'),
  'Overview': () => import('../pages/dashboard/Overview.jsx'),
  'Automations': () => import('../pages/dashboard/Automations.jsx'),
  'Schedule posts': () => import('../pages/dashboard/SchedulePosts.jsx'),
  'Settings': () => import('../pages/dashboard/Settings.jsx'),
  'Forms': () => import('../pages/dashboard/Forms.jsx'),
  'Leads': () => import('../pages/dashboard/Leads.jsx'),
  'Analytics': () => import('../pages/dashboard/Analytics.jsx'),
  'Support': () => import('../pages/dashboard/Support.jsx'),
  'Admin coupons': () => import('../pages/admin/AdminCoupons.jsx'),
  'Admin partners': () => import('../pages/admin/AdminPartners.jsx'),
  'Admin plans': () => import('../pages/admin/AdminPlans.jsx'),
  'Partner home': () => import('../pages/partner/PartnerHome.jsx'),
  'Landing': () => import('../pages/Landing.jsx'),
}

afterEach(cleanup)

describe('pages render without crashing', () => {
  for (const [name, load] of Object.entries(pages)) {
    it(name, async () => {
      const errors = []
      const spy = vi.spyOn(console, 'error').mockImplementation((...args) => errors.push(args.map(String).join(' ')))
      const { default: Page } = await load()
      render(
        <MemoryRouter>
          <AuthProvider>
            <PageProvider>
              <Ready>
                <Suspense fallback={null}>
                  <Page />
                </Suspense>
              </Ready>
            </PageProvider>
          </AuthProvider>
        </MemoryRouter>,
      )
      // Let the first round of data requests finish: a crash while data is loading or after it arrives both show up
      await new Promise((r) => setTimeout(r, 300))
      await waitFor(() => expect(document.body).toBeTruthy())
      spy.mockRestore()
      const fatal = errors.filter((e) => /Uncaught|The above error occurred|Cannot read properties|is not a function|is not defined/.test(e))
      expect(fatal, fatal.join('\n')).toEqual([])
    })
  }
})
