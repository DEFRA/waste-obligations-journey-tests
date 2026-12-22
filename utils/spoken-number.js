// MO-901: the frontend hides each visible PRN, PERN and accreditation number from assistive technology and exposes
// a copy with every letter and digit separated, so the accessible name of a link, checkbox or button that holds a
// number is the separated form ("PRN001" is named "P R N 0 0 1"). Role lookups by name have to use that form.
// Mirrors separateCharacters() in waste-obligations-frontend (src/config/nunjucks/filters/spoken-digits.js).
export function spokenNumber(number) {
  return String(number)
    .replaceAll(/[\p{L}\p{N}]/gu, ' $& ')
    .replaceAll(/\s+/g, ' ')
    .trim()
}
