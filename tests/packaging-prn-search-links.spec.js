import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { test, expect } from '../fixtures/pages.fixture.js'
import {
  skipUnlessFeatureFlagEnabled,
  skipUnlessEnabled,
  FEATURE_MANAGE_OBLIGATIONS,
  FEATURE_SHOW_MULTI_YEAR_OBLIGATIONS
} from '../utils/environment-features.js'
import {
  getComplianceRecordUrl,
  getObligationsUrl,
  usesPackagingEntryPoint
} from '../utils/journey-entry-point.js'
import { getComplianceYear } from '../utils/journey-clock.js'
import { logJourney } from '../utils/journey-log.js'
import { reportSkippedSteps } from '../utils/skipped-steps.js'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const AUTH_DIR = path.join(__dirname, '..', 'playwright', '.auth')

// Until the PRN and PERN search is rebuilt on CDP, these links open the Azure
// Packaging search, with the year, Welsh when chosen, and the page to come
// back to.
const PACKAGING_SEARCH_PATH = '/report-data/view-awaiting-acceptance'

const ACCOUNTS = [
  { account: 'dp', label: 'Producer (DP)', authFile: 'dp.json' },
  { account: 'cso', label: 'Compliance scheme (CSO)', authFile: 'cso.json' }
]

const LANGUAGES = [
  {
    lang: 'en',
    searchHeading: /^search prns and perns$/i,
    manageLink: 'View all PRNs and PERNs',
    recordLink: 'View PRNs and PERNs issued in 2025'
  },
  {
    lang: 'cy',
    searchHeading: /^chwilio prns a perns$/i,
    manageLink: 'Gweld yr holl PERNs a PRNs',
    recordLink: 'Gweld PRNs a PERNs a roddwyd yn 2025'
  }
]

function withLang(url, lang) {
  const result = new URL(url)
  if (lang === 'cy') {
    result.searchParams.set('lang', 'cy')
  }
  return result.toString()
}

async function readSearchLink(page, name) {
  const link = page.getByRole('link', { name, exact: true })
  await expect(link).toBeVisible()
  return new URL(await link.getAttribute('href'), page.url())
}

let packagingSearchVisited = null

async function followAndComeBack(page, { searchUrl, cameFrom, searchHeading }) {
  packagingSearchVisited = searchUrl.href
  await page.goto(searchUrl.href, { timeout: 60_000 })
  await expect(page.getByRole('heading', { name: searchHeading })).toBeVisible()

  const back = page.locator('a.govuk-back-link')
  await expect(back).toHaveAttribute('href', cameFrom)
  await Promise.all([
    page.waitForURL((url) => url.href === cameFrom, { timeout: 60_000 }),
    back.click()
  ])
}

// A note the search opens on CDP is marked as from the search, and its Back link
// opens the search for the note's year, in the user's language, with no way
// back from the search to the note.
async function openANoteAndComeBack(page, { searchUrl, searchHeading, lang }) {
  await page.goto(searchUrl.href, { timeout: 60_000 })
  await expect(page.getByRole('heading', { name: searchHeading })).toBeVisible()

  const noteLink = page.locator('a[href*="from=search"]').first()
  /* eslint-disable playwright/no-conditional-in-test -- data and flag dependent: only a search listing a note on CDP can open one */
  if ((await noteLink.count()) === 0) {
    await reportSkippedSteps(
      'open a note from the search and go Back to the search',
      'The search lists no note that opens on CDP (ShowPrnsOnCdp off, or no awaiting, accepted or rejected notes).'
    )
    return
  }
  /* eslint-enable playwright/no-conditional-in-test */

  await test.step('a note opened from the search goes Back to the search', async () => {
    const noteUrl = new URL(await noteLink.getAttribute('href'), page.url())
    logJourney(test.info(), `Note link: ${noteUrl.href}`)

    await Promise.all([
      page.waitForURL((url) => url.pathname === noteUrl.pathname, {
        timeout: 60_000
      }),
      noteLink.click()
    ])

    const back = page.locator('a.govuk-back-link')
    const backUrl = new URL(await back.getAttribute('href'), page.url())
    logJourney(test.info(), `Back link: ${backUrl.href}`)
    expect(`${backUrl.origin}${backUrl.pathname}`).toBe(
      `${searchUrl.origin}${searchUrl.pathname}`
    )
    const noteYear = noteUrl.searchParams.get('year')
    expect(noteYear).toMatch(/^\d{4}$/)
    expect(backUrl.searchParams.get('year')).toBe(noteYear)
    expect(backUrl.searchParams.get('lang')).toBe(lang === 'cy' ? 'cy' : null)
    expect(backUrl.searchParams.has('returnUrl')).toBe(false)

    await Promise.all([
      page.waitForURL((url) => url.pathname === searchUrl.pathname, {
        timeout: 60_000
      }),
      back.click()
    ])
    await expect(
      page.getByRole('heading', { name: searchHeading })
    ).toBeVisible()
    await expect(
      page.locator(`a.govuk-back-link[href*="${noteUrl.pathname}"]`)
    ).toHaveCount(0)
  })
}

