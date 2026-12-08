import { faker } from '@faker-js/faker';
import {
    CardDef,
    EmployeePlan,
    FIELD_TYPES,
    FolderDef,
    PresetClient,
    SeedPreset,
    isoDaysAgo,
} from './types.js';
import {
    COMPLIANCE_SAFETY_FOLDER,
    HR_RECORDS_FOLDER,
    PERSONAL_INFO_FOLDER,
    generateSharedFieldValue,
    pickWeighted,
    skillForDept,
    statesList,
} from './shared.js';

const CLIENTS: PresetClient[] = [
    { id: 'acct-001', name: 'Apex Manufacturing', segment: 'Industrial', region: 'Midwest', programCode: 'APX' },
    { id: 'acct-002', name: 'Harborline Fulfillment', segment: 'Logistics', region: 'Southeast', programCode: 'HBF' },
    { id: 'acct-003', name: 'Crestview Medical Center', segment: 'Healthcare', region: 'Northeast', programCode: 'CMC' },
    { id: 'acct-004', name: 'Summit Convention Group', segment: 'Hospitality', region: 'West', programCode: 'SCG' },
    { id: 'acct-005', name: 'Vanguard Data Centers', segment: 'Technology', region: 'Southwest', programCode: 'VDC' },
    { id: 'acct-006', name: 'Metro Facilities Corp', segment: 'Facilities', region: 'Northeast', programCode: 'MFC' },
    { id: 'acct-007', name: 'Cascadia Retail Logistics', segment: 'Logistics', region: 'West', programCode: 'CRL' },
];

const DEPARTMENTS = [
    'Warehouse & Fulfillment',
    'Electrical & Trades',
    'Healthcare Staffing',
    'Event Operations',
    'IT Field Support',
    'Facility Maintenance',
    'Quality Assurance',
    'Safety & Compliance',
] as const;

const DEPT_TITLES: Record<string, string[]> = {
    'Warehouse & Fulfillment': ['Fulfillment Associate', 'Forklift Operator', 'Shift Lead', 'Warehouse Supervisor'],
    'Electrical & Trades': ['Apprentice Technician', 'Journeyman Electrician', 'Master Electrician', 'Trades Lead'],
    'Healthcare Staffing': ['Certified Nursing Assistant', 'LPN Specialist', 'Registered Nurse', 'Clinical Staffing Lead'],
    'Event Operations': ['Event Coordinator', 'AV & Stage Technician', 'Venue Operations Lead', 'Site Manager'],
    'IT Field Support': ['Field Support Tech I', 'Network Systems Tech', 'Senior Infrastructure Tech', 'IT Deployment Lead'],
    'Facility Maintenance': ['Maintenance Tech I', 'HVAC Specialist', 'Facilities Lead', 'Plant Operations Manager'],
    'Quality Assurance': ['QA Inspector', 'Senior QA Auditor', 'Quality Systems Lead'],
    'Safety & Compliance': ['Safety Coordinator', 'OSHA Compliance Specialist', 'Safety & Audit Manager'],
};

const DEPT_CALL_TYPES: Record<string, string[]> = {
    'Warehouse & Fulfillment': ['Peak Shift Coverage', 'Inventory Surge', 'Reach Truck Assignment'],
    'Electrical & Trades': ['Panel Upgrade Install', 'Commercial Wiring', 'Emergency Power Repair'],
    'Healthcare Staffing': ['ICU Shift Coverage', 'Outpatient Clinic Support', 'Medical Telemetry Shift'],
    'Event Operations': ['Convention Setup Crew', 'AV Production Support', 'VIP Venue Crowd Ops'],
    'IT Field Support': ['Rack & Cabling Rollout', 'Point-of-Sale Refresh', 'On-Site Network Cutover'],
    'Facility Maintenance': ['HVAC Preventative Service', 'Chiller & Boiler Repair', 'Preventive Shutdown'],
    'Quality Assurance': ['Line Quality Audit', 'ISO Pre-Inspection', 'Receiving QA Sweep'],
    'Safety & Compliance': ['OSHA Site Walkthrough', 'Compliance Readiness Audit', 'Safety Incident Review'],
};

