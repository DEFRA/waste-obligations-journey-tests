import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { test, expect } from '../fixtures/pages.fixture.js'
import {
  skipUnlessFeatureFlagEnabled,
  skipUnlessEnabled,
  skipUnlessCsocEnabled,
  FEATURE_MANAGE_OBLIGATIONS
} from '../utils/environment-features.js'
import {
  getObligationsChooseYearUrl,
  usesPackagingEntryPoint
} from '../utils/journey-entry-point.js'
import { getComplianceYear } from '../utils/journey-clock.js'
import {
  createSubmittedDeclaration,
  deleteAllDeclarations,
  deleteDeclaration,
  getOrgId,
  isLocalBackend,
  listDeclarations,
  setDeclarationStatus
} from '../utils/waste-obligations-api.js'
import {
  CANCELLATION_REASONS,
  DECLARATION_STATUS,
  PREVIOUS_YEAR_CONTACT_EMAIL
} from '../data/csoc.data.js'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const AUTH_DIR = path.join(__dirname, '..', 'playwright', '.auth')

// The first year that can have a previous year page; 2025 and earlier have the
// compliance record instead.
const FIRST_PREVIOUS_YEAR = 2026

const ACCOUNTS = [
  { account: 'dp', label: 'Producer (DP)', authFile: 'dp.json' },
  { account: 'cso', label: 'Compliance scheme (CSO)', authFile: 'cso.json' }
]

const isSubmitted = (declaration) =>
  [DECLARATION_STATUS.Submitted, DECLARATION_STATUS.Accepted].includes(
    declaration.status
  )

// The language is kept in the session, which the scenarios of an account share,
// and each one ends in Welsh.
const englishChooseYearUrl = (account) => {
  const url = getObligationsChooseYearUrl(account)
  url.searchParams.set('lang', 'en')
  return url.href
}

for (const { account, label, authFile } of ACCOUNTS) {
  test.describe(`Previous year with a submitted CSoC - ${label}`, () => {
    test.use({ storageState: path.join(AUTH_DIR, authFile) })

    test.beforeEach(() => {
      skipUnlessFeatureFlagEnabled(FEATURE_MANAGE_OBLIGATIONS)
      skipUnlessCsocEnabled()
      skipUnlessEnabled(
        !usesPackagingEntryPoint(),
        'The previous year page is reached from the CDP Choose a year page'
      )
    })

    test('choosing the year shows the record page and its links work', async ({
      request,
      chooseYearPage,
      previousYearPage,
      csocViewPage
    }) => {
      // The year before the one the application clock is in. Before the 31
      // January deadline of the first such year there is none to choose.
      const previousYear = getComplianceYear() - 1

      skipUnlessEnabled(
        previousYear >= FIRST_PREVIOUS_YEAR,
        `A previous year can be chosen only once its 31 January deadline has passed: run with the frontend clock and JOURNEY_NOW set to a date after 31 January ${FIRST_PREVIOUS_YEAR + 1}`
      )

      const orgId = getOrgId(account)
      const declarations = await listDeclarations(request, orgId, previousYear)
      let createdDeclarationId

      expect(
        declarations.some(isSubmitted) ||
          getComplianceYear(new Date()) === previousYear,
        `The organisation has no submitted ${previousYear} CSoC, and the API runs on the real date so cannot take one`
      ).toBe(true)

      try {
        // eslint-disable-next-line playwright/no-conditional-in-test -- create the submitted CSoC only when the organisation has none
        if (!declarations.some(isSubmitted)) {
          const created = await createSubmittedDeclaration(
            request,
            orgId,
            previousYear,
            account
          )
          createdDeclarationId = created.id
        }

        await previousYearPage.page.goto(englishChooseYearUrl(account))
        await chooseYearPage.expectLoaded()
        await chooseYearPage.selectYear(previousYear)
        await chooseYearPage.clickContinue()

        await previousYearPage.expectLoadedFor(previousYear)
        await previousYearPage.expectNoObligationsTable()
        await expect(previousYearPage.prnsLink).toBeVisible()
        await expect(previousYearPage.downloadLink(previousYear)).toBeVisible()

        // The download is a CSV named for the year with the year's notes, or
        // the page that says there are none.
        const response = await previousYearPage.page.request.get(
          await previousYearPage.downloadLink(previousYear).getAttribute('href')
        )
        expect(
          await previousYearPage.findDownloadProblems(response, previousYear)
        ).toEqual([])

        // The search lists every year's notes, so its link has no year. Its
        // page is in the Packaging service, which the CI stack does not run.
        await expect(previousYearPage.prnsLink).toHaveAttribute(
          'href',
          /^(?!.*[?&]year=).+/
        )

        await previousYearPage.csocLink(previousYear, account).click()
        await csocViewPage.expectLoaded(previousYear)

        await previousYearPage.page.goBack()
        await previousYearPage.backLink.click()
        await chooseYearPage.expectLoaded()
        await expect(
          previousYearPage.page.getByRole('radio', { checked: true })
        ).toHaveCount(0)

        await chooseYearPage.selectYear(previousYear)
        await chooseYearPage.clickContinue()
        await previousYearPage.chooseWelsh()
        await previousYearPage.expectWelshContent(previousYear, account)
      } finally {
        // eslint-disable-next-line playwright/no-conditional-in-test -- remove only a declaration this test created
        if (createdDeclarationId) {
          await deleteDeclaration(request, createdDeclarationId)
        }
      }
    })
  })
}

