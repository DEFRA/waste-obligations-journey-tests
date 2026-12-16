export const TEST_USER_NAME = 'Test User'

export const REGULATOR_EMAIL_DP =
  'packaging-producers@environment-agency.gov.uk'
export const REGULATOR_EMAIL_CSO = 'producer.responsibility@sepa.org.uk'

// The regulator the previous year page names for the test organisations: neither
// has a country set, so both have the Environment Agency.
export const PREVIOUS_YEAR_CONTACT_EMAIL =
  'packagingproducers@environment-agency.gov.uk'

export const EXPECTED_ORG_DP = {
  name: 'POP QUEST LTD',
  id: '100003',
  address:
    '2 Example Street, Riverside, Bristol, Somerset, BS1 5AH, United Kingdom',
  nameOnAccount: 'Direct Producer',
  regulator: 'Environment Agency'
}

export const EXPECTED_ORG_CSO = {
  complianceScheme: 'Trading Name',
  complianceSchemeOperator: 'Organisation Name',
  id: '100002',
  address: '',
  nameOnAccount: 'First name Last Name',
  regulator: 'Environment Agency'
}

export const DECLARATION_STATUS = Object.freeze({
  Submitted: 'Submitted',
  Accepted: 'Accepted',
  Cancelled: 'Cancelled'
})

// Keep aligned with waste-obligations-notifications cancellation templates.
export const CANCELLATION_REASONS = Object.freeze({
  NotSignedByCorrectPerson: 'Not signed by correct person',
  RecyclingObligationsChanged: 'Recycling obligations changed',
  ProducerCanMeetObligations: 'Producer can meet recycling obligations',
  SchemeCanMeetObligations: 'Compliance scheme can meet recycling obligations',
  ProducerRequested: 'Producer requested to cancel',
  SchemeRequested: 'Compliance scheme requested to cancel'
})
