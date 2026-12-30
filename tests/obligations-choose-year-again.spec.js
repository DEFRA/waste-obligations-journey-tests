import { test } from '../fixtures/pages.fixture.js'
import { requireEnv } from '../utils/env.js'
import { signInThroughB2C } from '../utils/login.js'
import {
  getJourneyStartPath,
  usesPackagingEntryPoint
} from '../utils/journey-entry-point.js'
import { reportSkippedSteps } from '../utils/skipped-steps.js'
import { getJourneyYear } from '../utils/journey-year.js'

const YEAR = getJourneyYear()

const accounts = [
  {
    account: 'dp',
    label: 'DP',
    signIn: (page) =>
      signInThroughB2C(
        page,
        requireEnv('EPR_USER_EMAIL'),
        requireEnv('EPR_USER_PASSWORD')
      )
  },
  {
    account: 'cso',
    label: 'CSO',
    signIn: (page) =>
      signInThroughB2C(
        page,
        requireEnv('EPR_CSO_USER_EMAIL'),
        requireEnv('EPR_CSO_USER_PASSWORD')
      )
  }
]

test.use({ storageState: { cookies: [], origins: [] } })

for (const { account, label, signIn } of accounts) {
  test.describe(`Choose a year - coming back to it (${label})`, () => {
    test(`keeps the year after Back, and selects none from account home (${label})`, async ({
      page,
      landingPage,
      chooseYearPage,
      obligationsPage
    }) => {
      test.setTimeout(120_000)
      const packaging = usesPackagingEntryPoint()

      await test.step('sign in and open Choose a year', async () => {
        // eslint-disable-next-line playwright/no-conditional-in-test -- entry point: Packaging sign-in or direct CDP route differently
        if (packaging) {
          await page.goto(getJourneyStartPath(account, YEAR), {
            timeout: 60_000
          })
        } else {
          await chooseYearPage.goto(account)
        }
        await signIn(page)
        // eslint-disable-next-line playwright/no-conditional-in-test -- entry point: Packaging sign-in or direct CDP route differently
        if (packaging) {
          await landingPage.expectLoaded()
          await landingPage.goToChooseYear()
          await landingPage.expectChooseYearOpened()
        }
        await chooseYearPage.expectLoaded()
      })

      await test.step(`choose ${YEAR}, go back and find it still selected`, async () => {
        await chooseYearPage.selectYear(YEAR)
        await chooseYearPage.clickContinue()
        await obligationsPage.expectLoadedForYear(YEAR)
        await obligationsPage.clickBackLink()
        await chooseYearPage.expectLoaded()
        await chooseYearPage.expectYearSelected(YEAR)
      })

      // eslint-disable-next-line playwright/no-conditional-in-test -- entry point: account home is only in Packaging
      if (packaging) {
        await test.step('open Choose a year again from account home with no year selected', async () => {
          await landingPage.goto(account)
          await landingPage.expectLoaded()
          await landingPage.goToChooseYear()
          await landingPage.expectChooseYearOpened()
          await chooseYearPage.expectLoaded()
          await chooseYearPage.expectNoYearSelected()
        })
      } else {
        await reportSkippedSteps(
          'open Choose a year again from account home',
          'account home is unavailable at the waste-obligations entry point'
        )
      }
    })
  })
}
