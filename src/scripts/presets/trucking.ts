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
    { id: 'acct-001', name: 'Heartland Cold Chain', segment: 'Reefer', region: 'Midwest', programCode: 'HCC' },
    { id: 'acct-002', name: 'Pacific Intermodal Freight', segment: 'Drayage', region: 'West', programCode: 'PIF' },
    { id: 'acct-003', name: 'Midwest Steel & Flatbed', segment: 'Flatbed', region: 'Midwest', programCode: 'MSF' },
    { id: 'acct-004', name: 'Sunbelt Retail Distribution', segment: 'Dry Van', region: 'Southeast', programCode: 'SRD' },
    { id: 'acct-005', name: 'Great Lakes Chemical 3PL', segment: 'HazMat', region: 'Northeast', programCode: 'GLC' },
    { id: 'acct-006', name: 'Frontier Dedicated Logistics', segment: 'Dedicated', region: 'Southwest', programCode: 'FDL' },
    { id: 'acct-007', name: 'Keystone Port Drayage', segment: 'Drayage', region: 'Northeast', programCode: 'KPD' },
];

const DEPARTMENTS = [
    'Long-Haul Dry Van',
    'Refrigerated Cold Chain',
    'HazMat Tanker',
    'Flatbed & Heavy Haul',
    'Intermodal Drayage',
    'Regional LTL',
    'Fleet Maintenance',
    'DOT Safety & Compliance',
] as const;

const DEPT_TITLES: Record<string, string[]> = {
    'Long-Haul Dry Van': ['OTR Driver', 'Senior OTR Driver', 'Trainer Driver', 'Linehaul Lead'],
    'Refrigerated Cold Chain': ['Reefer Driver', 'Cold Chain Specialist', 'Senior Reefer Lead', 'Temp-Control Coordinator'],
    'HazMat Tanker': ['Tanker Operator', 'Certified HazMat Driver', 'Senior Tanker Lead', 'Bulk Ops Supervisor'],
    'Flatbed & Heavy Haul': ['Flatbed Driver', 'Heavy Haul Operator', 'Oversize Load Specialist', 'Rigging Lead'],
    'Intermodal Drayage': ['Port Drayage Driver', 'TWIC Chassis Operator', 'Terminal Drayage Lead'],
    'Regional LTL': ['Regional P&D Driver', 'Linehaul Relay Driver', 'LTL Route Lead'],
    'Fleet Maintenance': ['Diesel Tech I', 'Master Diesel Mechanic', 'Mobile Breakdown Lead', 'Shop Foreman'],
    'DOT Safety & Compliance': ['DOT Compliance Analyst', 'Safety Auditor', 'Fleet Safety Manager'],
};

const DEPT_CALL_TYPES: Record<string, string[]> = {
    'Long-Haul Dry Van': ['Dedicated OTR Linehaul', 'Drop-and-Hook Relay', 'Expedited Team Run'],
    'Refrigerated Cold Chain': ['Produce Cold Load', 'Pharma Temp-Controlled Run', 'Frozen Grocery Linehaul'],
    'HazMat Tanker': ['Bulk Chemical Tanker', 'Fuel Terminal Transfer', 'Placarded HazMat Run'],
    'Flatbed & Heavy Haul': ['Steel Coil Flatbed', 'Machinery Oversize Load', 'Tarped Lumber Haul'],
    'Intermodal Drayage': ['Port Container Pull', 'Rail Ramp Drayage', 'Bonded Customs Transfer'],
    'Regional LTL': ['Multi-Stop LTL Peddle', 'Overnight Terminal Relay', 'Liftgate Store Delivery'],
    'Fleet Maintenance': ['Roadside Tractor Rescue', 'Trailer Reefer Repair', 'DOT Annual PM Inspection'],
    'DOT Safety & Compliance': ['FMCSA Audit Prep', 'ELD & HOS Log Review', 'CSA Roadside Clearance'],
};

