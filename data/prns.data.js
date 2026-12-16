import {
  getComplianceYear,
  issueDateInComplianceYear
} from '../utils/journey-clock.js'

// Awaiting-acceptance PRNs seeded into the local stack's database before each DP and CSO
// multi-selection test, and removed afterwards. Read by scripts/seed-prns.mjs.
// They mirror the CI WireMock fixture in waste-obligations
// (compose/journey-tests/helpers/journey-prns.mjs), so both stacks list the same notes.

// The compliance year the specs use (getComplianceYear), so seeded PRNs match the year they select.
const COMPLIANCE_YEAR = String(getComplianceYear())

const FIXTURES = {
  dp: [
    {
      externalId: '0d2f531d-0213-494b-8c8b-4133051bd44f',
      reprocessorExporterAgency: 'Environment Agency',
      issuerNotes: 'Journey PRN list fixture',
      processToBeUsed: 'R3',
      decemberWaste: false,
      issuedByOrg: 'Journey Reprocessors Ltd',
      accreditationNumber: 'ACC123',
      isExport: false,
      prnNumber: 'PRN123',
      accreditationYear: COMPLIANCE_YEAR,
      obligationYear: COMPLIANCE_YEAR,
      issueDate: '2026-06-15T10:30:00Z',
      materialName: 'Aluminium',
      tonnage: 125
    },
    {
      externalId: '1f6b9a52-6a0e-4d53-9a4e-6c1f7c2d8e01',
      reprocessorExporterAgency: 'Environment Agency',
      issuerNotes: 'Journey PRN list fixture',
      processToBeUsed: 'R3',
      decemberWaste: false,
      issuedByOrg: 'Journey Reprocessors Ltd',
      accreditationNumber: 'ACC123',
      isExport: false,
      prnNumber: 'PRN124',
      accreditationYear: COMPLIANCE_YEAR,
      obligationYear: COMPLIANCE_YEAR,
      issueDate: '2026-06-10T09:00:00Z',
      materialName: 'Plastic',
      tonnage: 40
    },
    {
      externalId: '2a7c0b63-7b1f-4e64-8b5f-7d2a8d3e9f02',
      reprocessorExporterAgency: 'Environment Agency',
      issuerNotes: 'Journey PRN list fixture',
      processToBeUsed: 'R3',
      decemberWaste: false,
      issuedByOrg: 'Journey Reprocessors Ltd',
      accreditationNumber: 'ACC123',
      isExport: false,
      prnNumber: 'PRN125',
      accreditationYear: COMPLIANCE_YEAR,
      obligationYear: COMPLIANCE_YEAR,
      issueDate: '2026-05-20T11:15:00Z',
      materialName: 'Plastic',
      tonnage: 310
    },
    {
      externalId: '3b8d1c74-8c2a-4f75-9c6a-8e3b9e4fa003',
      reprocessorExporterAgency: 'Environment Agency',
      issuerNotes: 'Journey PRN list fixture',
      processToBeUsed: 'R3',
      decemberWaste: false,
      issuedByOrg: 'Journey Reprocessors Ltd',
      accreditationNumber: 'ACC123',
      isExport: false,
      prnNumber: 'PRN126',
      accreditationYear: COMPLIANCE_YEAR,
      obligationYear: COMPLIANCE_YEAR,
      issueDate: '2026-05-02T14:45:00Z',
      materialName: 'Glass Other',
      tonnage: 75
    },
    {
      externalId: '4c9e2d85-9d3b-4a86-8d7b-9f4cae5ab104',
      reprocessorExporterAgency: 'Environment Agency',
      issuerNotes: 'Journey PRN list fixture',
      processToBeUsed: 'R3',
      decemberWaste: false,
      issuedByOrg: 'Journey Reprocessors Ltd',
      accreditationNumber: 'ACC123',
      isExport: false,
      prnNumber: 'PRN127',
      accreditationYear: COMPLIANCE_YEAR,
      obligationYear: COMPLIANCE_YEAR,
      issueDate: '2026-04-18T08:20:00Z',
      materialName: 'Steel',
      tonnage: 510
    },
    {
      externalId: '5daf3e96-ae4c-4b97-9e8c-a05dbf6bc205',
      reprocessorExporterAgency: 'Environment Agency',
      issuerNotes: 'Journey PRN list fixture',
      processToBeUsed: 'R3',
      decemberWaste: false,
      issuedByOrg: 'Journey Reprocessors Ltd',
      accreditationNumber: 'ACC123',
      isExport: false,
      prnNumber: 'PRN128',
      accreditationYear: COMPLIANCE_YEAR,
      obligationYear: COMPLIANCE_YEAR,
      issueDate: '2026-03-30T16:05:00Z',
      materialName: 'Paper/board',
      tonnage: 15
    },
    {
      externalId: '6eb04fa7-bf5d-4ca8-8f9d-b16ec07cd306',
      reprocessorExporterAgency: 'Environment Agency',
      issuerNotes: 'Journey PRN list fixture',
      processToBeUsed: 'R3',
      decemberWaste: false,
      issuedByOrg: 'Journey Reprocessors Ltd',
      accreditationNumber: 'ACC123',
      isExport: false,
      prnNumber: 'PRN129',
      accreditationYear: COMPLIANCE_YEAR,
      obligationYear: COMPLIANCE_YEAR,
      issueDate: '2026-03-05T12:40:00Z',
      materialName: 'Glass Re-melt',
      tonnage: 220
    },
    {
      externalId: '7fc150b8-c06e-4db9-9a0e-c27fd18de407',
      reprocessorExporterAgency: 'Environment Agency',
      issuerNotes: 'Journey PRN list fixture',
      processToBeUsed: 'R3',
      decemberWaste: false,
      issuedByOrg: 'Journey Reprocessors Ltd',
      accreditationNumber: 'ACC123',
      isExport: false,
      prnNumber: 'PRN130',
      accreditationYear: COMPLIANCE_YEAR,
      obligationYear: COMPLIANCE_YEAR,
      issueDate: '2026-02-12T10:10:00Z',
      materialName: 'Aluminium',
      tonnage: 90
    },
    {
      externalId: '8ad261c9-d1a0-4e1a-8b1f-d38fe29fe508',
      reprocessorExporterAgency: 'Environment Agency',
      issuerNotes: 'Journey PRN list fixture',
      processToBeUsed: 'R3',
      decemberWaste: false,
      issuedByOrg: 'Journey Reprocessors Ltd',
      accreditationNumber: 'ACC123',
      isExport: false,
      prnNumber: 'PRN132',
      accreditationYear: COMPLIANCE_YEAR,
      obligationYear: COMPLIANCE_YEAR,
      issueDate: '2026-04-02T13:00:00Z',
      materialName: 'Fibre',
      tonnage: 35
    }
  ],
  cso: [
    {
      externalId: '6a1e3c2b-7f4d-4e8a-9b5c-2d7f1a0e4c93',
      reprocessorExporterAgency: 'Environment Agency',
      issuerNotes: 'Journey PRN list fixture',
      processToBeUsed: 'R3',
      decemberWaste: false,
      issuedByOrg: 'Journey Reprocessors Ltd',
      accreditationNumber: 'ACC123',
      isExport: false,
      prnNumber: 'PRN456',
      accreditationYear: COMPLIANCE_YEAR,
      obligationYear: COMPLIANCE_YEAR,
      issueDate: '2026-06-15T10:30:00Z',
      materialName: 'Aluminium',
      tonnage: 125
    },
    {
      externalId: '9be372da-e280-4fd1-bc20-e491f30af629',
      reprocessorExporterAgency: 'Environment Agency',
      issuerNotes: 'Journey PRN list fixture',
      processToBeUsed: 'R3',
      decemberWaste: false,
      issuedByOrg: 'Journey Reprocessors Ltd',
      accreditationNumber: 'ACC123',
      isExport: true,
      prnNumber: 'PERN458',
      accreditationYear: COMPLIANCE_YEAR,
      obligationYear: COMPLIANCE_YEAR,
      issueDate: '2026-04-01T09:30:00Z',
      materialName: 'Aluminium',
      tonnage: 15
    },
    {
      externalId: '9b3d6e1a-4c2f-4d8b-a7e5-1f0c2b3a4d59',
      reprocessorExporterAgency: 'Environment Agency',
      issuerNotes: 'Journey PRN list fixture',
      processToBeUsed: 'R3',
      decemberWaste: false,
      issuedByOrg: 'Journey Reprocessors Ltd',
      accreditationNumber: 'ACC123',
      isExport: false,
      prnNumber: 'PRN459',
      accreditationYear: COMPLIANCE_YEAR,
      obligationYear: COMPLIANCE_YEAR,
      issueDate: '2026-05-11T09:00:00Z',
      materialName: 'Paper/board',
      tonnage: 15
    },
    {
      externalId: 'a4c7e2f9-5d3b-4e1a-b8f6-2a1d3c4b5e60',
      reprocessorExporterAgency: 'Environment Agency',
      issuerNotes: 'Journey PRN list fixture',
      processToBeUsed: 'R3',
      decemberWaste: false,
      issuedByOrg: 'Journey Reprocessors Ltd',
      accreditationNumber: 'ACC123',
      isExport: false,
      prnNumber: 'PRN460',
      accreditationYear: COMPLIANCE_YEAR,
      obligationYear: COMPLIANCE_YEAR,
      issueDate: '2026-04-22T11:30:00Z',
      materialName: 'Fibre',
      tonnage: 35
    },
    {
      externalId: 'b5d8f3a0-6e4c-4f2b-89a7-3b2e4d5c6f61',
      reprocessorExporterAgency: 'Environment Agency',
      issuerNotes: 'Journey PRN list fixture',
      processToBeUsed: 'R3',
      decemberWaste: false,
      issuedByOrg: 'Journey Reprocessors Ltd',
      accreditationNumber: 'ACC123',
      isExport: false,
      prnNumber: 'PRN461',
      accreditationYear: COMPLIANCE_YEAR,
      obligationYear: COMPLIANCE_YEAR,
      issueDate: '2026-04-09T14:15:00Z',
      materialName: 'Glass Other',
      tonnage: 75
    },
    {
      externalId: 'c6e9a4b1-7f5d-4a3c-9ab8-4c3f5e6d7a62',
      reprocessorExporterAgency: 'Environment Agency',
      issuerNotes: 'Journey PRN list fixture',
      processToBeUsed: 'R3',
      decemberWaste: false,
      issuedByOrg: 'Journey Reprocessors Ltd',
      accreditationNumber: 'ACC123',
      isExport: false,
      prnNumber: 'PRN462',
      accreditationYear: COMPLIANCE_YEAR,
      obligationYear: COMPLIANCE_YEAR,
      issueDate: '2026-03-18T08:45:00Z',
      materialName: 'Glass Re-melt',
      tonnage: 220
    }
  ]
}

