import { getComplianceYear, getJourneyNow } from './journey-clock.js'
import { REJECT_JOURNEY_PRN_NUMBERS } from '../data/prns.data.js'

// Each login opens one note type, so a run covers both the PRN and PERN wording.
export const PRN_ACCOUNTS = [
  {
    account: 'dp',
    label: 'DP',
    storageState: 'playwright/.auth/dp.json',
    prnType: 'PRN'
  },
  {
    account: 'cso',
    label: 'CSO',
    storageState: 'playwright/.auth/cso.json',
    prnType: 'PERN'
  }
]

// The backend marks PERNs with type 'PERN'; everything else is a PRN.
export function noteType(prn) {
  return prn.type === 'PERN' ? 'PERN' : 'PRN'
}

// A standard PRN in the current compliance year is always offered for
// multi-select. December waste depends on the Dec–Jan window, so it is never
// chosen here; the frontend unit tests own that rule.
export function findStandardSelectablePrn(prns, date = getJourneyNow()) {
  const complianceYear = getComplianceYear(date)
  return prns.find(
    (prn) =>
      prn.decemberWaste === false && prn.obligationYear === complianceYear
  )
}

// One standard selectable PRN for each of `materials` (API material names),
// keyed by material. A material with no such PRN is left out.
// A standard note of the account's type awaiting acceptance, other than the
// one the reject journey rejects.
export function findAwaitingNoteOfType(prns, account, prnType) {
  return findStandardSelectablePrn(
    prns.filter(
      (candidate) =>
        noteType(candidate) === prnType &&
        candidate.number !== REJECT_JOURNEY_PRN_NUMBERS[account]
    )
  )
}

export function findStandardSelectablePrnsByMaterial(
  prns,
  materials,
  date = new Date()
) {
  const found = {}

  for (const material of materials) {
    const prn = findStandardSelectablePrn(
      prns.filter((candidate) => candidate.material === material),
      date
    )

    if (prn) {
      found[material] = prn
    }
  }

  return found
}

// December waste's choice window: from 1 December of its year to 1 February
// the year after, in UTC (UK is GMT in both months).
const DECEMBER = 12
const NO_CHOICE_YEAR = 2025
const NO_CHOICE_UNTIL_YEAR = 2026

/**
 * Mirrors the frontends: the years a note can be accepted into at `now`.
 * Standard notes: their own year while it is the current compliance year.
 * December waste: its own year before the window, both years inside it, then
 * the next year while that is current. 2025 December waste never has a choice.
 *
 * @param {{ obligationYear?: number, decemberWaste?: boolean }} prn
 * @param {Date} [now]
 * @returns {number[]}
 */
export function resolveAcceptanceYears(prn, now = new Date()) {
  const prnYear = prn?.obligationYear
  const thisYear = getComplianceYear(now)

  if (!Number.isInteger(prnYear) || prnYear > thisYear) {
    return []
  }

  if (!prn.decemberWaste) {
    return prnYear === thisYear ? [prnYear] : []
  }

  if (prnYear === NO_CHOICE_YEAR && thisYear <= NO_CHOICE_UNTIL_YEAR) {
    return [thisYear]
  }

  const ms = now.getTime()
  const windowStart = Date.UTC(prnYear, DECEMBER - 1, 1)
  const windowEnd = Date.UTC(prnYear + 1, 1, 1)

  if (ms >= windowStart && ms < windowEnd) {
    return [prnYear, prnYear + 1]
  }

  if (prnYear === thisYear) {
    return [prnYear]
  }

  return prnYear + 1 === thisYear ? [thisYear] : []
}

// The first awaiting note the list for `year` should offer at `now`.
export function findPrnAcceptableInto(prns, year, now = new Date()) {
  return prns.find((prn) => resolveAcceptanceYears(prn, now).includes(year))
}

// A note awaiting acceptance that can go into no year any more: the deadline of
// every year it could go into has passed. A note with no year, or one for a
// year still to come, is not expired.
export function isExpiredNote(prn, now = getJourneyNow()) {
  return (
    prn?.status === 'AwaitingAcceptance' &&
    Number.isInteger(prn.obligationYear) &&
    prn.obligationYear <= getComplianceYear(now) &&
    resolveAcceptanceYears(prn, now).length === 0
  )
}