const RESUME_FOLDER: FolderDef = {
    key: 'fld-resume',
    name: 'Resume & Experience',
    cards: [
        {
            key: 'crd-education',
            name: 'Training & Schooling',
            fields: [
                { key: 'rs-degree', name: 'Highest Credential', type: FIELD_TYPES.DROPDOWN, options: ['CDL Academy', 'Diesel Trade School', 'Associate', 'Bachelor', 'High School'] },
                { key: 'rs-school', name: 'Training Academy / School', type: FIELD_TYPES.TEXT },
                { key: 'rs-grad-year', name: 'Completion Year', type: FIELD_TYPES.NUMBER },
                { key: 'rs-major', name: 'Program Focus', type: FIELD_TYPES.TEXT },
            ],
        },
        {
            key: 'crd-history',
            name: 'Fleet & Mileage History',
            fields: [
                { key: 'rs-years-cdl', name: 'Years Commercial Driving', type: FIELD_TYPES.NUMBER },
                { key: 'rs-safe-miles', name: 'Accident-Free Miles (k)', type: FIELD_TYPES.NUMBER },
                { key: 'rs-prev-fleets', name: 'Prior Freight Carriers', type: FIELD_TYPES.TEXT },
                { key: 'rs-corridors', name: 'Primary Freight Corridors', type: FIELD_TYPES.TEXT },
                { key: 'rs-max-gvwr', name: 'Max Equipment Class', type: FIELD_TYPES.DROPDOWN, options: ['Class 6 Box', 'Class 8 53ft Van', 'Multi-Trailer Doubles', 'Specialized RGN'] },
            ],
        },
        {
            key: 'crd-prior-employment',
            name: 'Prior Employment',
            fields: [
                { key: 'rs-prev-employer', name: 'Most Recent Prior Fleet', type: FIELD_TYPES.TEXT },
                { key: 'rs-prev-title', name: 'Prior Role', type: FIELD_TYPES.TEXT },
                { key: 'rs-prev-tenure', name: 'Prior Tenure (years)', type: FIELD_TYPES.NUMBER },
                { key: 'rs-prev-reason', name: 'Reason for Departure', type: FIELD_TYPES.DROPDOWN, options: ['Dedicated Lane Offer', 'Home Time', 'Relocation', 'Better Pay', 'Fleet Closure'] },
                { key: 'rs-references', name: 'DOT Previous Employer Verified', type: FIELD_TYPES.CHECKBOX },
            ],
        },
        {
            key: 'crd-skills',
            name: 'Freight & Equipment Skills',
            fields: [
                { key: 'rs-skill-otr', name: 'OTR & Drop-Hook Dispatch', type: FIELD_TYPES.DROPDOWN, options: ['Beginner', 'Proficient', 'Advanced', 'Expert'] },
                { key: 'rs-skill-reefer', name: 'Reefer Temperature Management', type: FIELD_TYPES.DROPDOWN, options: ['Beginner', 'Proficient', 'Advanced', 'Expert'] },
                { key: 'rs-skill-securement', name: 'Flatbed Cargo Securement', type: FIELD_TYPES.DROPDOWN, options: ['Beginner', 'Proficient', 'Advanced', 'Expert'] },
                { key: 'rs-skill-hazmat', name: 'HazMat Loading & Placarding', type: FIELD_TYPES.DROPDOWN, options: ['Beginner', 'Proficient', 'Advanced', 'Expert'] },
                { key: 'rs-skill-spanish', name: 'Spanish Fluency', type: FIELD_TYPES.DROPDOWN, options: ['None', 'Conversational', 'Business', 'Native'] },
            ],
        },
    ],
};

const CERTS_FOLDER: FolderDef = {
    key: 'fld-certs',
    name: 'Certifications & Licenses',
    cards: [
        {
            key: 'crd-cdl',
            name: 'CDL & Endorsements',
            fields: [
                { key: 'cf-cdl-class', name: 'CDL Class', type: FIELD_TYPES.DROPDOWN, options: ['Class A', 'Class B', 'None (Shop/Audit)'] },
                { key: 'cf-cdl-num', name: 'CDL License Number', type: FIELD_TYPES.TEXT },
                { key: 'cf-hazmat-end', name: 'H - HazMat Endorsement', type: FIELD_TYPES.CHECKBOX },
                { key: 'cf-tanker-end', name: 'N - Tanker Endorsement', type: FIELD_TYPES.CHECKBOX },
                { key: 'cf-doubles-end', name: 'T - Doubles / Triples Endorsement', type: FIELD_TYPES.CHECKBOX },
                { key: 'cf-twic-card', name: 'TWIC Port Access Card', type: FIELD_TYPES.CHECKBOX },
                { key: 'cf-dot-med-exp', name: 'DOT Medical Card Expiry', type: FIELD_TYPES.DATE, isCalculated: true },
            ],
        },
        {
            key: 'crd-training',
            name: 'DOT & Safety Training',
            fields: [
                { key: 'cf-train-hos', name: 'HOS & ELD Compliance Training', type: FIELD_TYPES.DATE },
                { key: 'cf-train-securement', name: 'FMCSA Cargo Securement Cert', type: FIELD_TYPES.DATE },
                { key: 'cf-train-smith', name: 'Smith System Defensive Driving', type: FIELD_TYPES.DATE },
            ],
        },
    ],
};

