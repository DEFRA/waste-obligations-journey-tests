import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  countsTowardsText,
  materialSortText,
  noteMaterialText,
  noteMaterialTexts
} from '../utils/prn-material.js'

const LONG_PAPER = 'Paper, board or fibre-based composite material'

test('names a note material as the frontend does', () => {
  assert.equal(noteMaterialText('Glass'), 'Glass other')
  assert.equal(noteMaterialText('GlassRemelt'), 'Glass re-melt')
  assert.equal(noteMaterialText('Fibre'), 'Fibre-based composite material')
  assert.equal(noteMaterialText('Aluminium'), 'Aluminium')
})

test('names paper by whether it was issued before the fibre launch', () => {
  assert.equal(noteMaterialText('Paper', '2026-04-12T23:59:59Z'), LONG_PAPER)
  assert.equal(
    noteMaterialText('Paper', '2026-04-13T00:00:00Z'),
    'Paper or board'
  )
  assert.deepEqual(noteMaterialTexts('Paper'), [LONG_PAPER, 'Paper or board'])
  assert.deepEqual(noteMaterialTexts('Steel'), ['Steel'])
})

test('refuses to name a paper note with no usable issue date', () => {
  for (const issuedAt of [undefined, '', 'not a date']) {
    assert.throws(
      () => noteMaterialText('Paper', issuedAt),
      /needs an issue date/
    )
  }
})

test('names what paper and fibre count towards alike, in lower case', () => {
  assert.equal(countsTowardsText('Paper'), LONG_PAPER.toLowerCase())
  assert.equal(countsTowardsText('Fibre'), LONG_PAPER.toLowerCase())
  assert.equal(countsTowardsText('GlassRemelt'), 'glass re-melt')
})

test('row names read in the same order as the API names', () => {
  const apiNames = [
    'Aluminium',
    'Fibre',
    'Glass',
    'GlassRemelt',
    'Paper',
    'Plastic',
    'Steel',
    'Wood'
  ]
  const rowNames = apiNames.flatMap(noteMaterialTexts).map(materialSortText)

  assert.deepEqual(
    rowNames,
    [...rowNames].sort((a, b) => a.localeCompare(b))
  )
})

test('materials with no name keep the API name', () => {
  assert.equal(noteMaterialText('Copper'), 'Copper')
})