const RESUME_FOLDER: FolderDef = {
    key: 'fld-resume',
    name: 'Resume & Experience',
    cards: [
        {
            key: 'crd-education',
            name: 'Education',
            fields: [
                { key: 'rs-degree', name: 'Highest Degree', type: FIELD_TYPES.DROPDOWN, options: ['High School', 'Trade Certificate', 'Associate', 'Bachelor', 'Master'] },
                { key: 'rs-school', name: 'Granting Institution', type: FIELD_TYPES.TEXT },
                { key: 'rs-grad-year', name: 'Graduation Year', type: FIELD_TYPES.NUMBER },
                { key: 'rs-major', name: 'Concentration / Trade', type: FIELD_TYPES.TEXT },
                { key: 'rs-gpa', name: 'GPA', type: FIELD_TYPES.NUMBER },
                { key: 'rs-honors', name: 'Honors / Distinctions', type: FIELD_TYPES.TEXT },
            ],
        },
        {
            key: 'crd-history',
            name: 'Staffing Track Record',
            fields: [
                { key: 'rs-years-field', name: 'Years in Field Staffing', type: FIELD_TYPES.NUMBER },
                { key: 'rs-years-lead', name: 'Years in Crew Supervision', type: FIELD_TYPES.NUMBER },
                { key: 'rs-prev-agencies', name: 'Prior Client Industries', type: FIELD_TYPES.TEXT },
                { key: 'rs-shift-prefs', name: 'Shift Availability', type: FIELD_TYPES.DROPDOWN, options: ['Day Shift', 'Swing Shift', 'Night Shift', 'Rotating / Flexible'] },
                { key: 'rs-max-crew', name: 'Largest Crew Supervised', type: FIELD_TYPES.NUMBER },
            ],
        },
        {
            key: 'crd-prior-employment',
            name: 'Prior Employment',
            fields: [
                { key: 'rs-prev-employer', name: 'Most Recent Prior Employer', type: FIELD_TYPES.TEXT },
                { key: 'rs-prev-title', name: 'Prior Title', type: FIELD_TYPES.TEXT },
                { key: 'rs-prev-tenure', name: 'Prior Tenure (years)', type: FIELD_TYPES.NUMBER },
                { key: 'rs-prev-reason', name: 'Reason for Departure', type: FIELD_TYPES.DROPDOWN, options: ['Career Growth', 'Relocation', 'End of Assignment', 'Better Schedule', 'Personal'] },
                { key: 'rs-references', name: 'References Verified', type: FIELD_TYPES.CHECKBOX },
            ],
        },
        {
            key: 'crd-skills',
            name: 'Operational Skills',
            fields: [
                { key: 'rs-skill-warehouse', name: 'Warehouse & Material Handling', type: FIELD_TYPES.DROPDOWN, options: ['Beginner', 'Proficient', 'Advanced', 'Expert'] },
                { key: 'rs-skill-electrical', name: 'Electrical & Mechanical Trades', type: FIELD_TYPES.DROPDOWN, options: ['Beginner', 'Proficient', 'Advanced', 'Expert'] },
                { key: 'rs-skill-clinical', name: 'Clinical Care & Triage', type: FIELD_TYPES.DROPDOWN, options: ['Beginner', 'Proficient', 'Advanced', 'Expert'] },
                { key: 'rs-skill-it', name: 'Network & Hardware Field Tech', type: FIELD_TYPES.DROPDOWN, options: ['Beginner', 'Proficient', 'Advanced', 'Expert'] },
                { key: 'rs-skill-spanish', name: 'Spanish Fluency', type: FIELD_TYPES.DROPDOWN, options: ['None', 'Conversational', 'Business', 'Native'] },
            ],
        },
        {
            key: 'crd-languages',
            name: 'Languages',
            fields: [
                { key: 'rs-lang-french', name: 'French Fluency', type: FIELD_TYPES.DROPDOWN, options: ['None', 'Conversational', 'Business', 'Native'] },
                { key: 'rs-lang-mandarin', name: 'Mandarin Fluency', type: FIELD_TYPES.DROPDOWN, options: ['None', 'Conversational', 'Business', 'Native'] },
                { key: 'rs-lang-asl', name: 'ASL Proficiency', type: FIELD_TYPES.DROPDOWN, options: ['None', 'Basic', 'Intermediate', 'Fluent'] },
                { key: 'rs-lang-other', name: 'Other Languages', type: FIELD_TYPES.TEXT },
            ],
        },
    ],
};

