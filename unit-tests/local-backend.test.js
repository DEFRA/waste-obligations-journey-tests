import { test } from 'node:test'
import assert from 'node:assert/strict'
import { isLocalBackend } from '../utils/waste-obligations-api.js'

const withEnv = (environment, apiUrl, run) => {
  const { ENVIRONMENT, WASTE_OBLIGATIONS_API_BASE_URL } = process.env
  process.env.ENVIRONMENT = environment
  process.env.WASTE_OBLIGATIONS_API_BASE_URL = apiUrl
  try {
    run()
  } finally {
    Object.entries({ ENVIRONMENT, WASTE_OBLIGATIONS_API_BASE_URL }).forEach(
      ([name, value]) => {
        if (value === undefined) delete process.env[name]
        else process.env[name] = value
      }
    )
  }
}

test('a local run with no API override uses a local backend', () => {
  withEnv('local', '', () => assert.equal(isLocalBackend(), true))
})

test('a local API address or the CI stack service is a local backend', () => {
  for (const url of [
    'http://localhost:8007',
    'http://127.0.0.1:8007',
    'http://waste-obligations:8080/'
  ]) {
    withEnv('local', url, () => assert.equal(isLocalBackend(), true, url))
  }
})

test('a local run pointed at a deployed API is not a local backend', () => {
  for (const url of [
    'https://waste-obligations.api.dev.cdp-int.defra.cloud',
    'https://waste-obligations.test.cdp-int.defra.cloud',
    'https://localhost.example.com'
  ]) {
    withEnv('local', url, () => assert.equal(isLocalBackend(), false, url))
  }
})
