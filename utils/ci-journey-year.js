import { getComplianceYear } from './journey-clock.js'

// CI must use one year for the browser journeys and generated backend stubs.
export function resolveCiJourneyYear(env = process.env, now = new Date()) {
  const journeyYear = env.JOURNEY_YEAR || ''
  const stubYear = env.JOURNEY_TEST_OBLIGATION_YEAR || ''
  for (const year of [journeyYear, stubYear]) {
    if (year && !/^\d{4}$/.test(year)) {
      throw new TypeError(
        `Journey year must be a four-digit year, got "${year}"`
      )
    }
  }
  if (journeyYear && stubYear && journeyYear !== stubYear) {
    throw new Error('JOURNEY_YEAR and JOURNEY_TEST_OBLIGATION_YEAR must match')
  }
  return journeyYear || stubYear || String(getComplianceYear(now))
}
