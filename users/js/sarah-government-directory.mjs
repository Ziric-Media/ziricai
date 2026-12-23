/**
 * ST-UX-03 — South Africa government directory (seed v1; verify programmes before submit).
 * Data-only — update without app release via future API sync.
 */

export const GOV_ASSIST_OPTIONS = [
  { id: 'explain', label: 'Explain requirements' },
  { id: 'eligibility', label: 'Check my eligibility' },
  { id: 'documents', label: 'Prepare my documents' },
  { id: 'complete', label: 'Help complete the application' },
  { id: 'submit', label: 'Help submit via official channel' },
];

/** @type {{ id: string, name: string, services: string[] }[]} */
export const GOV_DEPARTMENTS = [
  {
    id: 'dha',
    name: 'Department of Home Affairs',
    services: [
      'Smart ID',
      'ID replacement',
      'Passport',
      'Birth certificate',
      'Marriage certificate',
      'Citizenship',
      'Book Home Affairs appointment',
    ],
  },
  {
    id: 'dot',
    name: 'Department of Transport',
    services: ['Driving licence', "Learner's licence", 'Vehicle licensing', 'Traffic fines'],
  },
  {
    id: 'sars',
    name: 'South African Revenue Service (SARS)',
    services: ['Tax registration', 'Income tax return', 'Tax clearance', 'PAYE / VAT'],
  },
  {
    id: 'del',
    name: 'Department of Employment and Labour',
    services: ['UIF', 'CCMA referral', 'COIDA / Compensation Fund', 'Employment equity'],
  },
  {
    id: 'dsd',
    name: 'Department of Social Development',
    services: ['Social grants', 'SASSA referral', 'Child support enquiry'],
  },
  {
    id: 'dhs',
    name: 'Department of Human Settlements',
    services: ['Housing subsidy', 'Housing waiting list', 'Provincial housing referral'],
  },
  {
    id: 'dhrt',
    name: 'Department of Higher Education and Training',
    services: ['TVET admissions', 'Higher education enquiry'],
  },
  {
    id: 'dbe',
    name: 'Department of Basic Education',
    services: ['School registration', 'Teaching programme enquiry'],
  },
  {
    id: 'nsfas',
    name: 'NSFAS',
    services: ['Student financial aid application', 'NSFAS status check'],
  },
  {
    id: 'funza',
    name: 'Funza Lushaka',
    services: ['Teaching bursary application'],
  },
  {
    id: 'nsf',
    name: 'National Skills Fund',
    services: ['Skills programme', 'Bursary enquiry'],
  },
  {
    id: 'nrf',
    name: 'National Research Foundation',
    services: ['Research funding', 'Postgraduate support'],
  },
  {
    id: 'dsbd',
    name: 'Department of Small Business Development (DSBD)',
    services: ['MSME support', 'Co-operative Development Support', 'Youth Challenge Fund enquiry'],
  },
  {
    id: 'sedfa',
    name: 'Small Enterprise Development and Finance Agency (SEDFA)',
    services: ['OneSEDFA funding application', 'Enterprise finance enquiry'],
  },
  {
    id: 'nyda',
    name: 'National Youth Development Agency (NYDA)',
    services: ['Youth enterprise grant', 'Business development support'],
  },
  {
    id: 'dtic',
    name: 'Department of Trade, Industry and Competition (the dtic)',
    services: ['Industrial incentives', 'Business support programmes'],
  },
  {
    id: 'idc',
    name: 'Industrial Development Corporation (IDC)',
    services: ['Business finance application'],
  },
  {
    id: 'tia',
    name: 'Technology Innovation Agency (TIA)',
    services: ['Innovation funding enquiry'],
  },
  {
    id: 'dffe',
    name: 'Department of Forestry, Fisheries and the Environment',
    services: ['Environmental permits', 'Fisheries licences'],
  },
  {
    id: 'dsti',
    name: 'Department of Science, Technology and Innovation',
    services: ['Research and innovation programmes'],
  },
  {
    id: 'dsac',
    name: 'Department of Sport, Arts and Culture',
    services: ['Arts funding', 'National Arts Council referral'],
  },
  {
    id: 'nac',
    name: 'National Arts Council',
    services: ['Arts project funding'],
  },
  {
    id: 'dt',
    name: 'Department of Tourism',
    services: ['Tourism enterprise funding', 'Market access support'],
  },
  {
    id: 'dwyl',
    name: 'Department of Women, Youth and Persons with Disabilities',
    services: ['Targeted programme enquiry'],
  },
  {
    id: 'dmr',
    name: 'Department of Mineral and Petroleum Resources',
    services: ['Mining rights', 'Permit enquiry'],
  },
  {
    id: 'dws',
    name: 'Department of Water and Sanitation',
    services: ['Water use licence', 'Sanitation programme'],
  },
  {
    id: 'dag',
    name: 'Department of Agriculture',
    services: ['Farmer support', 'Agricultural grant enquiry'],
  },
  {
    id: 'municipal',
    name: 'Municipality / local government',
    services: ['Indigent support', 'Rates enquiry', 'Municipal housing', 'Permits'],
  },
  {
    id: 'other',
    name: 'Other — type organisation name',
    services: [],
  },
];

export function departmentById(id) {
  return currentGovDepartments().find((d) => d.id === id) || null;
}

