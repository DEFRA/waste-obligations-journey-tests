import { expect } from '@playwright/test'
import { BasePage } from './base-page.js'

const escapeRegExp = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

// The CDP page shown for a year whose deadline has passed: a heading, an intro
// and links, with no obligations table. With no submitted certificate or
// statement of compliance, a message and the regulator's contact line take the
// place of the link to it.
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

  async expectNoSubmittedCsocMessage(year, account, email) {
    const document = account === 'cso' ? 'statement' : 'certificate'

    await expect(this.main).toContainText(
      `We cannot show your ${year} ${document} of compliance because you did not submit it by the 31 January ${year + 1} deadline.`
    )
    await expect(this.main).toContainText(
      new RegExp(`Contact\\s+${escapeRegExp(email)}\\s+if you need help\\.`)
    )
    await this.expectEmailLink(email)
  }

  async expectEmailLink(email) {
    await expect(this.main.getByRole('link', { name: email })).toHaveAttribute(
      'href',
      `mailto:${email}`
    )
  }

  // Only the two PRN and PERN links and the regulator's email: nothing to view,
  // submit or resubmit a certificate or statement, and nothing to accept or
  // reject.
  async expectNothingToManage(year, email) {
    await expect(this.main.getByRole('link')).toHaveText([
      'view your PRNs and PERNs',
      `download a list of your ${year} PRNs and PERNs (CSV)`,
      email
    ])
    await expect(this.main.locator('button, input, select')).toHaveCount(0)
    await expect(this.main).not.toContainText(/awaiting/i)
  }

  async expectWelshNoSubmittedCsocContent(year, account, email) {
    const document =
      account === 'cso' ? 'datganiad cydymffurfio' : 'tystysgrif cydymffurfio'

    await this.expectWelshIntro(year)
    await expect(this.main).toContainText(
      `Allwn ni ddim dangos eich ${document} ar gyfer ${year} am eich bod chi heb ei chyflwyno erbyn y dyddiad cau, sef 31 Ionawr ${year + 1}.`
    )
    await expect(this.main).toContainText(
      new RegExp(
        `Anfonwch neges ebost at\\s+${escapeRegExp(email)}\\s+os oes arnoch chi angen help\\.`
      )
    )
    await this.expectEmailLink(email)
  }

  async expectWelshIntro(year) {
    await expect(this.heading).toHaveText(
      `Eich rhwymedigaethau ailgylchu ar gyfer ${year}`
    )
    await expect(this.main).toContainText(
      `Allwch chi ddim rheoli’ch rhwymedigaethau ar gyfer ${year} am fod y dyddiad cau wedi mynd heibio. Gallwch chi:`
    )
  }

  // The Welsh for the heading, the intro and the three links.
  async expectWelshContent(year, account) {
    await this.expectWelshIntro(year)
    const document =
      account === 'cso'
        ? `gweld eich datganiad cydymffurfio ${year}`
        : `gweld eich tystysgrif cydymffurfio ${year}`

    for (const name of [
      document,
      'weld eich PRNs a’ch PERNs',
      `lawrlwytho rhestr o’ch PRNs a’ch PERNs ar gyfer ${year} (CSV)`
    ]) {
      await expect(this.main.getByRole('link', { name })).toBeVisible()
    }
  }

  async expectNoObligationsTable() {
    await expect(this.main.getByRole('table')).toHaveCount(0)
  }
}