const READINESS_FOLDER: FolderDef = {
    key: 'fld-readiness',
    name: 'Deployment Readiness',
    cards: [
        {
            key: 'crd-dispatch-ready',
            name: 'Dispatch & HOS Availability',
            fields: [
                { key: 'rd-rapid-dispatch', name: 'Rapid Dispatch Ready', type: FIELD_TYPES.CHECKBOX },
                { key: 'rd-hos-clock', name: 'Available 70-Hr Cycle Hrs', type: FIELD_TYPES.NUMBER, isIntegrated: true },
                { key: 'rd-max-radius', name: 'Preferred Lane Radius (mi)', type: FIELD_TYPES.NUMBER },
                { key: 'rd-tractor-unit', name: 'Assigned Tractor Unit #', type: FIELD_TYPES.TEXT },
            ],
        },
        {
            key: 'crd-driving-record',
            name: 'MVR & Clearinghouse',
            fields: [
                { key: 'rd-mvr-status', name: 'MVR Status', type: FIELD_TYPES.DROPDOWN, options: ['Clear', 'Minor Violations', 'Major Violations', 'Suspended'] },
                { key: 'rd-mvr-checked', name: 'Last Annual MVR Query', type: FIELD_TYPES.DATE },
                { key: 'rd-clearinghouse', name: 'FMCSA Clearinghouse Status', type: FIELD_TYPES.DROPDOWN, options: ['Prohibited', 'Not Prohibited (Clear)'] },
            ],
        },
    ],
};

