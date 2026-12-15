import { test as base, expect } from '@playwright/test'
import { logJourney, logJourneyStart } from '../utils/journey-log.js'
import { LandingPage } from '../pages/landing-page.js'
import { ChooseYearPage } from '../pages/choose-year-page.js'
import { ObligationsPage } from '../pages/obligations-page.js'
import { ComplianceRecordPage } from '../pages/compliance-record-page.js'
import { PreviousYearPage } from '../pages/previous-year-page.js'
import { MaterialCalculationPage } from '../pages/material-calculation-page.js'
import { PrnsListPage } from '../pages/prns-list-page.js'
import { PrnsCheckSelectionPage } from '../pages/prns-check-selection-page.js'
import { PrnsAcceptedSelectionPage } from '../pages/prns-accepted-selection-page.js'
import { PrnPage } from '../pages/prn-page.js'
import { PrnConfirmRejectPage } from '../pages/prn-confirm-reject-page.js'
import { PrnConfirmAcceptPage } from '../pages/prn-confirm-accept-page.js'
import { PrnChooseYearPage } from '../pages/prn-choose-year-page.js'
import { CsocAboutPage } from '../pages/csoc-about-page.js'
import { CsocSubmissionPage } from '../pages/csoc-submission-page.js'
import { CsocCertificateHubPage } from '../pages/csoc-certificate-hub-page.js'
import { CsocConfirmationPage } from '../pages/csoc-confirmation-page.js'
import { CsocViewPage } from '../pages/csoc-view-page.js'

export const test = base.extend({
  page: async ({ page, baseURL }, use, testInfo) => {
    const target = new URL(baseURL)
    logJourneyStart(testInfo)
    logJourney(testInfo, `Target: ${target.origin}${target.pathname}`)

    const logNavigation = (frame) => {
      if (frame !== page.mainFrame()) return
      const url = new URL(frame.url())
      if (url.origin === target.origin) {
        logJourney(testInfo, `Page: ${url.pathname}`)
      }
    }

    page.on('framenavigated', logNavigation)
    try {
      await use(page)
    } finally {
      page.off('framenavigated', logNavigation)
      logJourney(testInfo, '=========== END ===========')
      process.stdout.write('\n\n')
    }
  },
  landingPage: async ({ page }, use) => {
    await use(new LandingPage(page))
  },
  chooseYearPage: async ({ page }, use) => {
    await use(new ChooseYearPage(page))
  },
  obligationsPage: async ({ page }, use) => {
    await use(new ObligationsPage(page))
  },
  complianceRecordPage: async ({ page }, use) => {
    await use(new ComplianceRecordPage(page))
  },
  previousYearPage: async ({ page }, use) => {
    await use(new PreviousYearPage(page))
  },
  materialCalculationPage: async ({ page }, use) => {
    await use(new MaterialCalculationPage(page))
  },
  prnsListPage: async ({ page }, use) => {
    await use(new PrnsListPage(page))
  },
  prnsCheckSelectionPage: async ({ page }, use) => {
    await use(new PrnsCheckSelectionPage(page))
  },
  prnsAcceptedSelectionPage: async ({ page }, use) => {
    await use(new PrnsAcceptedSelectionPage(page))
  },
  prnPage: async ({ page }, use) => {
    await use(new PrnPage(page))
  },
  prnConfirmRejectPage: async ({ page }, use) => {
    await use(new PrnConfirmRejectPage(page))
  },
  prnConfirmAcceptPage: async ({ page }, use) => {
    await use(new PrnConfirmAcceptPage(page))
  },
  prnChooseYearPage: async ({ page }, use) => {
    await use(new PrnChooseYearPage(page))
  },
  csocAboutPage: async ({ page }, use) => {
    await use(new CsocAboutPage(page))
  },
  csocSubmissionPage: async ({ page }, use) => {
    await use(new CsocSubmissionPage(page))
  },
  csocCertificateHubPage: async ({ page }, use) => {
    await use(new CsocCertificateHubPage(page))
  },
  csocConfirmationPage: async ({ page }, use) => {
    await use(new CsocConfirmationPage(page))
  },
  csocViewPage: async ({ page }, use) => {
    await use(new CsocViewPage(page))
  }
})

export { expect }
