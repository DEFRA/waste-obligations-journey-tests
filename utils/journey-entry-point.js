import { requireEnv } from './env.js'

const ENTRY_POINTS = {
  packaging: {
    local: 'https://localhost:7084',
    dev: 'https://rwd-dev9.azure.defra.cloud',
    tst: 'https://rwd-tst1.azure.defra.cloud'
  },
  'waste-obligations': {
    local: 'https://localhost:8015',
    dev: 'https://waste-obligations.dev.cdp-int.defra.cloud',
    tst: 'https://waste-obligations.test.cdp-int.defra.cloud'
  }
}

export function getJourneyEntryPoint() {
  const entryPoint = process.env.JOURNEY_ENTRY_POINT || 'packaging'
  if (!Object.hasOwn(ENTRY_POINTS, entryPoint)) {
    throw new Error(
      `Unknown JOURNEY_ENTRY_POINT "${entryPoint}". Expected one of: ${Object.keys(ENTRY_POINTS).join(', ')}`
    )
  }
  return entryPoint
}

export function usesPackagingEntryPoint() {
  return getJourneyEntryPoint() === 'packaging'
}

export function getJourneyBaseUrl(defaultEnvironment = 'tst') {
  if (process.env.EPR_BASE_URL) {
    return process.env.EPR_BASE_URL
  }

  const environment = process.env.ENVIRONMENT || defaultEnvironment
  const entryPoint = getJourneyEntryPoint()
  return ENTRY_POINTS[entryPoint][environment] || ENTRY_POINTS[entryPoint].tst
}

function servicePath(path) {
  // Playwright resolves leading slashes from the origin, discarding baseURL's
  // pathname. Preserve the public routing prefix for direct service journeys.
  const prefix = usesPackagingEntryPoint()
    ? ''
    : new URL(getJourneyBaseUrl()).pathname.replace(/\/$/, '')
  return `${prefix}${path}`
}

// The CDP manage-obligations page for the compliance scheme, for `year`.
export function getCsoObligationsPath(year) {
  const schemeId = requireEnv('WASTE_OBLIGATION_CSO_ORG_ID')
  return servicePath(`/cso/${schemeId}/obligations?year=${year}`)
}

// The CDP manage-obligations page for the direct producer, for `year`.
export function getProducerObligationsPath(year) {
  const organisationId = requireEnv('WASTE_OBLIGATION_ORG_ID')
  return servicePath(`/producer/${organisationId}/obligations?year=${year}`)
}

export function getJourneyStartPath(account, year = new Date().getFullYear()) {
  if (usesPackagingEntryPoint()) {
    return '/report-data'
  }

  if (account === 'cso') {
    const schemeId = requireEnv('WASTE_OBLIGATION_CSO_ORG_ID')
    return servicePath(`/cso/${schemeId}/compliance/statement?year=${year}`)
  }

  if (account === 'dp') {
    const organisationId = requireEnv('WASTE_OBLIGATION_ORG_ID')
    return servicePath(
      `/producer/${organisationId}/compliance/certificate?year=${year}`
    )
  }

  throw new Error(`Unknown journey account "${account}". Expected dp or cso.`)
}

export function getPublicServicePath(path) {
  return servicePath(path.startsWith('/') ? path : `/${path}`)
}

function wasteObligationsFrontendUrl(pathname, search = '') {
  const url = new URL(getWasteObligationsFrontendBaseUrl())
  const prefix = url.pathname.replace(/\/$/, '')
  const path = pathname.startsWith('/') ? pathname : `/${pathname}`
  url.pathname = `${prefix}${path}`
  url.search = search
  url.hash = ''
  return url
}

// Public CDP frontend origin, including any reverse-proxy prefix. Packaging
// runs use WASTE_OBLIGATIONS_FRONTEND_BASE_URL because Playwright's baseURL is
// the Azure application.
export function getWasteObligationsFrontendBaseUrl() {
  const raw = usesPackagingEntryPoint()
    ? requireEnv('WASTE_OBLIGATIONS_FRONTEND_BASE_URL')
    : getJourneyBaseUrl()
  const url = new URL(raw)
  const pathname = url.pathname.replace(/\/+$/, '')

  return `${url.origin}${pathname}/`
}

const CSOC_ACTION_PATH = /\/compliance\/(certificate|statement)(\/|$)/