const DEPT_SPECIALIZATION_FOLDERS: Record<string, FolderDef> = {
    'Long-Haul Dry Van': {
        key: 'fld-spec-dryvan',
        name: 'Long-Haul Dry Van Specialization',
        cards: [
            {
                key: 'crd-spec-dv-ops',
                name: 'OTR Linehaul Operations',
                fields: [
                    { key: 'sp-dv-eld', name: 'ELD Platform', type: FIELD_TYPES.DROPDOWN, options: ['Samsara', 'Motive', 'Omnitracs', 'Geotab'] },
                    { key: 'sp-dv-team', name: 'Team Driving Eligible', type: FIELD_TYPES.CHECKBOX },
                    { key: 'sp-dv-ontime', name: 'On-Time Delivery (%)', type: FIELD_TYPES.NUMBER, isCalculated: true },
                ],
            },
        ],
    },
    'Refrigerated Cold Chain': {
        key: 'fld-spec-reefer',
        name: 'Refrigerated Cold Chain Specialization',
        cards: [
            {
                key: 'crd-spec-rf-ops',
                name: 'Temp-Control Operations',
                fields: [
                    { key: 'sp-rf-unit', name: 'Reefer Unit Experience', type: FIELD_TYPES.DROPDOWN, options: ['Thermo King', 'Carrier Transicold', 'Both'] },
                    { key: 'sp-rf-fsma', name: 'FSMA Sanitary Haul Cert', type: FIELD_TYPES.CHECKBOX },
                    { key: 'sp-rf-pharma', name: 'Pharma GDP Cold-Chain Cleared', type: FIELD_TYPES.CHECKBOX },
                ],
            },
        ],
    },
    'HazMat Tanker': {
        key: 'fld-spec-hazmat',
        name: 'HazMat Tanker Specialization',
        cards: [
            {
                key: 'crd-spec-hm-ops',
                name: 'Bulk & Tanker Credentials',
                fields: [
                    { key: 'sp-hm-classes', name: 'Placard Classes Hauled', type: FIELD_TYPES.TEXT },
                    { key: 'sp-hm-pump', name: 'PTO & Chemical Pump Off Cert', type: FIELD_TYPES.CHECKBOX },
                    { key: 'sp-hm-spill', name: '40-Hr HazMat Response Cert', type: FIELD_TYPES.CHECKBOX },
                ],
            },
        ],
    },
    'Flatbed & Heavy Haul': {
        key: 'fld-spec-flatbed',
        name: 'Flatbed & Heavy Haul Specialization',
        cards: [
            {
                key: 'crd-spec-fb-ops',
                name: 'Securement & Rigging',
                fields: [
                    { key: 'sp-fb-coils', name: 'Steel Coil Cert', type: FIELD_TYPES.CHECKBOX },
                    { key: 'sp-fb-oversize', name: 'Oversize / Permit Load Certified', type: FIELD_TYPES.CHECKBOX },
                    { key: 'sp-fb-axles', name: 'Max Axle Config (RGN)', type: FIELD_TYPES.DROPDOWN, options: ['5-Axle Std', '7-Axle RGN', '9-Axle Heavy'] },
                ],
            },
        ],
    },
    'Intermodal Drayage': {
        key: 'fld-spec-dray',
        name: 'Intermodal Drayage Specialization',
        cards: [
            {
                key: 'crd-spec-dr-ops',
                name: 'Port & Rail Access',
                fields: [
                    { key: 'sp-dr-ports', name: 'Port Terminals Registered', type: FIELD_TYPES.TEXT },
                    { key: 'sp-dr-uiia', name: 'UIIA Interchange Active', type: FIELD_TYPES.CHECKBOX },
                    { key: 'sp-dr-turns', name: 'Avg Port Turns / Shift', type: FIELD_TYPES.NUMBER, isCalculated: true },
                ],
            },
        ],
    },
    'Regional LTL': {
        key: 'fld-spec-ltl',
        name: 'Regional LTL Specialization',
        cards: [
            {
                key: 'crd-spec-ltl-ops',
                name: 'City P&D & Liftgate',
                fields: [
                    { key: 'sp-ltl-liftgate', name: 'Liftgate & Pallet Jack Cert', type: FIELD_TYPES.CHECKBOX },
                    { key: 'sp-ltl-stops', name: 'Avg Stops / Day', type: FIELD_TYPES.NUMBER, isCalculated: true },
                ],
            },
        ],
    },
    'Fleet Maintenance': {
        key: 'fld-spec-maint',
        name: 'Fleet Maintenance Specialization',
        cards: [
            {
                key: 'crd-spec-mt-ops',
                name: 'Diesel & Trailer Diagnostics',
                fields: [
                    { key: 'sp-mt-ase', name: 'ASE Master Medium/Heavy Tech', type: FIELD_TYPES.CHECKBOX },
                    { key: 'sp-mt-dot-insp', name: 'Certified DOT 396 Inspector', type: FIELD_TYPES.CHECKBOX },
                    { key: 'sp-mt-diag', name: 'JPRO / Cummins Insite Diagnostics', type: FIELD_TYPES.CHECKBOX },
                ],
            },
        ],
    },
    'DOT Safety & Compliance': {
        key: 'fld-spec-dot',
        name: 'DOT Safety & Compliance Specialization',
        cards: [
            {
                key: 'crd-spec-dot-ops',
                name: 'FMCSA Governance',
                fields: [
                    { key: 'sp-dot-csa', name: 'CSA BASICs Audit Lead', type: FIELD_TYPES.CHECKBOX },
                    { key: 'sp-dot-dqf', name: 'Driver Qualification File Audits YTD', type: FIELD_TYPES.NUMBER, isIntegrated: true },
                ],
            },
        ],
    },
};

const COI_NOTES = [
    'No outside broker or owner-operator conflicts reported.',
    'Spouse operates independent warehouse dock; driver excluded from that facility.',
    'Prior carrier lease terminated cleanly; FMCSA PSP record clear.',
];