for (const { account, label, authFile } of ACCOUNTS) {
  test.describe(`Links to the Packaging PRN and PERN search - ${label}`, () => {
    test.use({ storageState: path.join(AUTH_DIR, authFile) })

    test.beforeEach(() => {
      skipUnlessFeatureFlagEnabled(FEATURE_MANAGE_OBLIGATIONS)
      skipUnlessEnabled(
        !usesPackagingEntryPoint(),
        'The links are on the CDP obligations pages, opened directly'
      )
    })

    // Both services keep the chosen language in the session, and every test
    // reuses the saved sign-in session, so English is switched back afterwards.
    test.afterEach(async ({ page }) => {
      const english = new URL(getObligationsUrl(account, getComplianceYear()))
      english.searchParams.set('lang', 'en')
      await page.goto(english.toString(), { timeout: 60_000 })
      if (packagingSearchVisited) {
        const packaging = new URL(packagingSearchVisited)
        await page.goto(`${packaging.origin}${packaging.pathname}?lang=en`, {
          timeout: 60_000
        })
        packagingSearchVisited = null
      }
    })

    for (const { lang, searchHeading, manageLink, recordLink } of LANGUAGES) {
      test(`'${manageLink}' on Manage your recycling obligations opens the search for the year, and Back returns (${lang})`, async ({
        page
      }) => {
        const year = getComplianceYear()
        await page.goto(withLang(getObligationsUrl(account, year), lang), {
          timeout: 60_000
        })
        const cameFrom = page.url()

        const searchUrl =
          await test.step('the link carries the year, the language and the way back', async () => {
            const url = await readSearchLink(page, manageLink)
            logJourney(test.info(), `Search link: ${url.href}`)

            // Packaging's own path on a stack with the Packaging app
            expect(url.pathname).toMatch(/\/view-awaiting-acceptance$/)
            expect(url.searchParams.get('year')).toBe(String(year))
            expect(url.searchParams.get('lang')).toBe(
              lang === 'cy' ? 'cy' : null
            )
            expect(url.searchParams.get('returnUrl')).toBe(cameFrom)
            return url
          })

        await openOrReportSkipped(page, {
          searchUrl,
          cameFrom,
          searchHeading,
          lang
        })
      })

      test(`'${recordLink}' on the 2025 compliance record opens the search, and Back returns (${lang})`, async ({
        page
      }) => {
        await page.goto(withLang(getComplianceRecordUrl(account), lang), {
          timeout: 60_000
        })
        const cameFrom = page.url()

        const searchUrl =
          await test.step('the link carries the language and the way back, and no year', async () => {
            const url = await readSearchLink(page, recordLink)
            logJourney(test.info(), `Search link: ${url.href}`)

            // Packaging's own path on a stack with the Packaging app
            expect(url.pathname).toMatch(/\/view-awaiting-acceptance$/)
            // Packaging sends ?year=2025 to its compliance certificate page
            expect(url.searchParams.has('year')).toBe(false)
            expect(url.searchParams.get('lang')).toBe(
              lang === 'cy' ? 'cy' : null
            )
            expect(url.searchParams.get('returnUrl')).toBe(cameFrom)
            return url
          })

        await openOrReportSkipped(page, {
          searchUrl,
          cameFrom,
          searchHeading,
          lang
        })
      })
    }
  })
}

