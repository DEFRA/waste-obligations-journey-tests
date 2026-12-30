import { expect } from '@playwright/test'
import { BasePage } from './base-page.js'
import {
  getObligationsChooseYearUrl,
  getWasteObligationsFrontendBaseUrl
} from '../utils/journey-entry-point.js'

export class ChooseYearPage extends BasePage {
  constructor(page) {
    super(page)
    this.heading = page.getByRole('heading', {
      name: /^choose a year$/i,
      level: 1
    })
    this.continueButton = page.getByRole('button', { name: /^continue$/i })
    this.errorSummary = page.locator('.govuk-error-summary')
  }

  // Opens the CDP page directly, for the producer or the compliance scheme.
  async goto(account) {
    await this.page.goto(
      new URL(
        getObligationsChooseYearUrl(account).toString(),
        getWasteObligationsFrontendBaseUrl()
      ).toString(),
      { timeout: 60_000 }
    )
  }

  async expectLoaded() {
    await expect(this.heading).toBeVisible()
  }

  async selectYear(year) {
    await this.page
      .getByRole('radio', { name: String(year), exact: true })
      .check()
  }

  async expectYearSelected(year) {
    await expect(
      this.page.getByRole('radio', { name: String(year), exact: true })
    ).toBeChecked()
  }

  async expectNoYearSelected() {
    await expect(this.page.getByRole('radio').first()).toBeVisible()
    await expect(this.page.getByRole('radio', { checked: true })).toHaveCount(0)
  }

  async clickContinue() {
    await this.continueButton.click()
  }

  // The page shows the year last chosen in this session already selected, so a
  // walk that has chosen a year before would move on instead of showing the
  // error. Clearing the radios sends the form with no year, as a first visit does.
  async continueWithoutChoosing() {
    await this.page
      .getByRole('radio')
      .evaluateAll((radios) =>
        radios.forEach((radio) => (radio.checked = false))
      )
    await this.continueButton.click()
  }

  async expectSelectYearError() {
    await expect(this.errorSummary).toBeVisible()
    await expect(
      this.errorSummary.getByRole('link', { name: 'Select a year' })
    ).toBeVisible()
  }
}
