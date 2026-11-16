// Field definitions for the member profile form (create and edit share them).
// `suggestions` are the values the member pages commonly show; any text is accepted.
export const memberFieldGroups = [
  ['Identity', [
    { name: 'memberNo', label: 'ID number', required: true, placeholder: '00-0000000-0', hint: 'Format 00-0000000-0' },
    { name: 'lastName', label: 'Last name', required: true, upper: true },
    { name: 'firstName', label: 'First name', required: true, upper: true },
    { name: 'middleName', label: 'Middle name', upper: true },
    { name: 'suffix', label: 'Suffix', upper: true, placeholder: 'JR., SR., III' },
    { name: 'sex', label: 'Sex', required: true, type: 'select', options: [{ value: '', label: 'Choose…' }, { value: 'MALE', label: 'Male' }, { value: 'FEMALE', label: 'Female' }] },
    { name: 'birthDate', label: 'Date of birth', type: 'date' },
  ]],
  ['Membership', [
    { name: 'idStatus', label: 'ID number status', required: true, upper: true, suggestions: ['ACTIVE', 'INACTIVE', 'CANCELLED'] },
    { name: 'membershipStatus', label: 'Membership status', upper: true, suggestions: ['PERMANENT', 'TEMPORARY'] },
    { name: 'membershipType', label: 'Membership type', upper: true, suggestions: ['EMPLOYEE', 'SELF-EMPLOYED', 'VOLUNTARY', 'OFW', 'NON-WORKING SPOUSE', 'HOUSEHOLD EMPLOYEE'] },
    { name: 'documentCompliance', label: 'Document compliance', upper: true, suggestions: ['APPLICATION THRU THE WEB', 'COMPLETE DOCUMENTS', 'PENDING DOCUMENTS'] },
    { name: 'idIssuedOn', label: 'Date of ID number issuance', type: 'date' },
    { name: 'priorRegistrant', label: 'Prior registrant', type: 'checkbox' },
  ]],
  ['Other details', [
    { name: 'claimFlagStatus', label: 'Claim flag status', upper: true, suggestions: ['NO FINAL/FUNERAL CLAIM'] },
    { name: 'coverageStatusChange', label: 'Change in coverage status', upper: true, suggestions: ['NO STATUS CHANGE'] },
    { name: 'transferredToNo', label: 'Transferred to (new ID number)', placeholder: '00-0000000-0' },
    { name: 'loanDisqualifiedOn', label: 'Date of loan disqualification', type: 'date' },
    { name: 'withdrawalReason', label: 'ID number withdrawal reason', upper: true },
    { name: 'recordLocation', label: 'Record location', upper: true },
  ]],
]

const names = memberFieldGroups.flatMap(([, fields]) => fields.map(f => f.name))

export const emptyMember = { ...Object.fromEntries(names.map(n => [n, ''])), idStatus: 'ACTIVE', priorRegistrant: false }

// API member -> form values (nulls become empty strings).
export const memberToForm = member => Object.fromEntries(names.map(n => [n, n === 'priorRegistrant' ? Boolean(member[n]) : member[n] ?? '']))

// Form values -> request body. Blank text is sent as "" and stored as empty by the server.
export const formToMember = values => Object.fromEntries(names.map(n => [n, values[n]]))

export const addressFields = [
  { name: 'street', label: 'House no., street, building', className: 'sm:col-span-2 xl:col-span-3' },
  { name: 'barangay', label: 'Barangay' }, { name: 'city', label: 'City / municipality' }, { name: 'province', label: 'Province' },
  { name: 'zip', label: 'ZIP code' }, { name: 'country', label: 'Country', hint: 'For foreign addresses' },
]

export const addressSlots = [
  ['localHome', 'Local home address'], ['localMailing', 'Local mailing address'],
  ['foreignHome', 'Foreign home address'], ['foreignMailing', 'Foreign mailing address'],
]

export const idCardFields = [
  { name: 'captureSite', label: 'Capture site', upper: true },
  { name: 'captureDate', label: 'Capture / enrollment date', type: 'date' },
  { name: 'cardSerial', label: 'Card serial / transaction number', upper: true },
  { name: 'cardType', label: 'Card type', upper: true, suggestions: ['MEMBER ID', 'UMID'] },
  { name: 'crn', label: 'CRN', placeholder: '0000-0000000-0' },
  { name: 'transactionStatus', label: 'Transaction status', upper: true, suggestions: ['ACTIVE CARD', 'INACTIVE CARD', 'FOR RELEASE'] },
]
