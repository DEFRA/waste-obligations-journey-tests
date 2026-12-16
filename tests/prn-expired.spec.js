import { test, expect } from '../fixtures/pages.fixture.js'
import { removeExpiredPrns, seedExpiredPrns } from '../utils/awaiting-prns.js'
import {
  expectSeededOnLocal,
  skipUnlessPrnsConfigured
} from '../utils/environment-features.js'
import { getPrnUrl } from '../utils/journey-entry-point.js'
import { getOrgId, listAwaitingPrns } from '../utils/waste-obligations-api.js'
import {
  isExpiredNote,
  noteType,
  PRN_ACCOUNTS
} from '../utils/prn-selection.js'
import { expectPdf } from '../utils/pdf-download.js'
import { labelsExcludedFromPdf } from '../pages/prn-page.js'

// A note awaiting acceptance whose years have all locked: its page offers no
// Accept or Reject and shows no message, its PDF still downloads, and the accept
// and reject steps go back to the note. Nothing is accepted or rejected. Each account opens a different type, so both wordings are covered.
for (const { account, label, storageState, prnType } of PRN_ACCOUNTS) {
  test.describe(`Expired ${prnType} (${label})`, () => {
    test.use({ storageState })

    // Seeded on LOCAL and removed after; elsewhere an expired note is read from the environment.
    test.beforeAll(() => seedExpiredPrns(account))

    test.afterAll(() => removeExpiredPrns(account))

    test('cannot be accepted or rejected, and still downloads', async ({
      page,
      request,
      prnPage
    }) => {
      skipUnlessPrnsConfigured()

      const prn = await test.step(`read an expired ${prnType}`, async () => {
        const prns = await listAwaitingPrns(request, getOrgId(account))
        return prns.find(
          (candidate) =>
            noteType(candidate) === prnType && isExpiredNote(candidate)
        )
      })

      expectSeededOnLocal(prn, `an expired ${prnType}`)
      test.skip(
        !prn,
        `No expired ${prnType} on this deployed environment; the expired view was not checked.`
      )

      await test.step(`open expired ${prnType} ${prn.number}`, async () => {
        await prnPage.goto(account, prn)
        await prnPage.expectExpiredPrn(prn)
      })

      await test.step('its PDF downloads', async () => {
        await expectPdf(await prnPage.download(prnPage.pdfButton()), prn, {
          excludes: labelsExcludedFromPdf(prn)
        })
      })

      for (const step of ['confirm-accept', 'confirm-reject']) {
        await test.step(`${step}, opened by its address, goes back to the note`, async () => {
          const noteUrl = getPrnUrl(account, prn.id, prn.obligationYear)
          const stepUrl = new URL(noteUrl)
          stepUrl.pathname = `${stepUrl.pathname}/${step}`

          await page.goto(stepUrl.href, { timeout: 60_000 })
          await expect(page).toHaveURL(
            (current) => current.pathname === noteUrl.pathname
          )
          await prnPage.expectExpiredPrn(prn)
        })
      }
    })
  })
}