function buildClientFolder(client: PresetClient): FolderDef {
    const code = client.programCode;
    const baseCards: CardDef[] = [
        {
            key: `crd-${code}-lane`,
            name: 'Shipper Lane Setup',
            fields: [
                { key: `cl-${code}-tier`, name: `${code} Program Tier`, type: FIELD_TYPES.DROPDOWN, options: ['Tier 1 (Strategic)', 'Tier 2 (Preferred)', 'Tier 3 (Standard)'] },
                { key: `cl-${code}-effective`, name: `${code} Lane Start Date`, type: FIELD_TYPES.DATE },
                { key: `cl-${code}-sla`, name: `${code} On-Time SLA (%)`, type: FIELD_TYPES.NUMBER },
                { key: `cl-${code}-coord`, name: `${code} Shipper Dispatcher`, type: FIELD_TYPES.TEXT },
            ],
        },
        {
            key: `crd-${code}-perf`,
            name: 'Lane Performance & Grade',
            fields: [
                { key: `cl-${code}-csat`, name: `${code} Shipper Score`, type: FIELD_TYPES.NUMBER },
                { key: `cl-${code}-ontime`, name: `${code} On-Time Delivery %`, type: FIELD_TYPES.NUMBER },
                { key: `cl-${code}-grade`, name: `${code} Overall Account Grade`, type: FIELD_TYPES.DROPDOWN, options: ['A', 'B', 'C', 'D', 'F'] },
                { key: `cl-${code}-notes`, name: `${code} Lane Operations Notes`, type: FIELD_TYPES.TEXT },
                { key: `cl-${code}-restricted`, name: `${code} Restricted Roles`, type: FIELD_TYPES.CHECKBOX },
            ],
        },
    ];

    const segCard: CardDef = {
        key: `crd-${code}-freight`,
        name: `${client.segment} Requirements`,
        fields: [
            { key: `cl-${code}-seg-spec`, name: `${code} Trailer / Securement Spec`, type: FIELD_TYPES.TEXT },
            { key: `cl-${code}-seg-drop`, name: `${code} Drop-Trailer Yard Access`, type: FIELD_TYPES.CHECKBOX },
        ],
    };

    return {
        key: `fld-client-${client.id}`,
        name: `Shipper Program: ${client.name}`,
        cards: [...baseCards, segCard],
    };
}

function clientFitsDept(client: PresetClient, dept: string): boolean {
    if (dept === 'Refrigerated Cold Chain') return client.segment === 'Reefer' || client.segment === 'Dedicated';
    if (dept === 'HazMat Tanker') return client.segment === 'HazMat';
    if (dept === 'Flatbed & Heavy Haul') return client.segment === 'Flatbed';
    if (dept === 'Intermodal Drayage') return client.segment === 'Drayage';
    return true;
}

