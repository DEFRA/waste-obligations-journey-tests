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

// How a note's own material is named (the PRNs list and the note's page), by
// API material name. These read in the same order as the API names, which the
// list's material sort uses.
const NOTE_MATERIAL_TEXT = Object.freeze({
  ...MATERIAL_FILTER_LABELS,
  Fibre: 'Fibre-based composite material'
})

// A material with no name is shown as the API names it.
export function noteMaterialText(material) {
  return NOTE_MATERIAL_TEXT[material] ?? material
}

// What a note counts towards, as the accept pages name it inside a sentence.
export function countsTowardsText(material) {
  const counted = material === 'Fibre' ? 'Paper' : material

  return (MATERIAL_FILTER_LABELS[counted] ?? material).toLowerCase()
}
