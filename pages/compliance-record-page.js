import { expect } from '@playwright/test'
import { BasePage } from './base-page.js'

// The CDP page shown for 2025 and earlier: the previous year page for 2025,
// with no certificate or statement of compliance to view, as none was submitted
// in this service. Its heading is found by role within the main content, and
// its text is asserted with toContainText so a failure shows the text received.

const escapeRegExp = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

const WELSH_DOCUMENT = { dp: 'tystysgrif', cso: 'datganiad' }
export class ComplianceRecordPage extends BasePage {
  constructor(page) {
    super(page)
    const main = page.getByRole('main')

    this.main = main
    this.heading = main.getByRole('heading', { level: 1 })
    this.csocLink = main.getByRole('link', { name: /of compliance/i })
    this.table = main.getByRole('table')
    this.button = main.getByRole('button')
    this.acceptOrRejectLink = main.getByRole('link', { name: /accept|reject/i })
  }

  async expectLoadedFor(year, account) {
    const document = account === 'cso' ? 'statement' : 'certificate'

    await expect(this.heading).toHaveText(`Your ${year} recycling obligations`)
    await expect(this.main).toContainText(
      `You cannot view your ${year} ${document} of compliance`
    )
  }

  async expectNotSubmittedInService(year, account) {
    const document = account === 'cso' ? 'statement' : 'certificate'

    await expect(this.main).toContainText(
      `You cannot view your ${year} ${document} of compliance because it was not submitted in the Report packaging data service.`
    )
    await expect(this.csocLink).toHaveCount(0)
  }

  // The page only reports on the year: nothing on it to manage.
  async expectNothingToManage(year) {
    await expect(this.main).toContainText(
      `You cannot manage your ${year} recycling obligations because the deadline has passed. You can:`
    )
    await expect(this.table).toHaveCount(0)
    await expect(this.button).toHaveCount(0)
    await expect(this.acceptOrRejectLink).toHaveCount(0)
    await expect(this.main).not.toContainText(/awaiting/i)
  }

  async chooseWelsh() {
    await this.page.getByRole('link', { name: 'Cymraeg' }).first().click()
  }

  async expectLoadedInWelsh(year, account, email) {
    await expect(this.heading).toHaveText(
      `Eich rhwymedigaethau ailgylchu ar gyfer ${year}`
    )
    for (const text of [
      `Allwch chi ddim rheoli’ch rhwymedigaethau ar gyfer ${year} am fod y dyddiad cau wedi mynd heibio. Gallwch chi:`,
      'weld eich PRNs a’ch PERNs',
      `lawrlwytho rhestr o’ch PRNs a’ch PERNs ar gyfer ${year} (CSV)`,
      `Allwch chi ddim gweld eich ${WELSH_DOCUMENT[account]} cydymffurfio ar gyfer ${year} am na chafodd ei chyflwyno yn y gwasanaeth Rhoi gwybod am ddata pecynwaith.`,
      new RegExp(
        `Anfonwch neges ebost at\\s+${escapeRegExp(email)}\\s+os oes arnoch chi angen help\\.`
      )
    ]) {
      await expect(this.main).toContainText(text)
    }
    await this.expectRegulatorLink(email)
  }

  // The contact line names the organisation's own regulator and links to it.
  async expectRegulatorContact(email) {
    await expect(this.main).toContainText(
      new RegExp(`Contact\\s+${escapeRegExp(email)}\\s+if you need help\\.`)
    )
    await this.expectRegulatorLink(email)
  }

  async expectRegulatorLink(email) {
    await expect(this.main.getByRole('link', { name: email })).toHaveAttribute(
      'href',
      `mailto:${email}`
    )
  }

  downloadLink(year) {
    return this.main.getByRole('link', {
      name: `download a list of your ${year} PRNs and PERNs (CSV)`
    })
  }

  // What is wrong with the download response, or an empty list. An
  // organisation with no PRNs for the year gets the empty page, not a file.
  async findDownloadProblems(response, year) {
    const contentType = response.headers()['content-type'] ?? ''
    const disposition = response.headers()['content-disposition'] ?? ''
    const body = await response.text()
    const [header] = body.split('\r\n')

    if (!contentType.includes('text/csv')) {
      return body.includes(
        `You have no PRNs or PERNs issued to your ${year} recycling obligations.`
      )
        ? []
        : [`neither a CSV nor the empty page was returned (${contentType})`]
    }

    return [
      disposition.includes(`attachment; filename="PRNDetail_${year}.csv"`)
        ? null
        : `Content-Disposition was "${disposition}"`,
      header.startsWith('PRN or PERN number,')
        ? null
        : `header row was "${header}"`,
      header.split(',').includes('Obligation year')
        ? null
        : `no Obligation year column in "${header}"`
    ].filter(Boolean)
  }
}
