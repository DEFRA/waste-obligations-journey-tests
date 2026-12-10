import { expect } from '@playwright/test'
import { BasePage } from './base-page.js'
import { getPrnUrl } from '../utils/journey-entry-point.js'
import { ensureProxySessionForWebKit } from '../utils/proxy-session.js'
import { noteType } from '../utils/prn-selection.js'
import { countsTowardsText, noteMaterialText } from '../utils/prn-material.js'
import { confirmRejectOptionName } from './prn-confirm-reject-page.js'
import {
  DOWNLOAD_PDF_BUTTON_NAME,
  REJECTED_STATUS_LABEL,
  rejectedStatusMeaning
} from '../utils/prn-confirmation.js'

export { DOWNLOAD_PDF_BUTTON_NAME }
export const CONFIRM_ACCEPT_BUTTON_NAME = 'Yes, accept'
export const DOWNLOAD_PDF_BUTTON_PREFIX = 'Download this'

export function acceptThisNoteName(prn) {
  return `Accept this ${noteType(prn)}`
}

export function rejectThisNoteName(prn) {
  return `Reject this ${noteType(prn)}`
}

// A PERN is issued by an exporter, so it is named and described as an export
// recycling note, and it has no reprocessing site.
export function noteHeading(prn) {
  return noteType(prn) === 'PERN'
    ? 'Packaging waste export recycling note'
    : 'Packaging waste recycling note'
}

export const REPROCESSING_SITE_LABEL = 'Reprocessing site'

// What a note awaiting acceptance says once the deadline of every year it
// could go into has passed.
export function expiredNoteText(prn) {
  const type = noteType(prn)
  return {
    heading: `This ${type} has expired`,
    text: `You cannot accept or reject this ${type} as the deadline to use it has passed.`
  }
}

// The action buttons, the reject question's yes option and the download
// control. The download prefix covers the awaiting and accepted wordings,
// which share one locator.
export function labelsExcludedFromPdf(prn) {
  return [
    acceptThisNoteName(prn),
    rejectThisNoteName(prn),
    DOWNLOAD_PDF_BUTTON_PREFIX,
    CONFIRM_ACCEPT_BUTTON_NAME,
    confirmRejectOptionName(prn)
  ]
}

export class PrnPage extends BasePage {
  constructor(page) {
    super(page)
    // A PRN or a PERN; expectNoteWording checks which.
    this.heading = page.getByRole('heading', {
      name: /^packaging waste (export )?recycling note$/i
    })
  }

  // Opens one PRN page. Without a proxy session the goto bounces through B2C
  // sign-in, which crashes Playwright's WebKit backend.
  async goto(account, prn) {
    const url = getPrnUrl(account, prn.id, prn.obligationYear)

    await ensureProxySessionForWebKit(this.page, url.href)
    await this.page.goto(url.href, { timeout: 60_000 })
    await expect(this.page).toHaveURL(
      (current) => current.pathname === url.pathname
    )
  }

  // For pages reached from a PRN number link when only the number is known
  // (e.g. from the check-selection page on a deployed run).
  async expectLoadedForNumber(number) {
    await expect(this.heading).toBeVisible()
    // A RegExp is matched against the raw text, which wraps the number onto
    // its own line, so allow any whitespace after the label.
    const escaped = number.replaceAll(/[.*+?^${}()|[\]\\]/g, String.raw`\$&`)
    await expect(this.page.locator('.app-inset-text')).toContainText(
      new RegExp(String.raw`(PRN|PERN) number:\s*${escaped}`)
    )
  }

  // The heading, status meaning, material and reprocessing site, by note type.
  // Only for a note awaiting acceptance.
  async expectNoteWording(prn) {
    await expect(this.page.locator('#material')).toHaveText(
      noteMaterialText(prn.material, prn.issuedAt)
    )
    await expect(this.page.getByRole('heading', { level: 1 })).toHaveText(
      noteHeading(prn)
    )
    await expect(this.row('Status meaning')).toContainText(
      `The producer or compliance scheme has not yet accepted the ${noteType(prn)}.`
    )
    await expect(this.row(REPROCESSING_SITE_LABEL)).toHaveCount(
      noteType(prn) === 'PERN' ? 0 : 1
    )
  }

