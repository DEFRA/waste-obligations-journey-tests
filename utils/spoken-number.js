// The hidden number in a "Remove from selection" button has every letter and digit separated ("PRN001" is
// "P R N 0 0 1"), so the button has to be found by that form. Links and checkboxes keep the number as written.
// Mirrors separateCharacters() in waste-obligations-frontend (src/config/nunjucks/filters/spoken-digits.js).
export function spokenNumber(number) {
  return String(number)
    .replaceAll(/[\p{L}\p{N}]/gu, ' $& ')
    .replaceAll(/\s+/g, ' ')
    .trim()
}
