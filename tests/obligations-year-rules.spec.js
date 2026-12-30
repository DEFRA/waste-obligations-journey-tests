import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { test, expect } from '../fixtures/pages.fixture.js'
import { skipUnlessEnabled } from '../utils/environment-features.js'
import { PREVIOUS_YEAR_CONTACT_EMAIL } from '../data/csoc.data.js'
import {
  getComplianceRecordUrl,
  getObligationsUrl,
  getWasteObligationsFrontendBaseUrl,
  usesPackagingEntryPoint
} from '../utils/journey-entry-point.js'
import {
  getComplianceYear,
  isFutureYearWindow
} from '../utils/journey-clock.js'
import { getOrgId, readObligations } from '../utils/waste-obligations-api.js'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const AUTH_DIR = path.join(__dirname, '..', 'playwright', '.auth')

const ACCOUNTS = [
  { account: 'dp', label: 'Producer (DP)', authFile: 'dp.json' },
  { account: 'cso', label: 'Compliance scheme (CSO)', authFile: 'cso.json' }
]

// The CDP obligations page for a year, on the CDP frontend.
function cdpObligationsUrl(account, year) {
  return new URL(
    getObligationsUrl(account, year).toString(),
    getWasteObligationsFrontendBaseUrl()
  ).toString()
}

// The frontend keeps the year in use in the session, and earlier tests in
// this file leave 2025 there. Opening the current year first makes it the
// year in use, so a year that cannot be chosen falls back to it.
async function useCurrentYear(page, obligationsPage, account) {
  const currentYear = getComplianceYear()

  await page.goto(cdpObligationsUrl(account, currentYear), { timeout: 60_000 })
  await obligationsPage.expectLoadedForYear(currentYear)

  return currentYear
}

for (const { account, label, authFile } of ACCOUNTS) {
  test.describe(`Obligations year rules - ${label}`, () => {
    test.use({ storageState: path.join(AUTH_DIR, authFile) })

    test.beforeEach(() => {
      skipUnlessEnabled(
        !usesPackagingEntryPoint(),
        'The year rules are checked on the CDP obligations page directly'
      )
    })

    test('2025 opens its record page, with the regulator contact', async ({
      page,
      complianceRecordPage
    }) => {
      await page.goto(cdpObligationsUrl(account, 2025), { timeout: 60_000 })

      await complianceRecordPage.expectLoadedFor(2025)
      await complianceRecordPage.expectNotSubmittedInService(2025, account)
      await complianceRecordPage.expectNothingToManage(2025)
      await complianceRecordPage.expectRegulatorContact(
        PREVIOUS_YEAR_CONTACT_EMAIL
      )
      expect(new URL(page.url()).pathname).toContain(
        '/obligations/compliance-record'
      )
    })

    test('choosing 2025 on Choose a year opens its record page', async ({
      page,
      chooseYearPage,
      complianceRecordPage
    }) => {
      await chooseYearPage.goto(account)
      await chooseYearPage.expectLoaded()
      await chooseYearPage.selectYear(2025)
      await chooseYearPage.clickContinue()

      await complianceRecordPage.expectLoadedFor(2025)
      expect(new URL(page.url()).pathname).toContain(
        '/obligations/compliance-record'
      )
    })

    test.describe('in Welsh', () => {
      // The language is kept in the saved sign-in session, which later tests
      // reuse, so English is switched back afterwards. A failed request is
      // tried again, as leaving Welsh behind would fail unrelated tests.
      test.afterEach(async ({ page }) => {
        const url = new URL(
          getComplianceRecordUrl(account).toString(),
          getWasteObligationsFrontendBaseUrl()
        )
        url.searchParams.set('lang', 'en')

        await expect(async () => {
          const response = await page.request.get(url.toString(), {
            timeout: 15_000
          })
          expect(await response.text()).toContain(
            'Your 2025 recycling obligations'
          )
        }).toPass({ timeout: 45_000 })
      })

      test('2025 record page is in Welsh when Welsh is chosen', async ({
        page,
        complianceRecordPage
      }) => {
        await page.goto(cdpObligationsUrl(account, 2025), { timeout: 60_000 })
        await complianceRecordPage.chooseWelsh()

        await complianceRecordPage.expectLoadedInWelsh(
          2025,
          account,
          PREVIOUS_YEAR_CONTACT_EMAIL
        )
      })
    })

    test('a year beyond next year is ignored and the current year stays in use', async ({
      page,
      obligationsPage
    }) => {
      const currentYear = await useCurrentYear(page, obligationsPage, account)

      await page.goto(cdpObligationsUrl(account, currentYear + 2), {
        timeout: 60_000
      })

      await obligationsPage.expectLoadedForYear(currentYear)
      expect(new URL(page.url()).searchParams.has('year')).toBe(false)
    })

    test('next year is offered only in December and January', async ({
      page,
      request,
      obligationsPage
    }) => {
      const currentYear = await useCurrentYear(page, obligationsPage, account)
      const nextYear = currentYear + 1

      await page.goto(cdpObligationsUrl(account, nextYear), { timeout: 60_000 })

      // eslint-disable-next-line playwright/no-conditional-in-test -- the rule differs inside and outside the December and January window
      if (!isFutureYearWindow()) {
        await obligationsPage.expectLoadedForYear(currentYear)
        return
      }

      await obligationsPage.expectLoadedForYear(nextYear)

      const obligations = await readObligations(
        request,
        getOrgId(account),
        nextYear
      )
      const noPomData = obligations.every((o) => o.status === 'NoDataYet')

      skipUnlessEnabled(
        noPomData,
        `The organisation already has data for ${nextYear}, so the not-calculated content is not shown`
      )

      await obligationsPage.expectNotCalculatedContent(nextYear)
    })

    test('a year with data shows the usual advice, not the not-calculated content', async ({
      page,
      request,
      obligationsPage
    }) => {
      const currentYear = getComplianceYear()
      const obligations = await readObligations(
        request,
        getOrgId(account),
        currentYear
      )

      skipUnlessEnabled(
        obligations.some((o) => o.status !== 'NoDataYet'),
        `The organisation has no data for ${currentYear}`
      )

      await page.goto(cdpObligationsUrl(account, currentYear), {
        timeout: 60_000
      })

      await obligationsPage.expectLoadedForYear(currentYear)
      await obligationsPage.expectNoNotCalculatedContent()
    })
  })
}
