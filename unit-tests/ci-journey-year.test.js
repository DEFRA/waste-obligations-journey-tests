import test from 'node:test'
import assert from 'node:assert/strict'
import { resolveCiJourneyYear } from '../utils/ci-journey-year.js'

test('uses the UK obligation year at the January deadline', () => {
  assert.equal(
    resolveCiJourneyYear({}, new Date('2027-01-31T23:59:59Z')),
    '2026'
  )
  assert.equal(
    resolveCiJourneyYear({}, new Date('2027-02-01T00:00:00Z')),
    '2027'
  )
})

test('uses either explicit year for both parts of the CI run', () => {
  assert.equal(resolveCiJourneyYear({ JOURNEY_YEAR: '2028' }), '2028')
  assert.equal(
    resolveCiJourneyYear({ JOURNEY_TEST_OBLIGATION_YEAR: '2029' }),
    '2029'
  )
  assert.equal(
    resolveCiJourneyYear({
      JOURNEY_YEAR: '2027',
      JOURNEY_TEST_OBLIGATION_YEAR: '2027'
    }),
    '2027'
  )
})

test('rejects invalid or conflicting overrides', () => {
  assert.throws(
    () => resolveCiJourneyYear({ JOURNEY_YEAR: '2027x' }),
    /four-digit/
  )
  assert.throws(
    () =>
      resolveCiJourneyYear({
        JOURNEY_YEAR: '2026',
        JOURNEY_TEST_OBLIGATION_YEAR: '2027'
      }),
    /must match/
  )
})
