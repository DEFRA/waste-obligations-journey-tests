import { test } from 'node:test'
import assert from 'node:assert/strict'
import { countsTowardsText, noteMaterialText } from '../utils/prn-material.js'

const LONG_PAPER = 'Paper, board or fibre-based composite material'

test('names a note material as the frontend does', () => {
  assert.equal(noteMaterialText('Glass'), 'Glass other')
  assert.equal(noteMaterialText('GlassRemelt'), 'Glass re-melt')
  assert.equal(noteMaterialText('Fibre'), 'Fibre-based composite material')
  assert.equal(noteMaterialText('Aluminium'), 'Aluminium')
  assert.equal(noteMaterialText('Paper'), LONG_PAPER)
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
  const rowNames = apiNames.map(noteMaterialText)

  assert.deepEqual(
    rowNames,
    [...rowNames].sort((a, b) => a.localeCompare(b))
  )
})

test('materials with no name keep the API name', () => {
  assert.equal(noteMaterialText('Copper'), 'Copper')
})