// Each issueDate above is a date in the 2026 reference window; the seeded note
// is issued at the matching point of the current compliance year, never after now.
export const PRNS = Object.fromEntries(
  Object.entries(FIXTURES).map(([account, prns]) => [
    account,
    prns.map((prn) => ({
      ...prn,
      issueDate: issueDateInComplianceYear(prn.issueDate)
    }))
  ])
)

// The notes each account's accept journey (MO-471) selects and accepts: paper
// and fibre (one tile), and the two glass materials (a tile each); the compliance
// scheme's glass re-melt is swapped for an aluminium PERN to cover PERNs. The CI
// WireMock status-update stub expects exactly these notes.
export const ACCEPT_JOURNEY_PRN_NUMBERS = Object.freeze({
  dp: Object.freeze(['PRN128', 'PRN132', 'PRN126', 'PRN129']),
  cso: Object.freeze(['PRN459', 'PRN460', 'PRN461', 'PERN458'])
})

// The seeded note each account's reject journey rejects. None is one the accept
// journey selects, so the two journeys never change the same note.
export const REJECT_JOURNEY_PRN_NUMBERS = Object.freeze({
  dp: 'PRN123',
  cso: 'PRN456'
})

// December waste notes for the year-filter journeys (MO-687), seeded and removed by those specs only so the
// other PRN journeys keep their lists. A note issued in December of its obligation year can be accepted into that
// year or the next, depending on the date; the list and the obligations count must agree on both.
const PREVIOUS_COMPLIANCE_YEAR = String(Number(COMPLIANCE_YEAR) - 1)

