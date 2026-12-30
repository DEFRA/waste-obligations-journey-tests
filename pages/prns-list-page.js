import { expect } from '@playwright/test'
import { BasePage } from './base-page.js'
import { noteMaterialText } from '../utils/prn-material.js'
import { ensureProxySessionForWebKit } from '../utils/proxy-session.js'

export async function selectAndWaitForNavigation(
  page,
  select,
  label,
  paramName
) {
  const [targetValue, currentValue] = await Promise.all([
    select.locator('option', { hasText: label }).getAttribute('value'),
    select.inputValue()
  ])

  // Playwright 1.63+ dispatches input/change from selectOption() even when
  // the target value matches the current one, so the application's change
  // handler would still submit the form here - skip the call entirely
  // instead of racing a navigation we don't expect.
  if (targetValue === currentValue) {
    return
  }

  await Promise.all([
    // Server-rendered: the new page is ready at its load event.
    page.waitForURL((url) => url.searchParams.get(paramName) === targetValue, {
      waitUntil: 'load'
    }),
    select.selectOption({ label })
  ])
}

// The service keeps the year and language in the session and removes them from
// the address, so a link that carries them lands on the same address without them.
function withoutYearAndLanguage(url) {
  const address = new URL(url)
  address.searchParams.delete('year')
  address.searchParams.delete('lang')
  return address.toString()
}

export async function clickAndWaitForNavigation(page, link) {
  const targetUrl = withoutYearAndLanguage(
    new URL(await link.getAttribute('href'), page.url())
  )

  if (targetUrl === withoutYearAndLanguage(page.url())) {
    await link.click()
    return
  }

  await Promise.all([
    page.waitForURL((url) => withoutYearAndLanguage(url) === targetUrl, {
      waitUntil: 'load'
    }),
    link.click()
  ])
}

export class PrnsListPage extends BasePage {
  constructor(page) {
    super(page)
    this.heading = page.getByRole('heading', {
      name: /^accept or reject prns and perns/i
    })
    this.acceptSelectedButton = page.getByRole('button', {
      name: /^accept selected prns and perns$/i
    })

    this.sortSelect = page.locator('#sort')
    this.materialSelect = page.locator('#filter')
    this.clearAllLink = page.locator('#clearSortFilter')
    this.nextPageLink = page.locator('.govuk-pagination__next a')
  }

  // Opens the list from another service's page. Without a proxy session the
  // goto bounces through B2C sign-in, which crashes Playwright's WebKit backend.
  async goto(url) {
    await ensureProxySessionForWebKit(this.page, url)
    await this.page.goto(url, { timeout: 60_000 })
  }

  async hasNextPage() {
    return (await this.nextPageLink.count()) > 0
  }

  async goToNextPage() {
    await clickAndWaitForNavigation(this.page, this.nextPageLink)
    await this.expectLoaded()
  }

  async readPrnRows() {
    const rows = await this.page
      .locator('table.app-prns-table tbody tr')
      .evaluateAll((rows) =>
        rows.map((row) => {
          const cells = row.querySelectorAll('td')
          return {
            number: cells[0]?.querySelector('a')?.textContent?.trim() || '',
            material: cells[1]?.textContent?.trim() || '',
            issuedAt: cells[2]?.textContent?.trim() || '',
            tonnage: cells[5]?.textContent?.trim() || ''
          }
        })
      )
    return rows.map((row) => ({
      ...row,
      issuedAtTime: Date.parse(`${row.issuedAt} UTC`),
      tonnageValue: Number(row.tonnage.replaceAll(',', ''))
    }))
  }

  // Returns { from, to, total } from "Showing 1 to 3 of 3", or null when the
  // summary is absent because no PRNs are listed.
  async readResultsSummary() {
    const pattern = /Showing (\d[\d,]*) to (\d[\d,]*) of (\d[\d,]*)/
    const summary = this.page.getByText(pattern)
    if ((await summary.count()) === 0) {
      return null
    }
    const [from, to, total] = (await summary.first().textContent())
      .match(pattern)
      .slice(1)
      .map((value) => Number(value.replaceAll(',', '')))
    return { from, to, total }
  }

  async selectSort(label) {
    await selectAndWaitForNavigation(this.page, this.sortSelect, label, 'sort')
  }

  async selectMaterial(label) {
    await selectAndWaitForNavigation(
      this.page,
      this.materialSelect,
      label,
      'material'
    )
  }

  async clickClearAll() {
    await clickAndWaitForNavigation(this.page, this.clearAllLink)
  }

  // Reads the material column for every currently rendered row. Used to
  // assert a material filter actually narrows the list, without depending
  // on which specific PRNs are seeded in a given environment.
  async readRowMaterials() {
    return this.page
      .locator('table.app-prns-table tbody tr')
      .evaluateAll((rows) =>
        rows.map(
          (row) => row.querySelectorAll('td')[1]?.textContent?.trim() || ''
        )
      )
  }

  // Read only the list's operational values, excluding names and free-text notes.
  async readPrnSummaries() {
    return this.page
      .locator('table.app-prns-table tbody tr')
      .evaluateAll((rows) =>
        rows.map((row) => {
          const cells = row.querySelectorAll('td')
          return {
            number:
              cells[0]?.querySelector('a')?.textContent?.trim() || '(missing)',
            material: cells[1]?.textContent?.trim() || '(missing)',
            tonnage: cells[5]?.textContent?.trim() || '(missing)'
          }
        })
      )
  }