// Where the journey starts at Packaging (tst and dev), the user reaches the
// pages from Packaging account home, so both applications are checked together.
for (const { account, label, authFile } of ACCOUNTS) {
  test.describe(`Links to the Packaging PRN and PERN search from Packaging account home - ${label}`, () => {
    test.use({ storageState: path.join(AUTH_DIR, authFile) })

    test.beforeEach(() => {
      skipUnlessFeatureFlagEnabled(FEATURE_MANAGE_OBLIGATIONS)
      skipUnlessFeatureFlagEnabled(FEATURE_SHOW_MULTI_YEAR_OBLIGATIONS)
      skipUnlessEnabled(
        usesPackagingEntryPoint(),
        'The journey starts at Packaging account home'
      )
    })

    const { searchHeading, manageLink, recordLink } = LANGUAGES[0]

    test(`'${manageLink}' opens the search from Manage your recycling obligations, and Back returns`, async ({
      page,
      landingPage,
      chooseYearPage,
      obligationsPage
    }) => {
      const year = getComplianceYear()

      await test.step(`open Manage your ${year} recycling obligations from Packaging account home`, async () => {
        await landingPage.goto(account)
        await landingPage.expectLoaded()
        await landingPage.openObligations(chooseYearPage, obligationsPage, year)
      })

      const cameFrom = page.url()
      const searchUrl = await readSearchLink(page, manageLink)
      logJourney(test.info(), `Search link: ${searchUrl.href}`)
      expect(searchUrl.pathname).toBe(PACKAGING_SEARCH_PATH)

      await test.step('the search opens, and Back returns to the page', async () => {
        await followAndComeBack(page, { searchUrl, cameFrom, searchHeading })
        await obligationsPage.expectLoadedForYear(year)
      })

      await openANoteAndComeBack(page, { searchUrl, searchHeading, lang: 'en' })
    })

    test(`'${recordLink}' opens the search from the 2025 compliance record, and Back returns`, async ({
      page,
      landingPage,
      chooseYearPage,
      complianceRecordPage
    }) => {
      await test.step('open the 2025 compliance record from Packaging account home', async () => {
        await landingPage.goto(account)
        await landingPage.expectLoaded()
        await landingPage.goToChooseYear()
        await landingPage.expectChooseYearOpened()
        await chooseYearPage.expectLoaded()
        await chooseYearPage.selectYear(2025)
        await chooseYearPage.clickContinue()
        await complianceRecordPage.expectLoadedFor(2025, account)
      })

      const cameFrom = page.url()
      const searchUrl = await readSearchLink(page, recordLink)
      logJourney(test.info(), `Search link: ${searchUrl.href}`)
      expect(searchUrl.pathname).toBe(PACKAGING_SEARCH_PATH)

      await test.step('the search opens, and Back returns to the record', async () => {
        await followAndComeBack(page, { searchUrl, cameFrom, searchHeading })
        await complianceRecordPage.expectLoadedFor(2025, account)
      })

      await openANoteAndComeBack(page, { searchUrl, searchHeading, lang: 'en' })
    })
  })
}

// The CI stack has no Packaging app, so the frontend's Packaging URL points
// elsewhere there: the link is checked, and following it is reported skipped.
async function openOrReportSkipped(
  page,
  { searchUrl, cameFrom, searchHeading, lang }
) {
  /* eslint-disable playwright/no-conditional-in-test -- entry-point routing: only a stack with the Packaging app can open its search page */
  if (searchUrl.pathname === PACKAGING_SEARCH_PATH) {
    await test.step('the search opens in the same language, and Back returns to the page', async () => {
      await followAndComeBack(page, { searchUrl, cameFrom, searchHeading })
    })

    await openANoteAndComeBack(page, { searchUrl, searchHeading, lang })
  } else {
    await reportSkippedSteps(
      'follow the link to the Packaging search and come back, and open a note from it',
      `This stack has no Azure Packaging app: the link points at ${searchUrl.origin}${searchUrl.pathname}.`
    )
  }
  /* eslint-enable playwright/no-conditional-in-test */
}
