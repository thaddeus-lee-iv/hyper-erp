import { faker } from '@faker-js/faker';
import { EmployeePlan, FIELD_TYPES, FolderDef, isoDaysAgo } from './types.js';

export function pickWeighted<T>(items: { value: T; weight: number }[]): T {
    const total = items.reduce((s, i) => s + i.weight, 0);
    let r = faker.number.float({ min: 0, max: total });
    for (const item of items) {
        r -= item.weight;
        if (r <= 0) return item.value;
    }
    return items[items.length - 1].value;
}

export function seniorityToBand(s: EmployeePlan['seniority']): string {
    return ({ Junior: 'B1', Mid: 'B2', Senior: 'B3', Lead: 'M1' } as const)[s];
}

export function statesList(min: number, max: number): string {
    const all = ['NY', 'NJ', 'PA', 'FL', 'GA', 'TX', 'OK', 'IL', 'OH', 'MI', 'CA', 'WA', 'AZ', 'CO'];
    return faker.helpers.arrayElements(all, faker.number.int({ min, max })).join(', ');
}

export function skillForDept(p: EmployeePlan, primaryDepts: string[]): string {
    const primarySet = new Set<string>(primaryDepts);
    if (primarySet.has(p.department)) {
        return pickWeighted([
            { value: 'Advanced', weight: 4 },
            { value: 'Expert', weight: 3 },
            { value: 'Proficient', weight: 2 },
            { value: 'Beginner', weight: 1 },
        ]);
    }
    return pickWeighted([
        { value: 'Beginner', weight: 5 },
        { value: 'Proficient', weight: 3 },
        { value: 'Advanced', weight: 1 },
    ]);
}

export const PERSONAL_INFO_FOLDER: FolderDef = {
    key: 'fld-personal',
    name: 'Personal Info',
    cards: [
        {
            key: 'crd-basic',
            name: 'Basic Details',
            fields: [
                { key: 'pf-middle-name', name: 'Full Legal Middle Name', type: FIELD_TYPES.TEXT },
                { key: 'pf-pref-name', name: 'Preferred Name', type: FIELD_TYPES.TEXT },
                { key: 'pf-dob', name: 'Date of Birth', type: FIELD_TYPES.DATE, isIntegrated: true },
                { key: 'pf-citizenship', name: 'Work Authorization', type: FIELD_TYPES.DROPDOWN, options: ['US Citizen', 'Permanent Resident', 'Visa Holder', 'Other'] },
                { key: 'pf-remote', name: 'Remote-Capable Worker', type: FIELD_TYPES.CHECKBOX },
                { key: 'pf-tenure', name: 'Years of Service', type: FIELD_TYPES.NUMBER, isCalculated: true },
            ],
        },
        {
            key: 'crd-emergency',
            name: 'Emergency Contacts',
            fields: [
                { key: 'pf-emerg-name', name: 'Emergency Contact Name', type: FIELD_TYPES.TEXT },
                { key: 'pf-emerg-rel', name: 'Emergency Contact Relation', type: FIELD_TYPES.DROPDOWN, options: ['Spouse', 'Parent', 'Sibling', 'Friend', 'Other'] },
                { key: 'pf-emerg-phone', name: 'Emergency Contact Phone', type: FIELD_TYPES.TEXT },
            ],
        },
    ],
};

