// The frontend's name for what each material counts towards, by API material
// name: the PRNs list material filter, the accept pages and the confirmation.
export const MATERIAL_FILTER_LABELS = Object.freeze({
  Aluminium: 'Aluminium',
  Glass: 'Glass other',
  GlassRemelt: 'Glass re-melt',
  Paper: 'Paper, board or fibre-based composite material',
  Plastic: 'Plastic',
  Steel: 'Steel',
  Wood: 'Wood'
})

// Paper notes issued before fibre-based composite had notes of its own covered
// it too, and keep the longer name.
const FIBRE_LAUNCH = Date.parse('2026-04-13T00:00:00Z')

// How a note's own material is named (the PRNs list and the note's page), by
// API material name. Paper is named by its issue date. These read in the same
// order as the API names, which the list's material sort uses.
const NOTE_MATERIAL_TEXT = Object.freeze({
  ...MATERIAL_FILTER_LABELS,
  Fibre: 'Fibre-based composite material',
  Paper: 'Paper or board'
})

// A material with no name is shown as the API names it.
export function noteMaterialText(material, issuedAt) {
  if (material === 'Paper' && !(Date.parse(issuedAt) >= FIBRE_LAUNCH)) {
    return MATERIAL_FILTER_LABELS.Paper
  }

  return NOTE_MATERIAL_TEXT[material] ?? material
}

// Every name a note of this material can have, whenever it was issued.
export function noteMaterialTexts(material) {
  return [
    ...new Set([
      noteMaterialText(material),
      noteMaterialText(material, new Date(FIBRE_LAUNCH).toISOString())
    ])
  ]
}

// The list sorts by API material name, so the two paper names can come in
// either order. Compare a material sort with them read as one.
export function materialSortText(name) {
  return name === NOTE_MATERIAL_TEXT.Paper ? MATERIAL_FILTER_LABELS.Paper : name
}

// What a note counts towards, as the accept pages name it inside a sentence.
export function countsTowardsText(material) {
  const counted = material === 'Fibre' ? 'Paper' : material

  return (MATERIAL_FILTER_LABELS[counted] ?? material).toLowerCase()
}
