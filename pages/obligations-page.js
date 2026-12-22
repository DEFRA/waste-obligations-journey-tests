import { expect } from '@playwright/test'
import { BasePage } from './base-page.js'
import {
  describeCsocActionHref,
  getJourneyStartPath,
  usesPackagingEntryPoint
} from '../utils/journey-entry-point.js'
import { ensureProxySessionForWebKit } from '../utils/proxy-session.js'

export class ObligationsPage extends BasePage {
  constructor(page) {
    super(page)
    this.path = '/report-data/manage-your-recycling-obligations'
    // The page's one h1, found by what it is. Its text is asserted separately so
    // a failure shows the text received, not just that an element was missing.
    this.heading = page.getByRole('main').getByRole('heading', { level: 1 })
    this.submitCertificateButton = page.getByRole('button', {
      name: /submit your (certificate|statement)/i
    })
    this.viewCertificateButton = page.getByRole('link', {
      name: /view your (certificate|statement) of compliance/i
    })
    this.resubmitButton = page.getByRole('button', {
      name: /resubmit/i
    })
    this.acceptRejectPrnsLink = page.getByRole('link', {
      name: /accept or reject prns and perns/i
    })
    // The Azure page labels its cells with a data-header attribute (its
    // responsive-table CSS hides <thead> on mobile, removing the columnheader
    // roles); the CDP page has a plain <thead>. Match either.
    this.materialObligationsTable = page
      .locator('table.govuk-table')
      .filter({
        has: page.locator('td[data-header="Recycling obligations to meet"]').or(
          page.locator('thead th', {
            hasText: 'Recycling obligations to meet'
          })
        )
      })
      .first()
  }

  async goto(account = 'dp') {
    if (!usesPackagingEntryPoint()) {
      await this.gotoPath(getJourneyStartPath(account))
      return
    }
    await this.gotoPath(this.path)
    await this.expectLoaded()
  }

  async expectLoaded() {
    await expect(this.heading).toHaveText(/manage your \d{4} recycling/i)
  }

  async expectLoadedForYear(year) {
    await expect(this.heading).toHaveText(
      new RegExp(`manage your ${year} recycling`, 'i')
    )
  }

  expectCsocActionHref(href) {
    const error = describeCsocActionHref(href)
    expect(error, error ?? href).toBeNull()
  }

  async hrefFromAction(action) {
    return action.evaluate((el) => {
      const anchor = el.closest?.('a') ?? el
      if (anchor.tagName === 'A') {
        return anchor.href
      }

      return anchor.getAttribute?.('href') ?? ''
    })
  }

  async openCsocAction(action) {
    await expect(action).toBeVisible()
    const href = await this.hrefFromAction(action)
    this.expectCsocActionHref(href)
    await ensureProxySessionForWebKit(this.page, href)
    await Promise.all([
      this.page.waitForURL(/\/compliance\/(certificate|statement)(\/|\?|$)/, {
        waitUntil: 'domcontentloaded'
      }),
      action.click()
    ])
    this.expectCsocActionHref(this.page.url())
  }

  async startCsocSubmission() {
    await this.openCsocAction(this.submitCertificateButton)
  }

  async openCertificateHub() {
    await this.openCsocAction(this.viewCertificateButton)
  }

  async expectSubmitCardVisible() {
    await expect(this.submitCertificateButton).toBeVisible()
    await expect(this.viewCertificateButton).toHaveCount(0)
  }

  // A year with no data yet: the obligations are not calculated, and there is
  // no certificate or statement card to submit.
  async expectNotCalculatedContent(year) {
    await expect(this.page.getByRole('main')).toContainText(
      `Your ${year} recycling obligations have not been calculated yet.`
    )
    await expect(this.page.getByRole('main')).toContainText(
      `you submit your packaging data for ${year - 1}`
    )
    await expect(this.submitCertificateButton).toHaveCount(0)
    await expect(this.viewCertificateButton).toHaveCount(0)
  }

  // AC1 of MO-475: a year with no POM data shows "No data yet" against every
  // material and Totals. The obligation and outstanding tonnages cannot be worked
  // out yet (a dash, or "Not available yet"); the awaiting and accepted tonnages are whole
  // numbers that PRNs already issued for the year can make more than 0.
  async expectNoDataTable() {
    const table = this.page.getByRole('table', {
      name: 'Your recycling obligations progress'
    })
    await expect(table).toBeVisible()
    const rows = await this.readGovukTable(table)

    expect(rows.length).toBeGreaterThan(0)
    for (const row of rows) {
      const [material, toMeet, awaiting, accepted, outstanding, status] =
        Object.values(row)

      expect(
        { toMeet, awaiting, accepted, outstanding, status },
        material
      ).toMatchObject({
        toMeet: expect.stringMatching(/^(-|Not available yet)$/),
        awaiting: expect.stringMatching(/^\d[\d,]*$/),
        accepted: expect.stringMatching(/^\d[\d,]*$/),
        outstanding: expect.stringMatching(/^(-|Not available yet)$/),
        status: 'No data yet'
      })
    }
  }

