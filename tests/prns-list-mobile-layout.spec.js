import { test, expect } from '../fixtures/pages.fixture.js'
import { skipUnlessPrnsConfigured } from '../utils/environment-features.js'
import {
  openAuthenticatedCsoPrnsList,
  openAuthenticatedProducerPrnsList
} from '../utils/prns-list-navigation.js'
import { getJourneyYear } from '../utils/journey-year.js'

const YEAR = getJourneyYear()

const MOBILE = { width: 320, height: 800 }
const DESKTOP = { width: 1024, height: 800 }

// storageState for the compliance scheme comes from cso-auth.setup.js; the
// producer uses the default saved by the main auth setup.
const ACCOUNTS = [
  {
    label: 'Producer',
    openList: openAuthenticatedProducerPrnsList
  },
  {
    label: 'Compliance scheme',
    openList: openAuthenticatedCsoPrnsList,
    storageState: 'playwright/.auth/cso.json'
  }
]

// Elements outside the table's own scroll area whose right edge passes the
// viewport, so a user would have to scroll the page sideways to see them.
async function elementsBeyondViewport(page) {
  return page.evaluate(() => {
    const width = document.documentElement.clientWidth
    return [...document.querySelectorAll('body *')]
      .filter((element) => !element.closest('.app-table-scroll'))
      .filter((element) => element.getBoundingClientRect().right > width + 1)
      .map((element) => `${element.tagName.toLowerCase()}.${element.className}`)
  })
}

async function pageOverflow(page) {
  return page.evaluate(
    () =>
      document.documentElement.scrollWidth -
      document.documentElement.clientWidth
  )
}

async function tableScrollWidths(page) {
  const tableArea = page.getByRole('region', {
    name: 'A list of PRNs and PERNs to select from.'
  })
  await expect(tableArea).toBeVisible()
  return tableArea.evaluate((element) => ({
    clientWidth: element.clientWidth,
    scrollWidth: element.scrollWidth,
    overflowX: window.getComputedStyle(element).overflowX
  }))
}

for (const { label, openList, storageState } of ACCOUNTS) {
  test.describe(`${label} PRNs list layout`, () => {
    if (storageState) {
      test.use({ storageState })
    }

    test('on a 320px screen only the table scrolls sideways', async ({
      page,
      prnsListPage
    }) => {
      skipUnlessPrnsConfigured()
      await page.setViewportSize(MOBILE)

      await openList({ page, prnsListPage }, YEAR)

      await test.step('the table scrolls inside its own area', async () => {
        const { clientWidth, scrollWidth, overflowX } =
          await tableScrollWidths(page)
        expect(['auto', 'scroll']).toContain(overflowX)
        expect(scrollWidth).toBeGreaterThan(clientWidth)
      })

      await test.step('the checkboxes sit inside the scrolling area', async () => {
        const tableArea = page.getByRole('region', {
          name: 'A list of PRNs and PERNs to select from.'
        })
        await expect(tableArea.getByRole('checkbox')).not.toHaveCount(0)
      })

      await test.step('the page does not scroll sideways', async () => {
        expect(await pageOverflow(page)).toBeLessThanOrEqual(0)
      })

      await test.step('nothing outside the table passes the screen edge', async () => {
        expect(await elementsBeyondViewport(page)).toEqual([])
      })
    })

    test('on a desktop screen the table needs no sideways scroll', async ({
      page,
      prnsListPage
    }) => {
      skipUnlessPrnsConfigured()
      await page.setViewportSize(DESKTOP)

      await openList({ page, prnsListPage }, YEAR)

      const { clientWidth, scrollWidth } = await tableScrollWidths(page)
      expect(scrollWidth).toBeLessThanOrEqual(clientWidth)
      expect(await pageOverflow(page)).toBeLessThanOrEqual(0)
    })
  })
}
