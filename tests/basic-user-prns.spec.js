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
  usesPackagingEntryPoint
} from '../utils/journey-entry-point.js'
import { getComplianceYear } from '../utils/journey-clock.js'
import { signInThroughB2C } from '../utils/login.js'
import { ensureProxySessionForWebKit } from '../utils/proxy-session.js'
import {
  getOrgId,
  listAcceptedPrns,
  listAwaitingPrns,
  listRejectedPrns
} from '../utils/waste-obligations-api.js'
import {
  resetAwaitingPrns,
  seedAwaitingPrns,
  seedsOwnPrns
} from '../utils/awaiting-prns.js'
import { expectPdf } from '../utils/pdf-download.js'
import { findStandardSelectablePrn } from '../utils/prn-selection.js'
import { labelsExcludedFromPdf } from '../pages/prn-page.js'
import {
  ACCEPT_JOURNEY_PRN_NUMBERS,
  REJECT_JOURNEY_PRN_NUMBERS
} from '../data/prns.data.js'

// Basic users can view, accept and reject their PRNs and PERNs, as approved
// and delegated users can. They need their own accounts, so the journey runs
// only where those are configured.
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

test.use({ storageState: { cookies: [], origins: [] } })

for (const { account, label, emailVar, passwordVar } of BASIC_ACCOUNTS) {
  test.describe(`Basic user accepts and rejects PRNs and PERNs - ${label}`, () => {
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
      // Local stack only: seed the awaiting notes before the journey and remove them after.
      seedAwaitingPrns(account)
    })

    test.afterEach(async ({ request }) => {
      await resetAwaitingPrns(account, request)
    })

    async function signInAsBasicUser(page, landingPage) {
      await test.step('sign in as the basic user at Packaging account home', async () => {
        await page.goto('/report-data', { timeout: 60_000 })
        await signInThroughB2C(
          page,
          process.env[emailVar],
          process.env[passwordVar]
        )
        await landingPage.expectLoaded()
      })
    }

    test('the list and an awaiting note offer accept and reject, without changing anything', async ({
      page,
      request,
      landingPage,
      obligationsPage,
      prnsListPage,
      prnPage,
      prnConfirmAcceptPage,
      prnConfirmRejectPage
    }) => {
      test.setTimeout(180_000)
      const year = getComplianceYear()
      const awaiting = await listAwaitingPrns(request, getOrgId(account))
      expectSeededOnLocal(awaiting[0], 'a note awaiting acceptance')
      test.skip(awaiting.length === 0, 'No notes awaiting acceptance here')

      await signInAsBasicUser(page, landingPage)

      await test.step(`open Manage your ${year} recycling obligations`, async () => {
        const url = getObligationsUrl(account, year).href
        await ensureProxySessionForWebKit(page, url)
        await page.goto(url, { timeout: 60_000 })
        await obligationsPage.expectLoadedForYear(year)
      })

      const prn =
        await test.step('the list shows the notes with checkboxes and Accept selected', async () => {
          await obligationsPage.openCdpPrnsList()
          await prnsListPage.expectLoaded()
          await prnsListPage.dismissCookieBannerIfShown()
          await prnsListPage.expectNotesToSelect()

          // A standard current-year note: Accept goes straight to the
          // confirmation question. December waste asks for a year first.
          const listed = new Set(
            (await prnsListPage.readPrnRows()).map((row) => row.number)
          )
          const note = findStandardSelectablePrn(
            awaiting.filter((candidate) => listed.has(candidate.number))
          )
          expect(
            note,
            'the list shows a standard note awaiting acceptance'
          ).toBeDefined()
          return note
        })

      await test.step(`${prn.number} offers Accept and Reject`, async () => {
        await prnsListPage.openPrn(prn)
        await prnPage.expectLoadedForAwaitingPrn(prn)
      })

      await test.step('its PDF downloads', async () => {
        await expectPdf(await prnPage.download(prnPage.pdfButton()), prn, {
          excludes: labelsExcludedFromPdf(prn)
        })
      })

      await test.step('Accept opens the confirmation question; No, go back returns', async () => {
        await prnPage.acceptButton(prn).click()
        await prnConfirmAcceptPage.expectLoaded(prn)
        await prnConfirmAcceptPage.goBackButton.click()
        await prnPage.expectLoadedForAwaitingPrn(prn)
      })

      await test.step('Reject opens the reject question; No, go back returns', async () => {
        await prnPage.rejectButton(prn).click()
        await prnConfirmRejectPage.expectLoaded(prn)
        await prnConfirmRejectPage.goBack()
        await prnPage.expectLoadedForAwaitingPrn(prn)
      })

      await test.step(`${prn.number} is still awaiting acceptance`, async () => {
        const stillAwaiting = await listAwaitingPrns(request, getOrgId(account))
        expect(stillAwaiting.map((candidate) => candidate.id)).toContain(prn.id)
      })
    })

    test('accepts one seeded note and rejects another', async ({
      page,
      request,
      landingPage,
      prnPage,
      prnConfirmRejectPage
    }) => {
      test.setTimeout(180_000)
      test.skip(
        !seedsOwnPrns(),
        'Accepting and rejecting change PRN data, so they run only where the run seeds and removes its own notes.'
      )

      const orgId = getOrgId(account)
      const awaiting = await listAwaitingPrns(request, orgId)
      const [acceptNumber] = ACCEPT_JOURNEY_PRN_NUMBERS[account]
      const rejectNumber = REJECT_JOURNEY_PRN_NUMBERS[account]
      const toAccept = awaiting.find(
        (candidate) => candidate.number === acceptNumber
      )
      const toReject = awaiting.find(
        (candidate) => candidate.number === rejectNumber
      )
      expectSeededOnLocal(toAccept, `the seeded note ${acceptNumber}`)
      expectSeededOnLocal(toReject, `the seeded note ${rejectNumber}`)

      await signInAsBasicUser(page, landingPage)

      await test.step(`accept ${acceptNumber} through Accept and Yes, accept`, async () => {
        await prnPage.goto(account, toAccept)
        await prnPage.accept(toAccept)
        await prnPage.expectAcceptedConfirmation(
          toAccept,
          toAccept.obligationYear
        )
      })

      await test.step(`reject ${rejectNumber} through Reject and Yes, reject`, async () => {
        await prnPage.goto(account, toReject)
        await prnPage.rejectButton(toReject).click()
        await prnConfirmRejectPage.expectLoaded(toReject)
        await prnConfirmRejectPage.reject(toReject)
        await prnConfirmRejectPage.expectRejectionConfirmation(toReject)
      })

      await test.step('the API has the first accepted and the second rejected', async () => {
        const accepted = await listAcceptedPrns(request, orgId)
        expect(accepted.map((candidate) => candidate.id)).toContain(toAccept.id)
        const rejected = await listRejectedPrns(request, orgId)
        expect(rejected.map((candidate) => candidate.id)).toContain(toReject.id)
      })
    })
  })
}