for (const { account, label, authFile } of ACCOUNTS) {
  test.describe(`Previous year with no submitted CSoC - ${label}`, () => {
    test.use({ storageState: path.join(AUTH_DIR, authFile) })

    test.beforeEach(() => {
      skipUnlessFeatureFlagEnabled(FEATURE_MANAGE_OBLIGATIONS)
      skipUnlessCsocEnabled()
      skipUnlessEnabled(
        !usesPackagingEntryPoint(),
        'The previous year page is reached from the CDP Choose a year page'
      )
      // Setting up the scenario deletes the organisation's declarations.
      skipUnlessEnabled(
        process.env.ENVIRONMENT === 'local' && isLocalBackend(),
        'Declarations are removed only from a local stack'
      )
    })

    for (const { state, cancelled } of [
      { state: 'was never submitted', cancelled: false },
      { state: 'the regulator cancelled', cancelled: true }
    ]) {
      test(`choosing a year whose CSoC ${state} says why it is not shown and who to contact`, async ({
        request,
        chooseYearPage,
        previousYearPage
      }) => {
        const previousYear = getComplianceYear() - 1
        const email = PREVIOUS_YEAR_CONTACT_EMAIL

        skipUnlessEnabled(
          previousYear >= FIRST_PREVIOUS_YEAR,
          `A previous year can be chosen only once its 31 January deadline has passed: run with the frontend clock and JOURNEY_NOW set to a date after 31 January ${FIRST_PREVIOUS_YEAR + 1}`
        )

        // Checked before anything is deleted: the cancelled scenario has to
        // create a CSoC, and the API runs on the real date.
        expect(
          !cancelled || getComplianceYear(new Date()) === previousYear,
          `The API runs on the real date so cannot take a ${previousYear} CSoC to cancel`
        ).toBe(true)

        const orgId = getOrgId(account)
        await deleteAllDeclarations(request, orgId, previousYear)

        try {
          // eslint-disable-next-line playwright/no-conditional-in-test -- only the cancelled scenario needs a CSoC
          if (cancelled) {
            const { id } = await createSubmittedDeclaration(
              request,
              orgId,
              previousYear,
              account
            )
            await setDeclarationStatus(
              request,
              orgId,
              id,
              DECLARATION_STATUS.Cancelled,
              CANCELLATION_REASONS.RecyclingObligationsChanged,
              account
            )
          }

          await previousYearPage.page.goto(englishChooseYearUrl(account))
          await chooseYearPage.expectLoaded()
          await chooseYearPage.selectYear(previousYear)
          await chooseYearPage.clickContinue()

          await previousYearPage.expectLoadedFor(previousYear)
          await previousYearPage.expectNoSubmittedCsocMessage(
            previousYear,
            account,
            email
          )
          await previousYearPage.expectNothingToManage(previousYear, email)
          await previousYearPage.expectNoObligationsTable()

          await previousYearPage.chooseWelsh()
          await previousYearPage.expectWelshNoSubmittedCsocContent(
            previousYear,
            account,
            email
          )
        } finally {
          await deleteAllDeclarations(request, orgId, previousYear)
        }
      })
    }
  })
}