const CERTS_FOLDER: FolderDef = {
    key: 'fld-certs',
    name: 'Certifications & Licenses',
    cards: [
        {
            key: 'crd-trade-licenses',
            name: 'Safety & Trade Credentials',
            fields: [
                { key: 'cf-osha-level', name: 'OSHA Certification', type: FIELD_TYPES.DROPDOWN, options: ['None', 'OSHA-10', 'OSHA-30', 'OSHA-510'] },
                { key: 'cf-forklift', name: 'Forklift & Reach Truck Cert #', type: FIELD_TYPES.TEXT },
                { key: 'cf-elec-lic', name: 'State Electrical License #', type: FIELD_TYPES.TEXT },
                { key: 'cf-rn-lic', name: 'Healthcare License #', type: FIELD_TYPES.TEXT },
                { key: 'cf-cred-expiry', name: 'Earliest Credential Expiry', type: FIELD_TYPES.DATE, isCalculated: true },
            ],
        },
        {
            key: 'crd-designations',
            name: 'Technical Designations',
            fields: [
                { key: 'cf-bls-cpr', name: 'BLS / CPR Certified', type: FIELD_TYPES.CHECKBOX },
                { key: 'cf-comptia', name: 'CompTIA A+ / Network+', type: FIELD_TYPES.CHECKBOX },
                { key: 'cf-epa608', name: 'EPA 608 Universal HVAC', type: FIELD_TYPES.CHECKBOX },
                { key: 'cf-iso-auditor', name: 'ISO 9001 Lead Auditor', type: FIELD_TYPES.CHECKBOX },
            ],
        },
        {
            key: 'crd-training',
            name: 'Annual Compliance Training',
            fields: [
                { key: 'cf-train-safety', name: 'Workplace Safety Training Completed', type: FIELD_TYPES.DATE },
                { key: 'cf-train-privacy', name: 'Data Privacy & HIPAA Completed', type: FIELD_TYPES.DATE },
                { key: 'cf-train-ethics', name: 'Code of Conduct Recertification', type: FIELD_TYPES.DATE },
            ],
        },
    ],
};

const READINESS_FOLDER: FolderDef = {
    key: 'fld-readiness',
    name: 'Deployment Readiness',
    cards: [
        {
            key: 'crd-rapid-ready',
            name: 'Surge Shift Readiness',
            fields: [
                { key: 'rd-rapid-ready', name: 'Rapid Deployment Available', type: FIELD_TYPES.CHECKBOX },
                { key: 'rd-travel-radius', name: 'Max Travel Radius (mi)', type: FIELD_TYPES.NUMBER },
                { key: 'rd-ppe-kit', name: 'Site PPE Kit Issued', type: FIELD_TYPES.CHECKBOX },
                { key: 'rd-kit-inspected', name: 'Gear Inspected Date', type: FIELD_TYPES.DATE },
            ],
        },
        {
            key: 'crd-mobility',
            name: 'Site Access & Transit',
            fields: [
                { key: 'rd-mvr-status', name: 'MVR Status', type: FIELD_TYPES.DROPDOWN, options: ['Clear', 'Minor Violations', 'Major Violations', 'Suspended'] },
                { key: 'rd-mvr-checked', name: 'Last MVR Check', type: FIELD_TYPES.DATE },
                { key: 'rd-vehicle', name: 'Assigned Service Vehicle', type: FIELD_TYPES.TEXT },
            ],
        },
    ],
};