export const HR_RECORDS_FOLDER: FolderDef = {
    key: 'fld-hr',
    name: 'HR Records',
    cards: [
        {
            key: 'crd-employment',
            name: 'Employment Status',
            fields: [
                { key: 'hr-start-date', name: 'Hire Date', type: FIELD_TYPES.DATE, isIntegrated: true },
                { key: 'hr-employment', name: 'Employment Type', type: FIELD_TYPES.DROPDOWN, options: ['Full-Time', 'Part-Time', 'Contract', '1099 Independent'] },
                { key: 'hr-fte', name: 'FTE Allocation', type: FIELD_TYPES.NUMBER },
                { key: 'hr-manager', name: 'Reporting Manager', type: FIELD_TYPES.TEXT },
                { key: 'hr-cost-center', name: 'Cost Center', type: FIELD_TYPES.TEXT },
            ],
        },
        {
            key: 'crd-comp',
            name: 'Compensation & Benefits',
            fields: [
                { key: 'hr-band', name: 'Pay Band', type: FIELD_TYPES.DROPDOWN, options: ['B1', 'B2', 'B3', 'B4', 'M1', 'M2', 'D1'] },
                { key: 'hr-annual-review', name: 'Last Annual Review', type: FIELD_TYPES.DATE },
                { key: 'hr-review-rating', name: 'Last Review Rating', type: FIELD_TYPES.DROPDOWN, options: ['Exceeds', 'Strong', 'Meets', 'Developing', 'Below'] },
                { key: 'hr-health-plan', name: 'Health Plan Election', type: FIELD_TYPES.DROPDOWN, options: ['HSA Plus', 'PPO Standard', 'HMO Core', 'Waived'] },
                { key: 'hr-pto-balance', name: 'PTO Balance (hrs)', type: FIELD_TYPES.NUMBER, isIntegrated: true },
            ],
        },
        {
            key: 'crd-pii',
            name: 'Compliance Identifiers',
            fields: [
                { key: 'hr-i9-verified', name: 'I-9 Verified', type: FIELD_TYPES.CHECKBOX },
                { key: 'hr-w4-on-file', name: 'W-4 On File', type: FIELD_TYPES.CHECKBOX },
                { key: 'hr-eeo-class', name: 'EEO-1 Job Category', type: FIELD_TYPES.DROPDOWN, options: ['Professionals', 'Technicians', 'Administrative Support', 'Service Workers', 'First/Mid Officials'] },
            ],
        },
        {
            key: 'crd-payroll',
            name: 'Payroll & Tax',
            fields: [
                { key: 'hr-ssn-last4', name: 'SSN Last 4', type: FIELD_TYPES.TEXT, isIntegrated: true },
                { key: 'hr-payroll-sys', name: 'Payroll System', type: FIELD_TYPES.DROPDOWN, options: ['ADP Workforce Now', 'Workday', 'UKG Pro', 'Paylocity', 'Paychex Flex'] },
                { key: 'hr-direct-deposit', name: 'Direct Deposit On File', type: FIELD_TYPES.CHECKBOX },
                { key: 'hr-last-paycheck', name: 'Last Paycheck Date', type: FIELD_TYPES.DATE, isIntegrated: true },
                { key: 'hr-fed-allow', name: 'Federal Allowances (W-4)', type: FIELD_TYPES.NUMBER },
                { key: 'hr-state-withhold', name: 'State Withholding State', type: FIELD_TYPES.TEXT },
                { key: 'hr-garnishment', name: 'Active Wage Garnishment', type: FIELD_TYPES.CHECKBOX },
            ],
        },
        {
            key: 'crd-leave',
            name: 'Time Off & Leave',
            fields: [
                { key: 'hr-pto-accrual', name: 'PTO Accrual Rate (hrs/pay)', type: FIELD_TYPES.NUMBER },
                { key: 'hr-sick-balance', name: 'Sick Balance (hrs)', type: FIELD_TYPES.NUMBER, isIntegrated: true },
                { key: 'hr-fmla-status', name: 'FMLA Status', type: FIELD_TYPES.DROPDOWN, options: ['Not Applicable', 'Eligible', 'Active Leave', 'Returned'] },
                { key: 'hr-last-leave', name: 'Last Leave End Date', type: FIELD_TYPES.DATE },
                { key: 'hr-loa-type', name: 'Most Recent LOA Type', type: FIELD_TYPES.DROPDOWN, options: ['None', 'Medical', 'Parental', 'Bereavement', 'Military', 'Personal'] },
                { key: 'hr-pto-cashout', name: 'PTO Cashout Eligible', type: FIELD_TYPES.CHECKBOX },
            ],
        },
        {
            key: 'crd-career',
            name: 'Career & Promotion',
            fields: [
                { key: 'hr-last-promo', name: 'Last Promotion Date', type: FIELD_TYPES.DATE },
                { key: 'hr-prior-title', name: 'Prior Internal Title', type: FIELD_TYPES.TEXT },
                { key: 'hr-transfers', name: 'Internal Transfers (count)', type: FIELD_TYPES.NUMBER, isCalculated: true },
                { key: 'hr-succession', name: 'Succession Plan Tier', type: FIELD_TYPES.DROPDOWN, options: ['N/A', 'Ready Now', 'Ready 1-2 yrs', 'Ready 3+ yrs', 'Critical Successor'] },
                { key: 'hr-mentor', name: 'Assigned Mentor', type: FIELD_TYPES.TEXT },
                { key: 'hr-dev-plan', name: 'IDP On File', type: FIELD_TYPES.CHECKBOX },
            ],
        },
    ],
};