function generateFieldValue(p: EmployeePlan, key: string): string | null {
    const shared = generateSharedFieldValue(p, key, DEPT_TITLES, 'HazMat Tanker', COI_NOTES);
    if (shared !== undefined) return shared;

    switch (key) {
        case 'rs-degree': return pickWeighted([
            { value: 'CDL Academy', weight: 6 },
            { value: 'Diesel Trade School', weight: 2 },
            { value: 'Associate', weight: 2 },
            { value: 'Bachelor', weight: 2 },
        ]);
        case 'rs-school': return faker.company.name() + ' CDL & Logistics Academy';
        case 'rs-grad-year': return String(new Date().getFullYear() - p.hireYearsAgo - faker.number.int({ min: 0, max: 3 }));
        case 'rs-major': return faker.helpers.arrayElement(['Class A Commercial Driving', 'Diesel Technology', 'Supply Chain & Fleet Ops', 'DOT Safety Management']);
        case 'rs-years-cdl': return p.department === 'Fleet Maintenance' || p.department === 'DOT Safety & Compliance' ? faker.number.int({ min: 0, max: 4 }).toString() : p.hireYearsAgo.toString();
        case 'rs-safe-miles': return (p.hireYearsAgo * faker.number.int({ min: 75, max: 115 })).toString();
        case 'rs-prev-fleets': return faker.helpers.arrayElements(['Schneider', 'J.B. Hunt', 'Werner', 'Old Dominion', 'XPO', 'Knight-Swift'], faker.number.int({ min: 1, max: 3 })).join(', ');
        case 'rs-corridors': return statesList(3, 6);
        case 'rs-max-gvwr': return p.department === 'Flatbed & Heavy Haul' ? 'Specialized RGN' : 'Class 8 53ft Van';
        case 'rs-prev-employer': return faker.helpers.arrayElement(['Schneider National', 'J.B. Hunt', 'Werner Enterprises', 'Old Dominion', 'Knight-Swift']);
        case 'rs-prev-title': return (DEPT_TITLES[p.department] || ['Driver'])[0];
        case 'rs-prev-tenure': return faker.number.int({ min: 1, max: 12 }).toString();
        case 'rs-prev-reason': return faker.helpers.arrayElement(['Dedicated Lane Offer', 'Home Time', 'Better Pay', 'Relocation']);
        case 'rs-references': return 'true';
        case 'rs-skill-otr': return skillForDept(p, ['Long-Haul Dry Van', 'Regional LTL']);
        case 'rs-skill-reefer': return skillForDept(p, ['Refrigerated Cold Chain']);
        case 'rs-skill-securement': return skillForDept(p, ['Flatbed & Heavy Haul', 'Intermodal Drayage']);
        case 'rs-skill-hazmat': return skillForDept(p, ['HazMat Tanker', 'DOT Safety & Compliance']);
        case 'rs-skill-spanish': return p.spanish;

        case 'cf-cdl-class': return p.department === 'Fleet Maintenance' || p.department === 'DOT Safety & Compliance' ? 'None (Shop/Audit)' : 'Class A';
        case 'cf-cdl-num': return p.department === 'DOT Safety & Compliance' ? null : `CDL-${p.state}-${faker.string.numeric(7)}`;
        case 'cf-hazmat-end': return p.department === 'HazMat Tanker' ? 'true' : (faker.datatype.boolean({ probability: 0.25 }) ? 'true' : 'false');
        case 'cf-tanker-end': return p.department === 'HazMat Tanker' ? 'true' : (faker.datatype.boolean({ probability: 0.3 }) ? 'true' : 'false');
        case 'cf-doubles-end': return p.department === 'Regional LTL' ? 'true' : 'false';
        case 'cf-twic-card': return p.department === 'Intermodal Drayage' || p.department === 'HazMat Tanker' ? 'true' : 'false';
        case 'cf-dot-med-exp': return isoDaysAgo(-faker.number.int({ min: 45, max: 600 })).slice(0, 10);
        case 'cf-train-hos': return isoDaysAgo(faker.number.int({ min: 10, max: 320 })).slice(0, 10);
        case 'cf-train-securement': return isoDaysAgo(faker.number.int({ min: 10, max: 320 })).slice(0, 10);
        case 'cf-train-smith': return isoDaysAgo(faker.number.int({ min: 10, max: 360 })).slice(0, 10);

        case 'rd-rapid-dispatch': return p.rapidReady ? 'true' : 'false';
        case 'rd-hos-clock': return faker.number.int({ min: 18, max: 68 }).toString();
        case 'rd-max-radius': return p.department === 'Long-Haul Dry Van' ? '2500' : '650';
        case 'rd-tractor-unit': return `TRK-${faker.string.numeric(4)}`;
        case 'rd-mvr-status': return pickWeighted([{ value: 'Clear', weight: 8 }, { value: 'Minor Violations', weight: 2 }]);
        case 'rd-mvr-checked': return isoDaysAgo(faker.number.int({ min: 5, max: 320 })).slice(0, 10);
        case 'rd-clearinghouse': return 'Not Prohibited (Clear)';

        // Specialization
        case 'sp-dv-eld': return faker.helpers.arrayElement(['Samsara', 'Motive', 'Omnitracs', 'Geotab']);
        case 'sp-dv-team': return faker.datatype.boolean({ probability: 0.4 }) ? 'true' : 'false';
        case 'sp-dv-ontime': return faker.number.float({ min: 92, max: 99.8, fractionDigits: 1 }).toString();
        case 'sp-rf-unit': return faker.helpers.arrayElement(['Thermo King', 'Carrier Transicold', 'Both']);
        case 'sp-rf-fsma': return 'true';
        case 'sp-rf-pharma': return faker.datatype.boolean({ probability: 0.6 }) ? 'true' : 'false';
        case 'sp-hm-classes': return 'Class 3 Flammable, Class 8 Corrosive';
        case 'sp-hm-pump': return 'true';
        case 'sp-hm-spill': return 'true';
        case 'sp-fb-coils': return 'true';
        case 'sp-fb-oversize': return p.seniority !== 'Junior' ? 'true' : 'false';
        case 'sp-fb-axles': return p.seniority === 'Lead' ? '9-Axle Heavy' : '7-Axle RGN';
        case 'sp-dr-ports': return 'LA/LB, Savannah, Newark';
        case 'sp-dr-uiia': return 'true';
        case 'sp-dr-turns': return faker.number.float({ min: 2.2, max: 4.5, fractionDigits: 1 }).toString();
        case 'sp-ltl-liftgate': return 'true';
        case 'sp-ltl-stops': return faker.number.int({ min: 10, max: 22 }).toString();
        case 'sp-mt-ase': return p.seniority !== 'Junior' ? 'true' : 'false';
        case 'sp-mt-dot-insp': return 'true';
        case 'sp-mt-diag': return 'true';
        case 'sp-dot-csa': return 'true';
        case 'sp-dot-dqf': return faker.number.int({ min: 15, max: 85 }).toString();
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
            case 'sla': return '98';
            case 'coord': return faker.person.fullName();
            case 'csat': return faker.number.int({ min: 80, max: 99 }).toString();
            case 'ontime': return faker.number.float({ min: 91, max: 99.9, fractionDigits: 1 }).toString();
            case 'grade': return pickWeighted([{ value: 'A', weight: 4 }, { value: 'B', weight: 4 }, { value: 'C', weight: 2 }]);
            case 'notes': return client ? `${client.name} priority freight lane; ELD live tracking and clean POD upload required.` : null;
            case 'restricted': return faker.datatype.boolean({ probability: 0.08 }) ? 'true' : 'false';
            case 'seg-spec': return client ? `${client.segment} 53ft Air-Ride` : 'Standard 53ft';
            case 'seg-drop': return 'true';
        }
    }
    return null;
}

