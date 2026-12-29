import { expect } from '@playwright/test'
import { BasePage } from './base-page.js'
import {
  getJourneyStartPath,
  usesPackagingEntryPoint
} from '../utils/journey-entry-point.js'
import { ensureProxySessionForWebKit } from '../utils/proxy-session.js'

export class LandingPage extends BasePage {
  constructor(page) {
    super(page)
    this.path = '/report-data'
    // No year in the link text: the year is chosen on the next page.
    this.manageRecyclingObligationsLink = page.getByRole('link', {
      name: /^manage recycling obligations$/i
    })
  }

  async goto(account = 'dp') {
    if (!usesPackagingEntryPoint()) {
      await this.gotoPath(getJourneyStartPath(account))
      return
    }
    await this.gotoPath(this.path)
  }

  async expectLoaded() {
    await expect(this.manageRecyclingObligationsLink).toBeVisible()
  }

  async goToChooseYear() {
    if (!usesPackagingEntryPoint()) {
      throw new Error(
        'The waste-obligations entry point opens the CSOC about page directly.'
      )
    }
    // With PRNs on CDP the tile leaves Azure for the CDP proxy. Without a proxy
    // session that click bounces through B2C sign-in, which crashes Playwright's
    // WebKit backend, as the CSoC handoff and the PRN links would.
    const href = await this.manageRecyclingObligationsLink.getAttribute('href')
    await ensureProxySessionForWebKit(
      this.page,
      new URL(href, this.page.url()).href
    )
    await this.manageRecyclingObligationsLink.click()
  }

  // The tile opens the EPR Next Gen Choose a year page for the organisation or
  // scheme.
  async expectChooseYearOpened() {
    await expect(this.page).toHaveURL(
      /\/(producer|cso)\/[0-9a-f-]{36}\/obligations\/choose-year(\?|$)/
    )
  }

  // Opens the year's obligations page through Choose a year.
  async openObligations(chooseYearPage, obligationsPage, year) {
    await this.goToChooseYear()
    await this.expectChooseYearOpened()
    await chooseYearPage.expectLoaded()
    await chooseYearPage.selectYear(year)
    await chooseYearPage.clickContinue()
    await obligationsPage.expectLoadedForYear(year)
  }
}
