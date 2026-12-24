import { expect, test } from '@playwright/test'
import { usesPackagingEntryPoint } from './journey-entry-point.js'
import { canSubmitDeclarations } from './journey-clock.js'

export const ANALYTICS_ACCEPT_BUTTON_NAME =
  /accept analytics cookies|derbyn cwcis dadansoddeg/i

export const PAGE_NOT_FOUND_HEADING =
  /page not found|heb ddod o hyd i['’]r dudalen/i

export const FEATURE_SHOW_MULTI_YEAR_OBLIGATIONS =
  'FEATURE_SHOW_MULTI_YEAR_OBLIGATIONS'
export const FEATURE_ANALYTICS = 'FEATURE_ANALYTICS'

export function skipUnlessEnabled(enabled, reason) {
  test.skip(!enabled, reason)
}

export function readBooleanEnv(name, env = process.env) {
  const value = env[name]
  if (value === undefined || value === '') {
    return undefined
  }

  return /^(true|1|yes)$/i.test(String(value).trim())
}

export function isFeatureFlagEnabled(name, env = process.env) {
  return readBooleanEnv(name, env) === true
}

export function skipUnlessFeatureFlagEnabled(name) {
  if (readBooleanEnv(name) === false) {
    skipUnlessEnabled(false, `${name} is false for this environment`)
  }
}

// Local and the shared Docker action seed the notes a journey needs, so a
// missing one fails there. Deployed targets are not guaranteed to have one,
// so the caller skips. Kept out of the test body for
// playwright/no-conditional-in-test.
export function expectSeededOnLocal(value, description, env = process.env) {
  if (env.ENVIRONMENT === 'local') {
    expect(
      value,
      `The local journey fixture must contain ${description}.`
    ).toBeDefined()
  }
}

export function skipUnlessAnalyticsEnabled() {
  skipUnlessFeatureFlagEnabled(FEATURE_ANALYTICS)
}

export function pageNotFoundHeading(page) {
  return page.getByRole('heading', { name: PAGE_NOT_FOUND_HEADING })
}

export const PRNS_LIST_HEADING = /accept or reject prns and perns/i

// The CDP hop from Packaging can arrive already signed in (the session carries across), so the PRNs list
// heading counts as a valid landing state alongside the sign-in form and the sign-in link.
export async function expectPrnsSignInOffered(page) {
  const notFound = pageNotFoundHeading(page)
  const email = page.getByLabel(/email/i)
  const signIn = page.getByRole('link', { name: /^sign in$/i })
  const alreadySignedIn = page.getByRole('heading', { name: PRNS_LIST_HEADING })

  await email
    .or(notFound)
    .or(signIn)
    .or(alreadySignedIn)
    .waitFor({ state: 'visible', timeout: 15_000 })

  if ((await signIn.isVisible()) && !(await email.isVisible())) {
    await signIn.click()
    await email.or(notFound).waitFor({ state: 'visible', timeout: 15_000 })
  }

  await expect(notFound, 'The PRNs page was not found').toBeHidden()
}

export async function expectPrnsListShown(prnsListPage) {
  const notFound = pageNotFoundHeading(prnsListPage.page)

  await prnsListPage.heading
    .or(notFound)
    .waitFor({ state: 'visible', timeout: 15_000 })
  await expect(notFound, 'The PRNs page was not found').toBeHidden()
}

export function usesMultiYearObligations() {
  return (
    usesPackagingEntryPoint() &&
    isFeatureFlagEnabled(FEATURE_SHOW_MULTI_YEAR_OBLIGATIONS)
  )
}

// The waste-obligations API runs on the real date and only takes a declaration
// for the current compliance year, so a time-shifted scenario in a later
// compliance year cannot submit one.
export function skipUnlessDeclarationsSubmittable() {
  skipUnlessEnabled(
    canSubmitDeclarations(),
    'JOURNEY_NOW is in a later compliance year than the waste-obligations API, which runs on the real date and rejects declarations for it'
  )
}