const DEPT_SPECIALIZATION_FOLDERS: Record<string, FolderDef> = {
    'Warehouse & Fulfillment': {
        key: 'fld-spec-whse',
        name: 'Warehouse & Fulfillment Specialization',
        cards: [
            {
                key: 'crd-spec-whse-equip',
                name: 'Material Handling',
                fields: [
                    { key: 'sp-wh-wms', name: 'WMS Platform Experience', type: FIELD_TYPES.DROPDOWN, options: ['Manhattan', 'SAP EWM', 'Blue Yonder', 'Oracle WMS'] },
                    { key: 'sp-wh-reach', name: 'Narrow-Aisle Reach Truck', type: FIELD_TYPES.CHECKBOX },
                    { key: 'sp-wh-rf', name: 'RF Scanner & Voice Pick', type: FIELD_TYPES.CHECKBOX },
                    { key: 'sp-wh-picks-hr', name: 'Avg Picks / Hour', type: FIELD_TYPES.NUMBER, isCalculated: true },
                ],
            },
        ],
    },
    'Electrical & Trades': {
        key: 'fld-spec-elec',
        name: 'Electrical & Trades Specialization',
        cards: [
            {
                key: 'crd-spec-elec-creds',
                name: 'Trade Authority',
                fields: [
                    { key: 'sp-el-voltage', name: 'Max Voltage Certified', type: FIELD_TYPES.DROPDOWN, options: ['120V/240V', '480V 3-Phase', 'Medium Voltage (>1kV)'] },
                    { key: 'sp-el-loto', name: 'Lockout / Tagout Lead', type: FIELD_TYPES.CHECKBOX },
                    { key: 'sp-el-arcflash', name: 'NFPA 70E Arc Flash Cert', type: FIELD_TYPES.CHECKBOX },
                    { key: 'sp-el-panel-hrs', name: 'Commercial Panel Hours', type: FIELD_TYPES.NUMBER },
                ],
            },
        ],
    },
    'Healthcare Staffing': {
        key: 'fld-spec-hc',
        name: 'Healthcare Staffing Specialization',
        cards: [
            {
                key: 'crd-spec-hc-clinical',
                name: 'Clinical Credentials',
                fields: [
                    { key: 'sp-hc-ward', name: 'Primary Clinical Unit', type: FIELD_TYPES.DROPDOWN, options: ['ICU / Critical Care', 'Telemetry', 'Outpatient Surgery', 'Rehab & Long-Term'] },
                    { key: 'sp-hc-ehr', name: 'EHR System Proficiency', type: FIELD_TYPES.DROPDOWN, options: ['Epic', 'Cerner', 'Meditech', 'Athenahealth'] },
                    { key: 'sp-hc-compact', name: 'Nurse Compact License', type: FIELD_TYPES.CHECKBOX },
                    { key: 'sp-hc-shifts-ytd', name: 'Completed Facility Shifts YTD', type: FIELD_TYPES.NUMBER, isIntegrated: true },
                ],
            },
        ],
    },
    'Event Operations': {
        key: 'fld-spec-evt',
        name: 'Event Operations Specialization',
        cards: [
            {
                key: 'crd-spec-evt-ops',
                name: 'Venue & Production',
                fields: [
                    { key: 'sp-ev-rigging', name: 'Stage Rigging & Truss Cert', type: FIELD_TYPES.CHECKBOX },
                    { key: 'sp-ev-av', name: 'Live Audio & Lighting Board', type: FIELD_TYPES.DROPDOWN, options: ['None', 'Basic', 'Proficient', 'Show Lead'] },
                    { key: 'sp-ev-crowd', name: 'Crowd Management Trained', type: FIELD_TYPES.CHECKBOX },
                    { key: 'sp-ev-shows-ytd', name: 'Events Staffed YTD', type: FIELD_TYPES.NUMBER, isIntegrated: true },
                ],
            },
        ],
    },
    'IT Field Support': {
        key: 'fld-spec-it',
        name: 'IT Field Support Specialization',
        cards: [
            {
                key: 'crd-spec-it-tech',
                name: 'Infrastructure & Field Rollout',
                fields: [
                    { key: 'sp-it-cabling', name: 'Cat6 / Fiber Termination', type: FIELD_TYPES.CHECKBOX },
                    { key: 'sp-it-switches', name: 'Cisco / Meraki Switch Config', type: FIELD_TYPES.CHECKBOX },
                    { key: 'sp-it-ticket', name: 'ServiceNow / Jira Dispatch', type: FIELD_TYPES.CHECKBOX },
                    { key: 'sp-it-tickets-mtd', name: 'Tickets Closed MTD', type: FIELD_TYPES.NUMBER, isIntegrated: true },
                ],
            },
        ],
    },
    'Facility Maintenance': {
        key: 'fld-spec-fac',
        name: 'Facility Maintenance Specialization',
        cards: [
            {
                key: 'crd-spec-fac-systems',
                name: 'Building Systems',
                fields: [
                    { key: 'sp-fm-hvac', name: 'Commercial HVAC Tonnage Tier', type: FIELD_TYPES.DROPDOWN, options: ['Light (<10T)', 'Commercial (10-50T)', 'Chiller Plant (>50T)'] },
                    { key: 'sp-fm-bms', name: 'BMS / Controls (Tridium)', type: FIELD_TYPES.CHECKBOX },
                    { key: 'sp-fm-boiler', name: 'Low-Pressure Boiler License', type: FIELD_TYPES.CHECKBOX },
                    { key: 'sp-fm-pm-rate', name: 'PM Completion Rate (%)', type: FIELD_TYPES.NUMBER, isCalculated: true },
                ],
            },
        ],
    },
    'Quality Assurance': {
        key: 'fld-spec-qa',
        name: 'Quality Assurance Specialization',
        cards: [
            {
                key: 'crd-spec-qa-metrics',
                name: 'Inspection & Calibration',
                fields: [
                    { key: 'sp-qa-iso', name: 'ISO 9001 / Six Sigma Belt', type: FIELD_TYPES.DROPDOWN, options: ['None', 'Yellow Belt', 'Green Belt', 'Black Belt'] },
                    { key: 'sp-qa-calipers', name: 'Precision Metrology & CMM', type: FIELD_TYPES.CHECKBOX },
                    { key: 'sp-qa-defect-rate', name: 'Audit Catch Rate (%)', type: FIELD_TYPES.NUMBER, isCalculated: true },
                ],
            },
        ],
    },
    'Safety & Compliance': {
        key: 'fld-spec-safe',
        name: 'Safety & Compliance Specialization',
        cards: [
            {
                key: 'crd-spec-safe-scope',
                name: 'Audit Scope',
                fields: [
                    { key: 'sp-sf-states', name: 'Jurisdictions Covered (count)', type: FIELD_TYPES.NUMBER },
                    { key: 'sp-sf-hazmat', name: 'HAZWOPER 40-Hr Certified', type: FIELD_TYPES.CHECKBOX },
                    { key: 'sp-sf-audits-ytd', name: 'Site Audits Completed YTD', type: FIELD_TYPES.NUMBER, isIntegrated: true },
                ],
            },
        ],
    },
};