  async expectPrnVisible(prn) {
    const numberLink = this.page.getByRole('link', {
      name: prn.number,
      exact: true
    })
    const row = this.page.getByRole('row').filter({ has: numberLink })
    await expect(numberLink).toBeVisible()
    await expect(row).toHaveCount(1)
    for (const value of [
      noteMaterialText(prn.material, prn.issuedAt),
      prn.issuer.organisationName,
      String(prn.tonnage)
    ]) {
      await expect(
        row.getByRole('cell', { name: value, exact: true })
      ).toBeVisible()
    }
  }

  async expectPrnSelectable(prn) {
    const numberLink = this.page.getByRole('link', {
      name: prn.number,
      exact: true
    })
    const row = this.page.getByRole('row').filter({ has: numberLink })
    // The label is visually-hidden "Select <number>" plus the number link.
    await expect(
      row.getByRole('checkbox', { name: `Select ${prn.number}` })
    ).toBeVisible()
  }

  // Rows offered for multi-select (those with a checkbox), with the values
  // the check-selection page repeats. Issuer names are read for comparison
  // only and must not be logged.
  async readSelectableRows() {
    const rows = await this.page
      .locator('table.app-prns-table tbody tr')
      .evaluateAll((rows) =>
        rows
          .filter((row) => row.querySelector('input[type="checkbox"]'))
          .map((row) => {
            const cells = row.querySelectorAll('td')
            const text = (cell) =>
              cell?.textContent?.replace(/\s+/g, ' ').trim() || ''
            return {
              number: text(cells[0]?.querySelector('a')),
              material: text(cells[1]),
              issuedAt: text(cells[2]),
              issuer: text(cells[4]),
              tonnage: text(cells[5])
            }
          })
      )
    return rows.map((row) => ({
      ...row,
      tonnageValue: Number(row.tonnage.replaceAll(',', ''))
    }))
  }

  // The list saves each tick in the session as it is made. Wait for that
  // save, so a link followed straight afterwards doesn't race it. A list from
  // before ticks were saved has no save address on its form.
  async #whileSaving(change) {
    const saves = await this.page.locator('form[data-selection-url]').count()

    if (saves === 0) {
      await change()
      return
    }

    await Promise.all([
      this.page.waitForResponse(
        (response) =>
          response.request().method() === 'POST' &&
          new URL(response.url()).pathname.endsWith('/prns/selection')
      ),
      change()
    ])
  }

  async selectPrn(number) {
    const checkbox = this.page.getByRole('checkbox', {
      name: `Select ${number}`
    })

    // Already ticked: checking it changes nothing, so nothing is saved.
    if (await checkbox.isChecked()) {
      return
    }

    await this.#whileSaving(() => checkbox.check())
  }

  // The PRN numbers ticked on this page of the list.
  async readSelectedNumbers() {
    return this.page
      .locator('table.app-prns-table tbody tr')
      .filter({ has: this.page.locator('input[type="checkbox"]:checked') })
      .evaluateAll((rows) =>
        rows.map((row) => row.querySelector('td a')?.textContent?.trim() || '')
      )
  }

  // The sort and material filter the list is shown with.
  async readSortAndFilter() {
    return {
      sort: await this.sortSelect.inputValue(),
      material: await this.materialSelect.inputValue()
    }
  }

  async clickAcceptSelected() {
    await this.acceptSelectedButton.click()
  }

  async expectNoPrnSelected() {
    await expect(
      this.page.locator('input[type="checkbox"]:checked')
    ).toHaveCount(0)
  }

  async openPrn(prn) {
    // On a small viewport the cookie banner covers the top of the list, so a user would dismiss it first.
    const rejectAnalytics = this.page.getByRole('button', {
      name: 'Reject analytics cookies'
    })
    if (await rejectAnalytics.isVisible()) {
      await rejectAnalytics.click()
    }

    await this.page.getByRole('link', { name: prn.number, exact: true }).click()
  }

  // Accept selected PRNs and PERNs pressed with nothing ticked.
  async expectSelectOneOrMoreError() {
    const summary = this.page.locator('.govuk-error-summary')
    await expect(summary).toBeVisible()
    await expect(
      summary.getByRole('link', {
        name: 'To accept multiple PRNs or PERNs select one or more using the check boxes'
      })
    ).toBeVisible()
  }

  // Notes that can be ticked, and the button to accept the ticked ones.
  async expectNotesToSelect() {
    await expect(
      this.page.locator('table.app-prns-table input[type="checkbox"]').first()
    ).toBeVisible()
    await expect(this.acceptSelectedButton).toBeVisible()
  }

  async expectAcceptSelectedButtonVisible() {
    await expect(this.acceptSelectedButton).toBeVisible()
  }

  async expectLoaded() {
    await expect(this.heading).toBeVisible()
  }

  // The year is kept in the session, not the address, so the heading shows it.
  async expectLoadedForYear(year) {
    await expect(this.heading).toHaveText(
      new RegExp(`^accept or reject prns and perns for ${year}$`, 'i')
    )
  }
}