  // The year-dependent content of the page: the deadline text, the "What to do
  // next" heading and the accept or reject link.
  async expectYearContent(year, copy) {
    await expect(this.page.getByRole('main')).toContainText(
      copy.deadline(year + 1)
    )
    await expect(
      this.page.getByRole('heading', { name: copy.reviewHeading(year) })
    ).toBeVisible()
    await expect(
      this.page.getByRole('link', { name: copy.acceptRejectLink(year) })
    ).toBeVisible()
  }

  // Next year's page explains, in a details panel below the not-calculated
  // content, why tonnage is already awaiting acceptance: a December waste note
  // that can go to either year counts as awaiting in both.
  decemberWasteExplanation(copy) {
    return this.page
      .getByRole('main')
      .locator('details')
      .filter({ has: this.page.getByText(copy.summary, { exact: true }) })
  }

  async expectDecemberWasteExplanationCollapsed(copy) {
    const details = this.decemberWasteExplanation(copy)

    await expect(details).toHaveCount(1)
    await expect(details).not.toHaveAttribute('open')
    await expect(details.getByText(copy.bothYears)).toBeHidden()
  }

  async openDecemberWasteExplanation(copy) {
    const details = this.decemberWasteExplanation(copy)

    await details.getByText(copy.summary, { exact: true }).click()
    await expect(details).toHaveAttribute('open')
    await expect(details.getByText(copy.bothYears)).toBeVisible()
  }

  async expectNoNotCalculatedContent() {
    await expect(this.page.getByRole('main')).not.toContainText(
      'have not been calculated yet.'
    )
  }

  async expectViewCardVisible() {
    await expect(this.viewCertificateButton).toBeVisible()
    await expect(this.submitCertificateButton).toHaveCount(0)
  }

  async expectResubmitCardVisible() {
    await expect(this.resubmitButton).toBeVisible()
    await expect(this.viewCertificateButton).toHaveCount(0)
  }

  async openWasteObligationsPrns() {
    const link = this.acceptRejectPrnsLink.first()
    await expect(link).toBeVisible()
    const href = await link.getAttribute('href')
    expect(
      href,
      'FEATURE_SHOW_PRNS_ON_CDP is enabled but the Azure link still points at Packaging PRNs'
    ).toMatch(/\/prns(\?|$)/)
    expect(href).not.toContain('view-awaiting-acceptance-alt')
    await ensureProxySessionForWebKit(
      this.page,
      new URL(href, this.page.url()).href
    )
    await Promise.all([
      this.page.waitForURL(/\/prns(\?|$)/, { waitUntil: 'domcontentloaded' }),
      link.click()
    ])
  }

  // The CDP obligations page's link under the awaiting-acceptance count. The
  // exact name skips the "... for {year}" link in the What to do next card.
  async openCdpPrnsList() {
    const link = this.page.getByRole('link', {
      name: 'Accept or reject PRNs and PERNs',
      exact: true
    })
    await expect(link).toBeVisible()
    await Promise.all([
      this.page.waitForURL(/\/prns(\?|$)/, { waitUntil: 'domcontentloaded' }),
      link.click()
    ])
  }

  // The CDP obligations page's "Number of PRNs and PERNs awaiting acceptance" figure.
  async readAwaitingAcceptanceCount() {
    const figure = this.page
      .locator('.govuk-inset-text')
      .filter({ hasText: /awaiting acceptance/i })
      .locator('p.govuk-body-l')
    await expect(figure).toBeVisible()
    return Number((await figure.textContent()).trim())
  }

  // The CDP obligations page's link for a material (its name in the table).
  async openMaterialCalculation(linkName) {
    const link = this.page.getByRole('link', { name: linkName, exact: true })
    await expect(link).toBeVisible()
    await Promise.all([
      this.page.waitForURL(/\/obligations\/[a-z]+(\?|$)/, {
        waitUntil: 'domcontentloaded'
      }),
      link.click()
    ])
  }

  async readObligationsTable() {
    return this.readGovukTable(this.materialObligationsTable)
  }

  // The `column` value of every row, keyed by its material name (including
  // "Glass" and "Totals"), across each table that has that column (the
  // obligations table and the glass breakdown), on the CDP or the Azure
  // obligations page. The glass breakdown has its own Totals row; the
  // obligations table comes first, so its Totals is the one kept.
  async readTonnageColumn(column) {
    const tables = this.page.locator('table').filter({
      has: this.page.locator('thead th', { hasText: column })
    })
    const tonnages = {}

    for (const table of await tables.all()) {
      for (const row of await this.readGovukTable(table)) {
        const [material] = Object.values(row)
        tonnages[material] ??= row[column]
      }
    }

    return tonnages
  }

  async readAcceptedTonnages() {
    return this.readTonnageColumn('Tonnage accepted')
  }

  async readAwaitingTonnages() {
    return this.readTonnageColumn('Tonnage awaiting acceptance')
  }
}
