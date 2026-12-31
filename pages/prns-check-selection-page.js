import { expect } from '@playwright/test'
import { BasePage } from './base-page.js'
import { spokenNumber } from '../utils/spoken-number.js'

// "Check your selection before accepting" (MO-470): reached from "Accept
// selected PRNs and PERNs" on the list. One table per material, a Total row
// per table, a "Remove from selection" button per PRN, then "Accept" (MO-471
// AC1), which accepts every listed PRN, and "Go back".
export class PrnsCheckSelectionPage extends BasePage {
  constructor(page) {
    super(page)
    this.heading = page.getByRole('heading', {
      name: /^check your selection before accepting$/i
    })
    this.tables = page.locator('table.app-check-selection-table')
    this.acceptButton = page.getByRole('button', {
      name: 'Accept',
      exact: true
    })
    this.goBackButton = page.getByRole('button', {
      name: 'Go back',
      exact: true
    })
  }

  async clickAccept() {
    await this.acceptButton.click()
  }

  async expectLoaded() {
    await expect(this.heading).toBeVisible()
  }

  // MO-471 AC1: Accept is at the base of the page, below every selected PRN.
  async expectAcceptBelowSelection() {
    await expect(this.acceptButton).toBeVisible()
    const lastTable = await this.tables.last().boundingBox()
    const accept = await this.acceptButton.boundingBox()

    expect(accept.y).toBeGreaterThanOrEqual(lastTable.y + lastTable.height)
  }

  table(heading) {
    return this.page.getByRole('table', { name: heading, exact: true })
  }

  // Reads every material table: its caption, the PRN rows' operational
  // values and the Total row. Issuer names are read for comparison only and
  // must not be logged.
  async readMaterialTables() {
    return this.tables.evaluateAll((tables) =>
      tables.map((table) => {
        const rows = [...table.querySelectorAll('tbody tr')]
        const totalRow = rows.at(-1)
        const text = (cell) => cell?.textContent?.replace(/\s+/g, ' ').trim()

        return {
          heading: text(table.querySelector('caption')) || '',
          // A note's row has its number link. On a narrow screen the page
          // puts the note's remove button in a row of its own under it, and
          // that row is in the table at every width (hidden on wider screens).
          rows: rows
            .slice(0, -1)
            .filter((row) => row.querySelector('td a'))
            .map((row) => {
              const cells = row.querySelectorAll('td')
              return {
                number: text(cells[0]?.querySelector('a')) || '',
                issuedAt: text(cells[1]) || '',
                issuer: text(cells[2]) || '',
                tonnage: text(cells[3]) || ''
              }
            }),
          totalLabel: text(totalRow?.querySelectorAll('td')[0]) || '',
          total: text(totalRow?.querySelectorAll('td')[1]) || ''
        }
      })
    )
  }

  async openPrn(number) {
    await this.page.getByRole('link', { name: number, exact: true }).click()
  }

  // The visible "Remove from selection" text is followed by the PRN number in
  // visually hidden text, so each button's accessible name is unique.
  removeButton(number) {
    return this.page.getByRole('button', {
      name: `Remove from selection ${spokenNumber(number)}`,
      exact: true
    })
  }

  async removePrn(number) {
    await this.removeButton(number).click()
    await expect(this.removeButton(number)).toHaveCount(0)
  }

  async clickGoBack() {
    await this.goBackButton.click()
  }

  // Removes every PRN from the selection. Removing the last one returns to
  // the list.
  async removeAll() {
    const numbers = await this.page
      .getByRole('button', { name: /^Remove from selection / })
      .evaluateAll((buttons) =>
        buttons.map((button) =>
          (button.querySelector('[aria-hidden="true"]') ?? button).textContent
            .replace(/\s+/g, ' ')
            .trim()
            .replace(/^Remove from selection /, '')
        )
      )

    for (const number of numbers) {
      await this.removePrn(number)
    }
  }
}