const decemberWastePrn = (prnNumber, obligationYear, materialName) => ({
  reprocessorExporterAgency: 'Environment Agency',
  issuerNotes: 'Journey December waste fixture',
  processToBeUsed: 'R3',
  decemberWaste: true,
  issuedByOrg: 'Journey Reprocessors Ltd',
  accreditationNumber: 'ACC123',
  isExport: false,
  prnNumber,
  accreditationYear: obligationYear,
  obligationYear,
  issueDate: `${obligationYear}-12-10T10:00:00Z`,
  materialName,
  tonnage: 100
})

export const YEAR_FILTER_PRNS = {
  dp: [
    decemberWastePrn('PRN870', COMPLIANCE_YEAR, 'Steel'),
    decemberWastePrn('PRN871', PREVIOUS_COMPLIANCE_YEAR, 'Steel')
  ],
  cso: [
    decemberWastePrn('PRN872', COMPLIANCE_YEAR, 'Steel'),
    decemberWastePrn('PRN873', PREVIOUS_COMPLIANCE_YEAR, 'Steel')
  ]
}

// One rejected note per account for the rejected-view and PDF journeys, seeded and removed by those specs only so
// the other PRN journeys keep their lists. The compliance scheme's is a PERN, so both note types are covered.
const rejectedNote = (prnNumber, isExport, materialName) => ({
  status: 'rejected',
  reprocessorExporterAgency: 'Environment Agency',
  issuerNotes: 'Journey rejected note fixture',
  processToBeUsed: 'R3',
  decemberWaste: false,
  issuedByOrg: 'Journey Reprocessors Ltd',
  accreditationNumber: 'ACC123',
  isExport,
  prnNumber,
  accreditationYear: COMPLIANCE_YEAR,
  obligationYear: COMPLIANCE_YEAR,
  issueDate: issueDateInComplianceYear('2026-04-01T09:30:00Z'),
  materialName,
  tonnage: 40
})