export const TRUCKING_PRESET: SeedPreset = {
    id: 'trucking',
    label: 'Trucking & 3PL Freight Dispatch',
    emailDomain: 'fleetdemo.example.com',
    systemSetupTier: 'Fleet Pro Tier',
    pagerLabel: 'Cab ELD / Dispatch',
    rapidReadyDept: 'HazMat Tanker',
    departments: DEPARTMENTS,
    clients: CLIENTS,
    deptTitles: DEPT_TITLES,
    deptCallTypes: DEPT_CALL_TYPES,
    commonFolders: [PERSONAL_INFO_FOLDER, HR_RECORDS_FOLDER, RESUME_FOLDER, CERTS_FOLDER, READINESS_FOLDER, COMPLIANCE_SAFETY_FOLDER],
    deptSpecializationFolders: DEPT_SPECIALIZATION_FOLDERS,
    curatedCollections: [
        {
            name: 'HazMat & Tanker Ready',
            createdBy: 'Fleet Dispatch',
            keys: ['cf-cdl-class', 'cf-hazmat-end', 'cf-tanker-end', 'cf-twic-card', 'rd-rapid-dispatch', 'rd-clearinghouse'],
            sharedWith: [{ userId: 'dispatch-lead', access: 'Edit' }],
        },
        {
            name: 'Driver DOT Onboarding Packet',
            createdBy: 'Safety & Compliance',
            keys: ['pf-middle-name', 'hr-i9-verified', 'cf-cdl-num', 'cf-dot-med-exp', 'rd-mvr-status', 'rd-clearinghouse'],
            sharedWith: [{ userId: 'dot-safety', access: 'Edit' }],
        },
        {
            name: 'Shipper Lane Scorecard (HCC)',
            createdBy: 'Cold Chain Ops',
            keys: ['cl-HCC-tier', 'cl-HCC-grade', 'cl-HCC-ontime', 'sp-rf-unit', 'cm-overall-grade'],
            sharedWith: [{ userId: 'lane-mgr', access: 'Edit' }],
        },
        {
            name: 'Cold Chain Specialist Profile',
            createdBy: 'Reefer Operations',
            keys: ['cf-cdl-class', 'rs-skill-reefer', 'sp-rf-unit', 'sp-rf-fsma', 'sp-rf-pharma'],
            sharedWith: [{ userId: 'reefer-lead', access: 'Edit' }],
        },
        {
            name: 'CDL & Medical Card Watchlist',
            createdBy: 'DOT Safety & Compliance',
            keys: ['cf-cdl-num', 'cf-dot-med-exp', 'rd-mvr-status', 'cm-lic-expiry-status', 'cm-drug-screen'],
            sharedWith: [{ userId: 'dot-safety', access: 'Edit' }],
        },
    ],
    clientFitsDept,
    buildClientFolder,
    generateFieldValue,
    eventTitleFor: (_dept, callType, city, state, clientName) => `${clientName} - ${callType} (${city}, ${state})`,
};