export const COMPLIANCE_SAFETY_FOLDER: FolderDef = {
    key: 'fld-compliance',
    name: 'Compliance & Safety',
    cards: [
        {
            key: 'crd-bg',
            name: 'Background & Screening',
            fields: [
                { key: 'cm-bg-status', name: 'Background Check Status', type: FIELD_TYPES.DROPDOWN, options: ['Clear', 'Pending', 'Expired', 'Failed'] },
                { key: 'cm-bg-date', name: 'Background Check Date', type: FIELD_TYPES.DATE },
                { key: 'cm-drug-screen', name: 'Drug Screen Status', type: FIELD_TYPES.DROPDOWN, options: ['Clear', 'Pending', 'Expired'] },
                { key: 'cm-lic-expiry-status', name: 'License Expiry Status', type: FIELD_TYPES.DROPDOWN, options: ['Current', 'Expiring 30d', 'Expired'] },
            ],
        },
        {
            key: 'crd-conflicts',
            name: 'Conflicts of Interest',
            fields: [
                { key: 'cm-coi-disclosed', name: 'COI Disclosure on File', type: FIELD_TYPES.CHECKBOX },
                { key: 'cm-coi-notes', name: 'COI Reviewer Notes', type: FIELD_TYPES.TEXT },
            ],
        },
        {
            key: 'crd-incidents',
            name: 'Safety & Incidents',
            fields: [
                { key: 'cm-incidents', name: 'Safety Compliance Incidents', type: FIELD_TYPES.NUMBER },
                { key: 'cm-audit-findings', name: 'Open Audit Findings', type: FIELD_TYPES.NUMBER },
                { key: 'cm-overall-grade', name: 'Overall Grade', type: FIELD_TYPES.DROPDOWN, options: ['A', 'B', 'C', 'D', 'F'] },
            ],
        },
    ],
};