export const REJECTED_PRNS = {
  dp: [rejectedNote('PRN880', false, 'Plastic')],
  cso: [rejectedNote('PERN881', true, 'Aluminium')]
}

// One note per account awaiting acceptance in last year, whose 31 January deadline has passed: it can go into no
// year, so it cannot be accepted or rejected. Seeded and removed by the expired-note journey only. The compliance
// scheme's is a PERN, so both note types are covered.
const expiredNote = (prnNumber, isExport, materialName) => ({
  reprocessorExporterAgency: 'Environment Agency',
  issuerNotes: 'Journey expired note fixture',
  processToBeUsed: 'R3',
  decemberWaste: false,
  issuedByOrg: 'Journey Reprocessors Ltd',
  accreditationNumber: 'ACC123',
  isExport,
  prnNumber,
  accreditationYear: PREVIOUS_COMPLIANCE_YEAR,
  obligationYear: PREVIOUS_COMPLIANCE_YEAR,
  issueDate: `${PREVIOUS_COMPLIANCE_YEAR}-06-10T10:00:00Z`,
  materialName,
  tonnage: 60
})

export const EXPIRED_PRNS = {
  dp: [expiredNote('PRN882', false, 'Plastic')],
  cso: [expiredNote('PERN883', true, 'Aluminium')]
}
