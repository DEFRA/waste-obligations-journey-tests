import { test } from 'node:test'
import assert from 'node:assert/strict'
import { spokenNumber } from '../utils/spoken-number.js'

test('separates every letter and digit, as the frontend names a number', () => {
  assert.equal(spokenNumber('PRN001'), 'P R N 0 0 1')
  assert.equal(spokenNumber('PERN012'), 'P E R N 0 1 2')
})

test('keeps punctuation as its own item and does not double the spaces', () => {
  assert.equal(spokenNumber('ACC-0011'), 'A C C - 0 0 1 1')
  assert.equal(
    spokenNumber('MYDW-CS-PERN-STD'),
    'M Y D W - C S - P E R N - S T D'
  )
})

test('accepts a number given as a number', () => {
  assert.equal(spokenNumber(200001), '2 0 0 0 0 1')
})