  expiredInset() {
    return this.page.locator('[data-testid="expired-note-inset"]')
  }

  // An expired note keeps its awaiting status and its download, says it has
  // expired above the note, and offers no Accept or Reject.
  async expectExpiredPrn(prn) {
    const { heading, text } = expiredNoteText(prn)
    await expect(this.heading).toBeVisible()
    await this.expectNoteWording(prn)
    await expect(this.expiredInset()).toContainText(heading)
    await expect(this.expiredInset()).toContainText(text)
    // 'Status' also matches the 'Status meaning' row, which comes after it.
    await expect(this.row('Status').first()).toContainText(
      'Awaiting acceptance'
    )
    await expect(this.acceptButton(prn)).toHaveCount(0)
    await expect(this.rejectButton(prn)).toHaveCount(0)
    await expect(this.pdfButton()).toBeVisible()
  }

  row(label) {
    return this.page
      .locator('.recycling-note-row')
      .filter({ has: this.page.locator('label', { hasText: label }) })
  }

  // An awaiting-acceptance PRN or PERN offers Accept and Reject, both links
  // styled as buttons. Nothing here is clicked.
  async expectLoadedForAwaitingPrn(prn) {
    const type = noteType(prn)
    await expect(this.heading).toBeVisible()
    await this.expectNoteWording(prn)
    // Styled as a heading but rendered as a div, so it has no heading role.
    await expect(this.page.locator('.app-inset-text')).toContainText(
      `${type} number: ${prn.number}`
    )
    await expect(this.acceptButton(prn)).toBeVisible()
    const rejectButton = this.rejectButton(prn)
    await expect(rejectButton).toBeVisible()
    await expect(rejectButton).toBeEnabled()
  }

  // A later visit to an accepted note: no confirmation banner (it is only shown
  // immediately after accepting), the Accepted status and the year the note
  // counts towards, from real data. The rest of the view is covered by
  // waste-obligations-frontend's route tests.
  async expectLoadedForAcceptedPrn(prn) {
    await expect(this.heading).toBeVisible()
    await expect(this.page.locator('.govuk-notification-banner')).toHaveCount(0)
    const status = this.page.locator('#status .govuk-tag')
    await expect(status).toHaveText('Accepted')
    await expect(status).toHaveClass(/govuk-tag--green/)
    await expect(
      this.page.getByText(
        `Accepted towards ${prn.obligationYear} recycling obligations`,
        { exact: true }
      )
    ).toBeVisible()
  }

  // A cancelled note: the Cancelled status, and nothing to accept or reject.
  async expectLoadedForCancelledPrn(prn) {
    await expect(this.heading).toBeVisible()
    await this.expectLoadedForNumber(prn.number)
    await expect(this.page.locator('.govuk-notification-banner')).toHaveCount(0)
    const status = this.page.locator('#status .govuk-tag')
    await expect(status).toHaveText('Cancelled')
    await expect(status).toHaveClass(/govuk-tag--yellow/)
    await expect(this.acceptButton(prn)).toHaveCount(0)
    await expect(
      this.page.getByRole('button', { name: rejectThisNoteName(prn) })
    ).toHaveCount(0)
  }

  // A later visit to a rejected note has no confirmation banner. The banner
  // is only shown immediately after rejecting. The PDF still says
  // "Awaiting cancellation".
  async expectLoadedForRejectedPrn(prn) {
    const type = noteType(prn)
    await expect(this.heading).toBeVisible()
    await expect(this.page.locator('.govuk-notification-banner')).toHaveCount(0)
    await expect(this.page.getByText(rejectedStatusMeaning(type))).toBeVisible()
    // The PDF-only tag says "Awaiting cancellation". The screen tag is the one
    // inside .prn-hide-in-pdf.
    const status = this.page.locator('.prn-hide-in-pdf .govuk-tag')
    await expect(status).toHaveText(REJECTED_STATUS_LABEL)
    await expect(status).toHaveClass(/govuk-tag--red/)
  }

  obligationsProgressButton(year) {
    return this.page.getByRole('button', {
      name: `View your ${year} recycling obligations progress`,
      exact: true
    })
  }

