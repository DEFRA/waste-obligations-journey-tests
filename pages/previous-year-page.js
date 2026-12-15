import { expect } from '@playwright/test'
import { BasePage } from './base-page.js'

// The CDP page shown for a year whose deadline has passed and which has a
// submitted certificate or statement of compliance: a heading, an intro and
// three links, with no obligations table.
export class PreviousYearPage extends BasePage {
  constructor(page) {
    super(page)
    const main = page.getByRole('main')

    this.main = main
    this.heading = main.getByRole('heading', { level: 1 })
    this.backLink = page.getByRole('link', { name: /^back$/i })
  }

  async expectLoadedFor(year) {
    await expect(this.heading).toHaveText(`Your ${year} recycling obligations`)
    await expect(this.main).toContainText(
      `You cannot manage your ${year} recycling obligations because the deadline has passed.`
    )
    await expect(this.main).toContainText('You can:')
  }

  csocLink(year, account) {
    const document = account === 'cso' ? 'statement' : 'certificate'

    return this.main.getByRole('link', {
      name: `view your ${year} ${document} of compliance`
    })
  }

  get prnsLink() {
    return this.main.getByRole('link', { name: 'view your PRNs and PERNs' })
  }

  downloadLink(year) {
    return this.main.getByRole('link', {
      name: `download a list of your ${year} PRNs and PERNs (CSV)`
    })
  }

  // What is wrong with the download response. An organisation with no PRNs for
  // the year gets the page that says so, not a file. The year's rows are chosen
  // by the service, so only the file's name and shape are checked here.
  async findDownloadProblems(response, year) {
    const contentType = response.headers()['content-type'] ?? ''
    const disposition = response.headers()['content-disposition'] ?? ''
    const body = await response.text()

    if (!contentType.includes('text/csv')) {
      return body.includes(
        `You have no PRNs or PERNs issued to your ${year} recycling obligations.`
      )
        ? []
        : [`neither a CSV nor the empty page was returned (${contentType})`]
    }

    const [header] = body.split('\r\n')

    return [
      disposition.includes(`attachment; filename="PRNDetail_${year}.csv"`)
        ? null
        : `Content-Disposition was "${disposition}"`,
      header.startsWith('PRN or PERN number,')
        ? null
        : `header row was "${header}"`
    ].filter(Boolean)
  }

  async chooseWelsh() {
    await this.page.getByRole('link', { name: 'Cymraeg' }).first().click()
  }

  // The ticket's Welsh for the heading, the intro and the three links.
  async expectWelshContent(year, account) {
    await expect(this.heading).toHaveText(
      `Eich rhwymedigaethau ailgylchu ar gyfer ${year}`
    )
    await expect(this.main).toContainText(
      `Allwch chi ddim rheoli’ch rhwymedigaethau ar gyfer ${year} am fod y dyddiad cau wedi mynd heibio. Gallwch chi:`
    )
    const document =
      account === 'cso'
        ? `gweld eich datganiad cydymffurfio ${year}`
        : `gweld eich tystysgrif cydymffurfio ${year}`

    for (const name of [
      document,
      'weld eich PRNs a’ch PERNs',
      `lawrlwytho rhestr o'ch PRNs a'ch PERNs ar gyfer ${year} (CSV)`
    ]) {
      await expect(this.main.getByRole('link', { name })).toBeVisible()
    }
  }

  async expectNoObligationsTable() {
    await expect(this.main.getByRole('table')).toHaveCount(0)
  }
}