export function generateSharedFieldValue(
    p: EmployeePlan,
    key: string,
    deptTitles: Record<string, string[]>,
    rapidDept: string,
    coiNotes: string[]
): string | null | undefined {
    switch (key) {
        case 'pf-middle-name': return faker.person.middleName();
        case 'pf-pref-name': return faker.datatype.boolean({ probability: 0.4 }) ? p.firstName : null;
        case 'pf-dob': return faker.date.birthdate({ min: 24, max: 62, mode: 'age' }).toISOString().slice(0, 10);
        case 'pf-citizenship': return pickWeighted([
            { value: 'US Citizen', weight: 8 },
            { value: 'Permanent Resident', weight: 2 },
            { value: 'Visa Holder', weight: 1 },
        ]);
        case 'pf-remote': return p.department === rapidDept ? 'false' : (faker.datatype.boolean({ probability: 0.35 }) ? 'true' : 'false');
        case 'pf-tenure': return p.hireYearsAgo.toFixed(1);
        case 'pf-emerg-name': return faker.person.fullName();
        case 'pf-emerg-rel': return faker.helpers.arrayElement(['Spouse', 'Parent', 'Sibling', 'Friend']);
        case 'pf-emerg-phone': return faker.phone.number({ style: 'national' });

        case 'hr-start-date': return isoDaysAgo(p.hireYearsAgo * 365).slice(0, 10);
        case 'hr-employment': return p.department === rapidDept && faker.datatype.boolean({ probability: 0.4 }) ? 'Contract' : 'Full-Time';
        case 'hr-fte': return p.department === rapidDept ? '1.0' : faker.helpers.arrayElement(['1.0', '1.0', '0.8']);
        case 'hr-manager': return faker.person.fullName();
        case 'hr-cost-center': return `${p.department.split(' ')[0].toUpperCase()}-${faker.number.int({ min: 1000, max: 9999 })}`;
        case 'hr-band': return seniorityToBand(p.seniority);
        case 'hr-annual-review': return isoDaysAgo(faker.number.int({ min: 30, max: 320 })).slice(0, 10);
        case 'hr-review-rating': return pickWeighted([
            { value: 'Exceeds', weight: 2 },
            { value: 'Strong', weight: 4 },
            { value: 'Meets', weight: 3 },
            { value: 'Developing', weight: 1 },
        ]);
        case 'hr-health-plan': return faker.helpers.arrayElement(['HSA Plus', 'PPO Standard', 'HMO Core', 'Waived']);
        case 'hr-pto-balance': return faker.number.int({ min: 0, max: 220 }).toString();
        case 'hr-i9-verified': return 'true';
        case 'hr-w4-on-file': return 'true';
        case 'hr-eeo-class': return p.title.includes('Manager') || p.title.includes('Lead') || p.title.includes('Supervisor') ? 'First/Mid Officials' : 'Technicians';

        case 'hr-ssn-last4': return faker.string.numeric(4);
        case 'hr-payroll-sys': return faker.helpers.arrayElement(['ADP Workforce Now', 'Workday', 'UKG Pro', 'Paylocity', 'Paychex Flex']);
        case 'hr-direct-deposit': return faker.datatype.boolean({ probability: 0.95 }) ? 'true' : 'false';
        case 'hr-last-paycheck': return isoDaysAgo(faker.number.int({ min: 1, max: 14 })).slice(0, 10);
        case 'hr-fed-allow': return faker.helpers.arrayElement(['0', '1', '2', '3', '4']);
        case 'hr-state-withhold': return p.state;
        case 'hr-garnishment': return faker.datatype.boolean({ probability: 0.04 }) ? 'true' : 'false';

        case 'hr-pto-accrual': return p.seniority === 'Lead' ? '8' : p.seniority === 'Senior' ? '6' : p.seniority === 'Mid' ? '5' : '4';
        case 'hr-sick-balance': return faker.number.int({ min: 0, max: 96 }).toString();
        case 'hr-fmla-status': return pickWeighted([
            { value: 'Not Applicable', weight: 5 },
            { value: 'Eligible', weight: 4 },
            { value: 'Active Leave', weight: 1 },
            { value: 'Returned', weight: 2 },
        ]);
        case 'hr-last-leave': return faker.datatype.boolean({ probability: 0.4 }) ? isoDaysAgo(faker.number.int({ min: 60, max: 1100 })).slice(0, 10) : null;
        case 'hr-loa-type': return pickWeighted([
            { value: 'None', weight: 6 },
            { value: 'Medical', weight: 2 },
            { value: 'Parental', weight: 2 },
            { value: 'Bereavement', weight: 1 },
            { value: 'Military', weight: 1 },
            { value: 'Personal', weight: 1 },
        ]);
        case 'hr-pto-cashout': return p.seniority === 'Lead' || p.seniority === 'Senior' ? 'true' : 'false';

        case 'hr-last-promo': return p.seniority === 'Junior' ? null : isoDaysAgo(faker.number.int({ min: 90, max: 1800 })).slice(0, 10);
        case 'hr-prior-title': {
            const titles = deptTitles[p.department] || [];
            const idx = titles.indexOf(p.title);
            return idx > 0 ? titles[idx - 1] : null;
        }
        case 'hr-transfers': return p.hireYearsAgo > 8 ? '2' : p.hireYearsAgo > 4 ? '1' : '0';
        case 'hr-succession': return pickWeighted([
            { value: 'N/A', weight: 4 },
            { value: 'Ready 3+ yrs', weight: 3 },
            { value: 'Ready 1-2 yrs', weight: 2 },
            { value: 'Ready Now', weight: 1 },
            { value: 'Critical Successor', weight: 1 },
        ]);
        case 'hr-mentor': return p.seniority === 'Junior' || p.seniority === 'Mid' ? faker.person.fullName() : null;
        case 'hr-dev-plan': return p.seniority !== 'Lead' && faker.datatype.boolean({ probability: 0.6 }) ? 'true' : 'false';

        case 'cm-bg-status': return pickWeighted([
            { value: 'Clear', weight: 8 },
            { value: 'Pending', weight: 1 },
            { value: 'Expired', weight: 1 },
        ]);
        case 'cm-bg-date': return isoDaysAgo(faker.number.int({ min: 30, max: 720 })).slice(0, 10);
        case 'cm-drug-screen': return pickWeighted([
            { value: 'Clear', weight: 8 },
            { value: 'Pending', weight: 1 },
            { value: 'Expired', weight: 1 },
        ]);
        case 'cm-lic-expiry-status': return pickWeighted([
            { value: 'Current', weight: 8 },
            { value: 'Expiring 30d', weight: 2 },
            { value: 'Expired', weight: 1 },
        ]);
        case 'cm-coi-disclosed': return faker.datatype.boolean({ probability: 0.9 }) ? 'true' : 'false';
        case 'cm-coi-notes': return faker.datatype.boolean({ probability: 0.3 }) ? faker.helpers.arrayElement(coiNotes) : null;
        case 'cm-incidents': return pickWeighted([
            { value: '0', weight: 8 },
            { value: '1', weight: 2 },
            { value: '2', weight: 1 },
        ]);
        case 'cm-audit-findings': return pickWeighted([
            { value: '0', weight: 7 },
            { value: '1', weight: 2 },
            { value: '2', weight: 1 },
        ]);
        case 'cm-overall-grade': return pickWeighted([
            { value: 'A', weight: 4 },
            { value: 'B', weight: 5 },
            { value: 'C', weight: 2 },
            { value: 'D', weight: 1 },
        ]);
    }
    return undefined;
}