// Azure CSOC buttons must open the public CDP frontend/proxy. A private
// service hostname such as waste-obligations-frontend.dev.cdp-int.defra.cloud
// is not reachable from the journey browser.
export function describeCsocActionHref(href) {
  if (!href) {
    return 'CSOC action is missing an href to the CDP certificate or statement page'
  }

  let actual
  try {
    actual = new URL(href, getWasteObligationsFrontendBaseUrl())
  } catch {
    return `CSOC action href is not a valid URL: ${href}`
  }

  if (!CSOC_ACTION_PATH.test(actual.pathname)) {
    return `CSOC action href is not a CDP certificate or statement URL: ${href}`
  }

  if (!usesPackagingEntryPoint()) {
    return null
  }

  const expected = new URL(getWasteObligationsFrontendBaseUrl())
  const expectedPrefix = expected.pathname.replace(/\/$/, '')

  if (actual.origin !== expected.origin) {
    return `CSOC action href origin ${actual.origin} does not match the public CDP frontend ${expected.origin}`
  }

  if (
    expectedPrefix &&
    actual.pathname !== expectedPrefix &&
    !actual.pathname.startsWith(`${expectedPrefix}/`)
  ) {
    return `CSOC action href is missing the ${expectedPrefix} proxy prefix: ${href}`
  }

  return null
}

export function getPublicFrontendUrl(path, search = '') {
  const query = search.startsWith('?') ? search.slice(1) : search

  return wasteObligationsFrontendUrl(path, query).href
}

export function getJourneyViewPath(account, declarationId) {
  if (account === 'cso') {
    const schemeId = requireEnv('WASTE_OBLIGATION_CSO_ORG_ID')
    return servicePath(`/cso/${schemeId}/compliance/statement/${declarationId}`)
  }

  if (account === 'dp') {
    const organisationId = requireEnv('WASTE_OBLIGATION_ORG_ID')
    return servicePath(
      `/producer/${organisationId}/compliance/certificate/${declarationId}`
    )
  }

  throw new Error(`Unknown journey account "${account}". Expected dp or cso.`)
}

// The CDP frontend's per-account root: /producer/{organisationId} for a direct
// producer, /cso/{schemeId} for a compliance scheme.
function accountBasePath(account) {
  if (account === 'cso') {
    return `/cso/${requireEnv('WASTE_OBLIGATION_CSO_ORG_ID')}`
  }

  if (account === 'dp') {
    return `/producer/${requireEnv('WASTE_OBLIGATION_ORG_ID')}`
  }

  throw new Error(`Unknown journey account "${account}". Expected dp or cso.`)
}

// Omits ?year when year is undefined; the frontend then uses its default year.
function accountUrl(account, path, year) {
  return wasteObligationsFrontendUrl(
    `${accountBasePath(account)}${path}`,
    year === undefined
      ? ''
      : new URLSearchParams({ year: String(year) }).toString()
  )
}

// A single PRN page, for the producer or the compliance scheme. year is
// optional: the page shows the PRN's own year whatever ?year says.
export function getPrnUrl(account, prnId, year) {
  return accountUrl(account, `/prns/${prnId}`, year)
}

// The PRNs list for a year, for the producer or the compliance scheme.
export function getPrnsListUrl(account, year) {
  return accountUrl(account, '/prns', year)
}

// The obligations progress page for a year, for the producer or the
// compliance scheme.
export function getObligationsUrl(account, year) {
  return accountUrl(account, '/obligations', year)
}

// The CDP record page for 2025 and earlier, where the certificate or statement
// was not submitted in this service, for the producer or the compliance scheme.
export function getComplianceRecordUrl(account) {
  return accountUrl(account, '/obligations/compliance-record')
}

// The CDP Choose a year page, which leads on to that year's obligations page,
// for the producer or the compliance scheme.
export function getObligationsChooseYearUrl(account) {
  return accountUrl(account, '/obligations/choose-year')
}

// The CDP page for a year whose deadline has passed and which has a submitted
// certificate or statement of compliance, for the producer or the compliance
// scheme.
export function getPreviousYearUrl(account, year) {
  return accountUrl(account, '/obligations/previous-year', year)
}

// The page that explains how one material's obligation was calculated, for the
// producer or the compliance scheme. material is the page's slug ('aluminium',
// 'glass', 'paper', 'plastic', 'steel' or 'wood').
export function getObligationMaterialUrl(account, material, year) {
  return accountUrl(account, `/obligations/${material}`, year)
}

// The CDP PRNs destination is independent of any certificate navigation.
export function getProducerPrnsUrl(year) {
  return getPrnsListUrl('dp', year)
}

export function getCsoPrnsUrl(year) {
  const schemeId = requireEnv('WASTE_OBLIGATION_CSO_ORG_ID')

  return wasteObligationsFrontendUrl(
    `/cso/${schemeId}/prns`,
    new URLSearchParams({ year: String(year) }).toString()
  )
}
