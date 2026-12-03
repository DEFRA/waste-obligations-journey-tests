import { test, expect } from '../fixtures/pages.fixture.js'
import {
  FEATURE_MANAGE_OBLIGATIONS,
  skipUnlessEnabled,
  skipUnlessFeatureFlagEnabled,
  skipUnlessPrnsConfigured,
  expectSeededOnLocal
} from '../utils/environment-features.js'
import {
  getObligationsUrl,
  getPrnUrl,
  usesPackagingEntryPoint
} from '../utils/journey-entry-point.js'
import { getComplianceYear } from '../utils/journey-clock.js'
import { signInThroughB2C } from '../utils/login.js'
import { ensureProxySessionForWebKit } from '../utils/proxy-session.js'
import { getOrgId, listAwaitingPrns } from '../utils/waste-obligations-api.js'
import { expectPdf } from '../utils/pdf-download.js'
import { labelsExcludedFromPdf } from '../pages/prn-page.js'

// Basic users can read their PRNs and PERNs and download them, but not accept
// or reject them. They need their own accounts, so the journey runs only where
// those are configured.
const BASIC_ACCOUNTS = [
  {
    account: 'dp',
    label: 'Producer (DP)',
    emailVar: 'EPR_BASIC_USER_EMAIL',
    passwordVar: 'EPR_BASIC_USER_PASSWORD'
  },
  {
    account: 'cso',
    label: 'Compliance scheme (CSO)',
    emailVar: 'EPR_CSO_BASIC_USER_EMAIL',
    passwordVar: 'EPR_CSO_BASIC_USER_PASSWORD'
  }
]

const NO_PERMISSION = 'You do not have permission to access this page'

test.use({ storageState: { cookies: [], origins: [] } })

for (const { account, label, emailVar, passwordVar } of BASIC_ACCOUNTS) {
  test.describe(`Basic user views PRNs and PERNs - ${label}`, () => {
    test.beforeEach(() => {
      skipUnlessPrnsConfigured()
      skipUnlessFeatureFlagEnabled(FEATURE_MANAGE_OBLIGATIONS)
      // The CDP entry point opens the certificate page, which basic users cannot see.
      skipUnlessEnabled(
        usesPackagingEntryPoint(),
        'Basic users sign in through Packaging account home'
      )
      skipUnlessEnabled(
        Boolean(process.env[emailVar] && process.env[passwordVar]),
        `${emailVar} and ${passwordVar} are not set for this environment`
      )
    })

    test('opens the list, a note and its PDF, but cannot accept or reject', async ({
      page,
      request,
      landingPage,
      obligationsPage,
      prnsListPage,
      prnPage
    }) => {
      test.setTimeout(180_000)
      const year = getComplianceYear()
      const awaiting = await listAwaitingPrns(request, getOrgId(account))
      expectSeededOnLocal(awaiting[0], 'a note awaiting acceptance')
      test.skip(awaiting.length === 0, 'No notes awaiting acceptance here')

      await test.step('sign in as the basic user at Packaging account home', async () => {
        await page.goto('/report-data', { timeout: 60_000 })
        await signInThroughB2C(
          page,
          process.env[emailVar],
          process.env[passwordVar]
        )
        await landingPage.expectLoaded()
      })

      await test.step(`open Manage your ${year} recycling obligations`, async () => {
        const url = getObligationsUrl(account, year).href
        await ensureProxySessionForWebKit(page, url)
        await page.goto(url, { timeout: 60_000 })
        await obligationsPage.expectLoadedForYear(year)
      })

      const prn =
        await test.step('the list shows the notes with nothing to select', async () => {
          await obligationsPage.openCdpPrnsList()
          await prnsListPage.expectLoaded()
          await prnsListPage.dismissCookieBannerIfShown()
          await prnsListPage.expectNothingToSelect()

          const [first] = await prnsListPage.readPrnRows()
          const note = awaiting.find(
            (candidate) => candidate.number === first.number
          )
          expect(
            note,
            `${first.number} is awaiting acceptance in the API`
          ).toBeDefined()
          return note
        })

      await test.step(`${prn.number} opens without accept or reject`, async () => {
        await prnsListPage.openPrn(prn)
        await prnPage.expectReadOnlyAwaitingPrn(prn)
      })

      await test.step('its PDF downloads', async () => {
        await expectPdf(await prnPage.download(prnPage.pdfButton()), prn, {
          excludes: labelsExcludedFromPdf(prn)
        })
      })

      for (const action of ['accept', 'reject']) {
        await test.step(`the ${action} step, opened by its address, is refused`, async () => {
          const url = getPrnUrl(account, prn.id, year)
          url.pathname = `${url.pathname}/confirm-${action}`
          await page.goto(url.href, { timeout: 60_000 })
          await expect(
            page.getByRole('heading', { name: NO_PERMISSION })
          ).toBeVisible()
        })
      }
    })
  })
}