  // Review of a rejected note: status, both follow-on buttons and the
  // download at the base of the page. No confirmation banner.
  async expectRejectedPrnReview(prn) {
    await this.expectLoadedForRejectedPrn(prn)
    const year = prn.obligationYear
    await expect(
      this.page.getByRole('button', {
        name: `Accept or reject more PRNs and PERNs for ${year}`,
        exact: true
      })
    ).toBeVisible()
    await expect(this.obligationsProgressButton(year)).toBeVisible()
    await this.expectPdfControlAtBase()
  }

  acceptButton(prn) {
    return this.page.getByRole('button', {
      name: acceptThisNoteName(prn),
      exact: true
    })
  }

  rejectButton(prn) {
    return this.page.getByRole('button', {
      name: rejectThisNoteName(prn),
      exact: true
    })
  }

  // Accepts the open note and waits until the confirmation view replaces the
  // confirm-accept page.
  async accept(prn) {
    await this.acceptButton(prn).click()
    // toContainText matches case, which getByText with a string does not.
    await expect(
      this.page.getByRole('paragraph').filter({
        hasText: 'recycling obligation for'
      })
    ).toContainText(
      `recycling obligation for ${countsTowardsText(prn.material)}.`
    )
    await this.page
      .getByRole('button', { name: CONFIRM_ACCEPT_BUTTON_NAME, exact: true })
      .click()
    await expect(this.page).toHaveURL(
      (url) => !url.pathname.includes('confirm-accept')
    )
  }

  // The PRN page straight after accepting: the confirmation banner for the
  // year the note was accepted towards.
  async expectAcceptedConfirmation(prn, year) {
    await expect(
      this.page.locator(
        '.govuk-notification-banner--success .govuk-notification-banner__heading'
      )
    ).toHaveText(
      `You accepted this ${noteType(prn)} towards your ${year} recycling obligations`
    )
    await expect(
      this.page.locator('.govuk-notification-banner--success')
    ).toContainText(
      `recycling obligation for ${countsTowardsText(prn.material)}.`
    )
  }

  // The follow-on to the PRNs list for the year the note counts towards.
  async acceptOrRejectMore(year) {
    const button = this.page.getByRole('button', {
      name: `Accept or reject more PRNs and PERNs for ${year}`,
      exact: true
    })
    await expect(button).toBeVisible()
    await Promise.all([
      this.page.waitForURL(/\/prns(\?|$)/, { waitUntil: 'domcontentloaded' }),
      button.click()
    ])
  }

  // The "Download this ... as a PDF" control. It is a button, not a link.
  pdfButton() {
    return this.page.getByRole('button', {
      name: DOWNLOAD_PDF_BUTTON_NAME
    })
  }

  // Awaiting acceptance and Accepted views: the control is the last thing on
  // the page, below the note's details and the other buttons.
  async expectPdfControlAtBase() {
    const button = this.pdfButton()
    await expect(button).toBeVisible()
    await expect(
      this.page.locator('.govuk-notification-banner').filter({ has: button })
    ).toHaveCount(0)

    const contentBelow = await button.evaluate((control) => {
      const main = document.querySelector('main')
      const bottom = control.getBoundingClientRect().bottom
      const isControlsAncestor = (node) =>
        node.contains(control) || control.contains(node)

      return [
        ...main.querySelectorAll(
          'p, h1, h2, h3, li, td, dd, dt, label, a, button'
        )
      ]
        .filter(
          (node) =>
            !isControlsAncestor(node) &&
            node.innerText.trim() &&
            node.getBoundingClientRect().top >= bottom - 1
        )
        .map((node) => node.innerText.trim().slice(0, 40))
    })

    expect(
      contentBelow,
      'Nothing in the page should come after the PDF control'
    ).toEqual([])
  }

  // Confirmation and Rejection views: the control is inside the green banner.
  async expectPdfControlInGreenBanner() {
    const banner = this.page
      .locator('.govuk-notification-banner--success')
      .filter({ has: this.pdfButton() })

    await expect(banner).toHaveCount(1)
    await expect(banner).toBeVisible()
  }
}