const COI_NOTES = [
    'No outside staffing or vendor conflicts reported. Annual attestation on file.',
    'Discloses family member employed at a client facility; assigned to alternate sites.',
    'Prior contractor badge returned cleanly; standard non-compete window satisfied.',
    'Serves as volunteer trade-school advisor; non-commercial relationship cleared.',
];

function buildClientFolder(client: PresetClient): FolderDef {
    const code = client.programCode;
    const baseCards: CardDef[] = [
        {
            key: `crd-${code}-program`,
            name: 'Account Setup',
            fields: [
                { key: `cl-${code}-tier`, name: `${code} Program Tier`, type: FIELD_TYPES.DROPDOWN, options: ['Tier 1 (Strategic)', 'Tier 2 (Preferred)', 'Tier 3 (Standard)'] },
                { key: `cl-${code}-effective`, name: `${code} Onboarding Date`, type: FIELD_TYPES.DATE },
                { key: `cl-${code}-sla`, name: `${code} Fill SLA Target (hrs)`, type: FIELD_TYPES.NUMBER },
                { key: `cl-${code}-coord`, name: `${code} Site Coordinator`, type: FIELD_TYPES.TEXT },
            ],
        },
        {
            key: `crd-${code}-perf`,
            name: 'Performance & Ratings',
            fields: [
                { key: `cl-${code}-csat`, name: `${code} Client CSAT`, type: FIELD_TYPES.NUMBER },
                { key: `cl-${code}-attendance`, name: `${code} On-Time Attendance (%)`, type: FIELD_TYPES.NUMBER },
                { key: `cl-${code}-grade`, name: `${code} Overall Client Grade`, type: FIELD_TYPES.DROPDOWN, options: ['A', 'B', 'C', 'D', 'F'] },
                { key: `cl-${code}-notes`, name: `${code} Account Manager Notes`, type: FIELD_TYPES.TEXT },
                { key: `cl-${code}-restricted`, name: `${code} Restricted Roles`, type: FIELD_TYPES.CHECKBOX },
            ],
        },
    ];

    let segCard: CardDef;
    switch (client.segment) {
        case 'Healthcare':
            segCard = {
                key: `crd-${code}-hc`,
                name: 'Hospital Compliance',
                fields: [
                    { key: `cl-${code}-hc-tb`, name: `${code} TB / Immunization Cleared`, type: FIELD_TYPES.CHECKBOX },
                    { key: `cl-${code}-hc-ehr`, name: `${code} Facility EHR Trained`, type: FIELD_TYPES.DROPDOWN, options: ['Epic', 'Cerner', 'Meditech'] },
                ],
            };
            break;
        case 'Technology':
            segCard = {
                key: `crd-${code}-tech`,
                name: 'Data Center Access',
                fields: [
                    { key: `cl-${code}-tech-badge`, name: `${code} Escort-Free Badge Tier`, type: FIELD_TYPES.DROPDOWN, options: ['Level 1', 'Level 2', 'Cage Cleared'] },
                    { key: `cl-${code}-tech-nda`, name: `${code} Facility NDA Signed`, type: FIELD_TYPES.CHECKBOX },
                ],
            };
            break;
        default:
            segCard = {
                key: `crd-${code}-site`,
                name: 'Site Requirements',
                fields: [
                    { key: `cl-${code}-site-badge`, name: `${code} Site Safety Orientation`, type: FIELD_TYPES.CHECKBOX },
                    { key: `cl-${code}-site-shift`, name: `${code} Approved Shift Window`, type: FIELD_TYPES.DROPDOWN, options: ['1st Shift', '2nd Shift', '3rd Shift', 'All Shifts'] },
                ],
            };
            break;
    }

    return {
        key: `fld-client-${client.id}`,
        name: `Account Program: ${client.name}`,
        cards: [...baseCards, segCard],
    };
}

function clientFitsDept(client: PresetClient, dept: string): boolean {
    if (dept === 'Healthcare Staffing') return client.segment === 'Healthcare';
    if (dept === 'IT Field Support') return client.segment === 'Technology' || client.segment === 'Logistics';
    if (dept === 'Event Operations') return client.segment === 'Hospitality' || client.segment === 'Facilities';
    if (dept === 'Warehouse & Fulfillment') return client.segment === 'Logistics' || client.segment === 'Industrial';
    return true;
}

