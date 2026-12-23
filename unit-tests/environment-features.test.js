import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  ANALYTICS_ACCEPT_BUTTON_NAME,
  PAGE_NOT_FOUND_HEADING,
  expectSeededOnLocal,
  isFeatureFlagEnabled,
  readBooleanEnv
} from '../utils/environment-features.js'

test('analytics accept button name matches English and Welsh banner copy', () => {
  assert.match('Accept analytics cookies', ANALYTICS_ACCEPT_BUTTON_NAME)
  assert.match('Derbyn cwcis dadansoddeg', ANALYTICS_ACCEPT_BUTTON_NAME)
  assert.doesNotMatch('Reject analytics cookies', ANALYTICS_ACCEPT_BUTTON_NAME)
  assert.doesNotMatch('Gwrthod cwcis dadansoddeg', ANALYTICS_ACCEPT_BUTTON_NAME)
})

test('page not found heading matches English and Welsh 404 copy', () => {
  assert.match('Page not found', PAGE_NOT_FOUND_HEADING)
  assert.match('Heb ddod o hyd i’r dudalen', PAGE_NOT_FOUND_HEADING)
  assert.match("Heb ddod o hyd i'r dudalen", PAGE_NOT_FOUND_HEADING)
  assert.doesNotMatch('Accept or reject PRNs and PERNs', PAGE_NOT_FOUND_HEADING)
})

test('expectSeededOnLocal requires the note only on local', () => {
  expectSeededOnLocal(undefined, 'an accepted PRN', { ENVIRONMENT: 'dev' })
  assert.throws(() =>
    expectSeededOnLocal(undefined, 'an accepted PRN', { ENVIRONMENT: 'local' })
  )
  expectSeededOnLocal({ id: '1' }, 'an accepted PRN', { ENVIRONMENT: 'local' })
})

test('readBooleanEnv treats missing and blank values as unset', () => {
  assert.equal(readBooleanEnv('FEATURE_ANALYTICS', {}), undefined)
  assert.equal(
    readBooleanEnv('FEATURE_ANALYTICS', { FEATURE_ANALYTICS: '' }),
    undefined
  )
})

test('isFeatureFlagEnabled is true only for an explicit true value', () => {
  assert.equal(
    isFeatureFlagEnabled('FEATURE_ANALYTICS', {
      FEATURE_ANALYTICS: 'true'
    }),
    true
  )
  assert.equal(
    isFeatureFlagEnabled('FEATURE_ANALYTICS', {
      FEATURE_ANALYTICS: 'false'
    }),
    false
  )
  assert.equal(isFeatureFlagEnabled('FEATURE_ANALYTICS', {}), false)
})

test('readBooleanEnv parses explicit true and false values', () => {
  assert.equal(
    readBooleanEnv('FEATURE_ANALYTICS', { FEATURE_ANALYTICS: 'true' }),
    true
  )
  assert.equal(
    readBooleanEnv('FEATURE_ANALYTICS', { FEATURE_ANALYTICS: 'TRUE' }),
    true
  )
  assert.equal(
    readBooleanEnv('FEATURE_ANALYTICS', { FEATURE_ANALYTICS: 'false' }),
    false
  )
})