/** @type {Record<string, { id: string, name: string, services: string[] }[]>} */
const GOV_BY_MARKET = {
  NG: [
    { id: 'nimc', name: 'NIMC', services: ['National ID', 'NIN enrolment', 'NIN retrieval'] },
    { id: 'frsc', name: 'FRSC', services: ["Driver's licence", 'Vehicle papers', 'Roadworthiness'] },
    { id: 'firs', name: 'FIRS', services: ['Tax registration', 'TIN', 'VAT'] },
    { id: 'nigeria-immigration', name: 'Nigeria Immigration', services: ['Passport', 'Visa', 'ECOWAS travel'] },
    { id: 'waec-ng', name: 'WAEC / NECO', services: ['Exam registration', 'Results', 'Certificates'] },
    { id: 'nysc', name: 'NYSC', services: ['Youth service registration', 'Call-up letter'] },
    { id: 'other', name: 'Other — type organisation name', services: [] },
  ],
  KE: [
    { id: 'ecitizen', name: 'eCitizen', services: ['ID', 'Passport', 'Business registration'] },
    { id: 'ntsa', name: 'NTSA', services: ['Driving licence', 'Logbook transfer'] },
    { id: 'kra', name: 'KRA', services: ['PIN', 'Tax filing', 'iTax'] },
    { id: 'helb', name: 'HELB', services: ['Student loans', 'Loan statement'] },
    { id: 'other', name: 'Other — type organisation name', services: [] },
  ],
  GB: [
    { id: 'govuk', name: 'GOV.UK', services: ['Passport', 'NHS services', 'Benefits'] },
    { id: 'dvla', name: 'DVLA', services: ['Driving licence', 'Vehicle tax', 'Log book'] },
    { id: 'hmrc', name: 'HMRC', services: ['Self assessment', 'PAYE', 'Tax account'] },
    { id: 'ucas', name: 'UCAS / Student Finance', services: ['University applications', 'Maintenance loan'] },
    { id: 'other', name: 'Other — type organisation name', services: [] },
  ],
  US: [
    { id: 'ssa', name: 'Social Security Administration', services: ['SSN', 'Medicare card'] },
    { id: 'dmv', name: 'DMV (your state)', services: ['Driver licence', 'Vehicle registration', 'Real ID'] },
    { id: 'irs', name: 'IRS', services: ['Federal tax return', 'EIN', 'Tax transcripts'] },
    { id: 'uscis', name: 'USCIS', services: ['Green card', 'Work permit', 'Citizenship'] },
    { id: 'other', name: 'Other — type organisation name', services: [] },
  ],
  AE: [
    { id: 'icp', name: 'ICP / UAE PASS', services: ['Emirates ID', 'Residence visa', 'Family book'] },
    { id: 'rta', name: 'RTA', services: ['Driving licence', 'Vehicle registration', 'Salik'] },
    { id: 'fta', name: 'Federal Tax Authority', services: ['VAT registration', 'Corporate tax'] },
    { id: 'other', name: 'Other — type organisation name', services: [] },
  ],
  IN: [
    { id: 'uidai', name: 'UIDAI / Aadhaar', services: ['Aadhaar update', 'e-KYC', 'Address change'] },
    { id: 'passport-india', name: 'Passport Seva', services: ['Passport application', 'Renewal'] },
    { id: 'income-tax', name: 'Income Tax India', services: ['ITR filing', 'PAN', 'TDS'] },
    { id: 'cbse', name: 'CBSE / state boards', services: ['Exam forms', 'Results', 'Marksheets'] },
    { id: 'other', name: 'Other — type organisation name', services: [] },
  ],
  SG: [
    { id: 'ica', name: 'ICA', services: ['NRIC', 'Passport', 'Work pass', 'PR application'] },
    { id: 'ltp', name: 'LTA', services: ['Driving licence', 'COE', 'Vehicle transfer'] },
    { id: 'iras', name: 'IRAS', services: ['Tax filing', 'GST registration'] },
    { id: 'other', name: 'Other — type organisation name', services: [] },
  ],
  MY: [
    { id: 'jpn', name: 'JPN', services: ['MyKad', 'Birth certificate', 'Marriage cert'] },
    { id: 'jpj', name: 'JPJ', services: ['Driving licence', 'Road tax'] },
    { id: 'lhdn', name: 'LHDN', services: ['Income tax', 'e-Filing'] },
    { id: 'other', name: 'Other — type organisation name', services: [] },
  ],
  AU: [
    { id: 'mygov-au', name: 'myGov', services: ['Medicare', 'Centrelink', 'ATO link'] },
    { id: 'ato', name: 'ATO', services: ['Tax return', 'TFN'] },
    { id: 'other', name: 'Other — type organisation name', services: [] },
  ],
};

export function consumerGovMarketCode() {
  try {
    const code = window.SarahLive?.getConsumerMarketCountryCode?.();
    if (code) return String(code).toUpperCase();
  } catch {
    /* ignore */
  }
  return 'ZA';
}

export function govDepartmentsForCountry(countryCode) {
  const c = String(countryCode || 'ZA').toUpperCase();
  if (c === 'ZA') return GOV_DEPARTMENTS;
  return GOV_BY_MARKET[c] || GOV_DEPARTMENTS;
}

export function currentGovDepartments() {
  return govDepartmentsForCountry(consumerGovMarketCode());
}

export function searchDepartments(query) {
  const base = currentGovDepartments();
  const q = String(query || '')
    .trim()
    .toLowerCase();
  if (!q) return base;
  return base.filter((d) => d.name.toLowerCase().includes(q) || d.id.includes(q));
}