function generateFieldValue(p: EmployeePlan, key: string): string | null {
    const shared = generateSharedFieldValue(p, key, DEPT_TITLES, 'Warehouse & Fulfillment', COI_NOTES);
    if (shared !== undefined) return shared;

    switch (key) {
        case 'rs-degree': return pickWeighted([
            { value: 'Trade Certificate', weight: 3 },
            { value: 'Associate', weight: 3 },
            { value: 'Bachelor', weight: 4 },
            { value: 'High School', weight: 2 },
        ]);
        case 'rs-school': return faker.company.name() + ' Technical Institute';
        case 'rs-grad-year': return String(new Date().getFullYear() - p.hireYearsAgo - faker.number.int({ min: 0, max: 4 }));
        case 'rs-major': return faker.helpers.arrayElement(['Industrial Operations', 'Electrical Engineering Tech', 'Nursing', 'Information Systems', 'Supply Chain', 'Occupational Safety']);
        case 'rs-gpa': return faker.number.float({ min: 2.6, max: 4.0, fractionDigits: 2 }).toString();
        case 'rs-honors': return faker.datatype.boolean({ probability: 0.25 }) ? faker.helpers.arrayElement(['Dean\'s List', 'With Distinction', 'Honors Graduate']) : null;
        case 'rs-years-field': return p.hireYearsAgo.toString();
        case 'rs-years-lead': return p.seniority === 'Lead' || p.seniority === 'Senior' ? Math.max(1, p.hireYearsAgo - 2).toString() : '0';
        case 'rs-prev-agencies': return faker.helpers.arrayElements(['Manufacturing', 'Distribution', 'Hospital Systems', 'Data Centers', 'Commercial Real Estate'], faker.number.int({ min: 1, max: 3 })).join(', ');
        case 'rs-shift-prefs': return faker.helpers.arrayElement(['Day Shift', 'Swing Shift', 'Night Shift', 'Rotating / Flexible']);
        case 'rs-max-crew': return p.seniority === 'Lead' ? faker.number.int({ min: 12, max: 45 }).toString() : faker.number.int({ min: 2, max: 10 }).toString();
        case 'rs-prev-employer': return faker.helpers.arrayElement(['Northstar Logistics', 'Beacon Industrial', 'Samaritan Health', 'Summit Venues', 'Keystone Electric', 'Vantage Facilities']);
        case 'rs-prev-title': return (DEPT_TITLES[p.department] || ['Associate'])[0];
        case 'rs-prev-tenure': return faker.number.int({ min: 1, max: 10 }).toString();
        case 'rs-prev-reason': return faker.helpers.arrayElement(['Career Growth', 'End of Assignment', 'Relocation', 'Better Schedule']);
        case 'rs-references': return faker.datatype.boolean({ probability: 0.85 }) ? 'true' : 'false';
        case 'rs-skill-warehouse': return skillForDept(p, ['Warehouse & Fulfillment', 'Quality Assurance']);
        case 'rs-skill-electrical': return skillForDept(p, ['Electrical & Trades', 'Facility Maintenance']);
        case 'rs-skill-clinical': return skillForDept(p, ['Healthcare Staffing', 'Safety & Compliance']);
        case 'rs-skill-it': return skillForDept(p, ['IT Field Support', 'Event Operations']);
        case 'rs-skill-spanish': return p.spanish;
        case 'rs-lang-french': return faker.datatype.boolean({ probability: 0.12 }) ? 'Conversational' : 'None';
        case 'rs-lang-mandarin': return faker.datatype.boolean({ probability: 0.08 }) ? 'Conversational' : 'None';
        case 'rs-lang-asl': return faker.datatype.boolean({ probability: 0.1 }) ? 'Basic' : 'None';
        case 'rs-lang-other': return faker.datatype.boolean({ probability: 0.12 }) ? faker.helpers.arrayElement(['Portuguese (Conversational)', 'Vietnamese (Native)', 'Tagalog (Native)']) : null;

        case 'cf-osha-level': return p.department === 'Safety & Compliance' || p.department === 'Electrical & Trades' ? 'OSHA-30' : pickWeighted([{ value: 'OSHA-10', weight: 5 }, { value: 'OSHA-30', weight: 2 }, { value: 'None', weight: 2 }]);
        case 'cf-forklift': return p.department === 'Warehouse & Fulfillment' ? `FLT-${p.state}-${faker.string.numeric(6)}` : null;
        case 'cf-elec-lic': return p.department === 'Electrical & Trades' ? `EL-${p.state}-${faker.string.numeric(6)}` : null;
        case 'cf-rn-lic': return p.department === 'Healthcare Staffing' ? `RN-${p.state}-${faker.string.numeric(6)}` : null;
        case 'cf-cred-expiry': return isoDaysAgo(-faker.number.int({ min: 45, max: 540 })).slice(0, 10);
        case 'cf-bls-cpr': return p.department === 'Healthcare Staffing' || p.department === 'Safety & Compliance' ? 'true' : (faker.datatype.boolean({ probability: 0.35 }) ? 'true' : 'false');
        case 'cf-comptia': return p.department === 'IT Field Support' ? 'true' : 'false';
        case 'cf-epa608': return p.department === 'Facility Maintenance' ? 'true' : 'false';
        case 'cf-iso-auditor': return p.department === 'Quality Assurance' && p.seniority !== 'Junior' ? 'true' : 'false';
        case 'cf-train-safety': return isoDaysAgo(faker.number.int({ min: 5, max: 350 })).slice(0, 10);
        case 'cf-train-privacy': return isoDaysAgo(faker.number.int({ min: 5, max: 350 })).slice(0, 10);
        case 'cf-train-ethics': return faker.datatype.boolean({ probability: 0.85 }) ? isoDaysAgo(faker.number.int({ min: 5, max: 350 })).slice(0, 10) : null;

        case 'rd-rapid-ready': return p.rapidReady ? 'true' : 'false';
        case 'rd-travel-radius': return p.rapidReady ? faker.number.int({ min: 50, max: 400 }).toString() : '25';
        case 'rd-ppe-kit': return p.rapidReady ? 'true' : 'false';
        case 'rd-kit-inspected': return p.rapidReady ? isoDaysAgo(faker.number.int({ min: 5, max: 180 })).slice(0, 10) : null;
        case 'rd-mvr-status': return pickWeighted([{ value: 'Clear', weight: 7 }, { value: 'Minor Violations', weight: 2 }, { value: 'Major Violations', weight: 1 }]);
        case 'rd-mvr-checked': return isoDaysAgo(faker.number.int({ min: 5, max: 320 })).slice(0, 10);
        case 'rd-vehicle': return p.department === 'IT Field Support' || p.department === 'Facility Maintenance' ? `${faker.vehicle.manufacturer()} ${faker.vehicle.model()}` : null;

        // Specialization
        case 'sp-wh-wms': return faker.helpers.arrayElement(['Manhattan', 'SAP EWM', 'Blue Yonder', 'Oracle WMS']);
        case 'sp-wh-reach': return faker.datatype.boolean({ probability: 0.7 }) ? 'true' : 'false';
        case 'sp-wh-rf': return 'true';
        case 'sp-wh-picks-hr': return faker.number.int({ min: 85, max: 210 }).toString();
        case 'sp-el-voltage': return p.seniority === 'Lead' ? 'Medium Voltage (>1kV)' : '480V 3-Phase';
        case 'sp-el-loto': return 'true';
        case 'sp-el-arcflash': return p.seniority !== 'Junior' ? 'true' : 'false';
        case 'sp-el-panel-hrs': return faker.number.int({ min: 400, max: 6500 }).toString();
        case 'sp-hc-ward': return faker.helpers.arrayElement(['ICU / Critical Care', 'Telemetry', 'Outpatient Surgery', 'Rehab & Long-Term']);
        case 'sp-hc-ehr': return faker.helpers.arrayElement(['Epic', 'Cerner', 'Meditech', 'Athenahealth']);
        case 'sp-hc-compact': return faker.datatype.boolean({ probability: 0.75 }) ? 'true' : 'false';
        case 'sp-hc-shifts-ytd': return faker.number.int({ min: 15, max: 120 }).toString();
        case 'sp-ev-rigging': return faker.datatype.boolean({ probability: 0.55 }) ? 'true' : 'false';
        case 'sp-ev-av': return p.seniority === 'Lead' ? 'Show Lead' : 'Proficient';
        case 'sp-ev-crowd': return 'true';
        case 'sp-ev-shows-ytd': return faker.number.int({ min: 6, max: 48 }).toString();
        case 'sp-it-cabling': return 'true';
        case 'sp-it-switches': return p.seniority !== 'Junior' ? 'true' : 'false';
        case 'sp-it-ticket': return 'true';
        case 'sp-it-tickets-mtd': return faker.number.int({ min: 14, max: 92 }).toString();
        case 'sp-fm-hvac': return p.seniority === 'Lead' ? 'Chiller Plant (>50T)' : 'Commercial (10-50T)';
        case 'sp-fm-bms': return faker.datatype.boolean({ probability: 0.6 }) ? 'true' : 'false';
        case 'sp-fm-boiler': return faker.datatype.boolean({ probability: 0.45 }) ? 'true' : 'false';
        case 'sp-fm-pm-rate': return faker.number.float({ min: 84, max: 99.5, fractionDigits: 1 }).toString();
        case 'sp-qa-iso': return p.seniority === 'Lead' ? 'Black Belt' : 'Green Belt';
        case 'sp-qa-calipers': return 'true';
        case 'sp-qa-defect-rate': return faker.number.float({ min: 92, max: 99.8, fractionDigits: 1 }).toString();
        case 'sp-sf-states': return statesList(2, 4).split(',').length.toString();
        case 'sp-sf-hazmat': return faker.datatype.boolean({ probability: 0.7 }) ? 'true' : 'false';
        case 'sp-sf-audits-ytd': return faker.number.int({ min: 8, max: 42 }).toString();
    }

    if (key.startsWith('cl-')) {
        const parts = key.split('-');
        const code = parts[1];
        const tail = parts.slice(2).join('-');
        const client = CLIENTS.find(c => c.programCode === code);
        const isAssigned = p.assignedClients.some(cid => CLIENTS.find(c => c.id === cid)?.programCode === code);
        if (!isAssigned) return tail === 'restricted' ? 'true' : null;
        switch (tail) {
            case 'tier': return pickWeighted([{ value: 'Tier 1 (Strategic)', weight: 3 }, { value: 'Tier 2 (Preferred)', weight: 4 }, { value: 'Tier 3 (Standard)', weight: 3 }]);
            case 'effective': return isoDaysAgo(faker.number.int({ min: 60, max: 1200 })).slice(0, 10);
            case 'sla': return faker.helpers.arrayElement(['12', '24', '48']);
            case 'coord': return faker.person.fullName();
            case 'csat': return faker.number.int({ min: 76, max: 99 }).toString();
            case 'attendance': return faker.number.float({ min: 88, max: 100, fractionDigits: 1 }).toString();
            case 'grade': return pickWeighted([{ value: 'A', weight: 4 }, { value: 'B', weight: 4 }, { value: 'C', weight: 2 }]);
            case 'notes': return client ? `${client.name} confirmed surge shift schedule for upcoming quarter; verified badge compliance.` : null;
            case 'restricted': return faker.datatype.boolean({ probability: 0.08 }) ? 'true' : 'false';
            case 'hc-tb': return 'true';
            case 'hc-ehr': return faker.helpers.arrayElement(['Epic', 'Cerner', 'Meditech']);
            case 'tech-badge': return faker.helpers.arrayElement(['Level 1', 'Level 2', 'Cage Cleared']);
            case 'tech-nda': return 'true';
            case 'site-badge': return 'true';
            case 'site-shift': return faker.helpers.arrayElement(['1st Shift', '2nd Shift', '3rd Shift', 'All Shifts']);
        }
    }
    return null;
}

export const STAFFING_PRESET: SeedPreset = {
    id: 'staffing',
    label: 'Temp & Contingent Staffing Agency (Default)',
    emailDomain: 'staffingdemo.example.com',
    systemSetupTier: 'Staffing Pro Tier',
    pagerLabel: 'On-Call Dispatch',
    rapidReadyDept: 'Warehouse & Fulfillment',
    departments: DEPARTMENTS,
    clients: CLIENTS,
    deptTitles: DEPT_TITLES,
    deptCallTypes: DEPT_CALL_TYPES,
    commonFolders: [PERSONAL_INFO_FOLDER, HR_RECORDS_FOLDER, RESUME_FOLDER, CERTS_FOLDER, READINESS_FOLDER, COMPLIANCE_SAFETY_FOLDER],
    deptSpecializationFolders: DEPT_SPECIALIZATION_FOLDERS,
    curatedCollections: [
        {
            name: 'Rapid Surge Readiness',
            createdBy: 'Dispatch Operations',
            keys: ['rd-rapid-ready', 'rd-travel-radius', 'rd-ppe-kit', 'cf-osha-level', 'cm-bg-status', 'cm-drug-screen'],
            sharedWith: [{ userId: 'ops-lead', access: 'Edit' }],
        },
        {
            name: 'New Associate Onboarding',
            createdBy: 'HR Operations',
            keys: ['pf-middle-name', 'pf-citizenship', 'hr-i9-verified', 'hr-w4-on-file', 'hr-health-plan', 'cf-train-safety', 'cf-train-privacy'],
            sharedWith: [{ userId: 'hr-ops', access: 'Edit' }, { userId: 'compliance', access: 'Read' }],
        },
        {
            name: 'Account Audit Packet (APX)',
            createdBy: 'Safety & Compliance',
            keys: ['cl-APX-tier', 'cl-APX-grade', 'cl-APX-csat', 'cl-APX-attendance', 'cm-overall-grade'],
            sharedWith: [{ userId: 'audit-lead', access: 'Edit' }],
        },
        {
            name: 'Trade Specialist Profile',
            createdBy: 'Trades Lead',
            keys: ['cf-osha-level', 'cf-elec-lic', 'rs-skill-electrical', 'sp-el-voltage', 'rd-mvr-status'],
            sharedWith: [{ userId: 'trades-mgr', access: 'Edit' }],
        },
        {
            name: 'Credential Renewal Watchlist',
            createdBy: 'Safety & Compliance',
            keys: ['cf-forklift', 'cf-elec-lic', 'cf-rn-lic', 'cf-cred-expiry', 'cm-lic-expiry-status'],
            sharedWith: [{ userId: 'compliance', access: 'Edit' }],
        },
    ],
    clientFitsDept,
    buildClientFolder,
    generateFieldValue,
    eventTitleFor: (_dept, callType, city, _state, clientName) => `${clientName} - ${callType} (${city})`,
};
