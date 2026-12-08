/**
 * seed_massive.ts
 *
 * Multi-industry preset dataset generator for HyperERP.
 *
 * Usage:
 *   npx tsx src/scripts/seed_massive.ts                  # Preset 1 (default): staffing
 *   npx tsx src/scripts/seed_massive.ts --preset=staffing
 *   npx tsx src/scripts/seed_massive.ts --preset=trucking
 *
 * Generates a curated, patterned dataset against the single SQL Server EAV schema:
 *   - 144 workers across 8 divisions (18 per division)
 *   - 48 open events/orders (6 per division) with 4-slot weighted HDC vectors
 *   - Folder > Card > Field hierarchy + per-account program folders
 *   - Historical UpdatedBy/Updated stamps so Suggested Collections light up
 *   - Path-aware HDC field vectors via /encode-context-packet using SequencePath
 */

import sql from 'mssql';
import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';
import { faker } from '@faker-js/faker';
import { STAFFING_PRESET } from './presets/staffing.js';
import { TRUCKING_PRESET } from './presets/trucking.js';
import { pickWeighted } from './presets/shared.js';
import { EmployeePlan, FIELD_TYPES, FolderDef, SeedPreset, isoDaysAgo } from './presets/types.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
dotenv.config({ path: path.resolve(__dirname, '../../.env'), override: true });

const config: sql.config = {
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
    server: process.env.DB_SERVER || 'localhost',
    database: process.env.DB_DATABASE || 'HyperERP',
    port: parseInt(process.env.DB_PORT || '1433'),
    options: { encrypt: true, trustServerCertificate: true },
    pool: { max: 25, min: 0, idleTimeoutMillis: 30000 }
};

const HDC_URL = process.env.HDC_ENGINE_URL || 'http://127.0.0.1:5055';

const PRESETS: Record<string, SeedPreset> = {
    staffing: STAFFING_PRESET,
    trucking: TRUCKING_PRESET,
};

const presetArg = process.argv.find(a => a.startsWith('--preset='))?.split('=')[1]?.toLowerCase() || 'staffing';
const PRESET: SeedPreset = PRESETS[presetArg];
if (!PRESET) {
    console.error(`Unknown preset "${presetArg}". Valid presets: ${Object.keys(PRESETS).join(', ')}`);
    process.exit(1);
}

// Stable PRNG so each preset reproduces the exact same dataset shape on every run.
faker.seed(20260421);

const STATE_CITIES: { state: string; city: string }[] = [
    { state: 'NY', city: 'Buffalo' },
    { state: 'NY', city: 'Albany' },
    { state: 'FL', city: 'Tampa' },
    { state: 'FL', city: 'Orlando' },
    { state: 'GA', city: 'Atlanta' },
    { state: 'IL', city: 'Chicago' },
    { state: 'OH', city: 'Columbus' },
    { state: 'TX', city: 'Houston' },
    { state: 'TX', city: 'Dallas' },
    { state: 'AZ', city: 'Phoenix' },
    { state: 'CA', city: 'Sacramento' },
    { state: 'CA', city: 'Fresno' },
    { state: 'WA', city: 'Seattle' },
];

const NUM_EMPLOYEES_PER_DEPT = 18; // 18 * 8 divisions = 144 personnel
const NUM_EVENTS_PER_DEPT = 6;     // 6 * 8 divisions = 48 open events/orders
const MIN_DISPATCHES_PER_EMP = 2;
const MAX_DISPATCHES_PER_EMP = 6;
const MAX_PARALLEL_ENCODES = 16;

function chunk<T>(arr: T[], size: number): T[][] {
    const out: T[][] = [];
    for (let i = 0; i < arr.length; i += size) out.push(arr.slice(i, i + size));
    return out;
}

const e = (v: unknown) => (v === null || v === undefined ? '' : String(v).replace(/'/g, "''"));

async function pmap<T, R>(items: T[], limit: number, fn: (t: T, i: number) => Promise<R>): Promise<R[]> {
    const out: R[] = new Array(items.length);
    let next = 0;
    const workers = Array.from({ length: Math.min(limit, items.length) }, async () => {
        while (true) {
            const i = next++;
            if (i >= items.length) return;
            out[i] = await fn(items[i], i);
        }
    });
    await Promise.all(workers);
    return out;
}

function zeroHex(): string {
    return '0x' + '00'.repeat(1024);
}

async function encodeContextPacket(
    fields: Record<string, { value: string; weight: number }>,
    sequencePath: string[] | null,
    sequenceWeight = 2
): Promise<string> {
    try {
        const payload = {
            Fields: Object.fromEntries(
                Object.entries(fields).map(([k, v]) => [k, { Value: v.value, Weight: v.weight }])
            ),
            SequencePath: sequencePath && sequencePath.length > 0 ? sequencePath : null,
            SequenceWeight: sequenceWeight,
        };
        const res = await fetch(`${HDC_URL}/encode-context-packet`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload),
        });
        if (!res.ok) throw new Error(`HDC ${res.status}`);
        const data = await res.json() as { hex?: string };
        return data.hex || zeroHex();
    } catch {
        return zeroHex();
    }
}

async function encodeRowWeighted(row: Record<string, { Value: string; Weight: number }>): Promise<string> {
    try {
        const res = await fetch(`${HDC_URL}/encode-row-weighted`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(row),
        });
        if (!res.ok) throw new Error(`HDC ${res.status}`);
        const data = await res.json() as { hex?: string };
        return data.hex || zeroHex();
    } catch {
        return zeroHex();
    }
}

function planEmployees(): EmployeePlan[] {
    const plans: EmployeePlan[] = [];
    let n = 1;
    for (const dept of PRESET.departments) {
        for (let i = 0; i < NUM_EMPLOYEES_PER_DEPT; i++) {
            const firstName = faker.person.firstName();
            const lastName = faker.person.lastName();
            const titles = PRESET.deptTitles[dept] || ['Specialist'];
            const seniorityIdx = pickWeighted([
                { value: 0, weight: 5 },
                { value: 1, weight: 6 },
                { value: 2, weight: 4 },
                { value: 3, weight: 2 },
            ]);
            const title = titles[Math.min(seniorityIdx, titles.length - 1)];
            const seniority = (['Junior', 'Mid', 'Senior', 'Lead'] as const)[Math.min(seniorityIdx, 3)];
            const place = faker.helpers.arrayElement(STATE_CITIES);
            const id = `emp-${String(n).padStart(4, '0')}`;
            n++;

            const candidateClients = PRESET.clients.filter(c => PRESET.clientFitsDept(c, dept));
            const fallbackClients = candidateClients.length > 0 ? candidateClients : PRESET.clients;
            const clientCount = faker.number.int({ min: 1, max: Math.min(3, fallbackClients.length) });
            const assignedClients = faker.helpers.arrayElements(fallbackClients, clientCount).map(c => c.id);
            const email = `${firstName}.${lastName}@${PRESET.emailDomain}`.toLowerCase().replace(/[^a-z0-9.@]/g, '');

            plans.push({
                id,
                firstName,
                lastName,
                department: dept,
                title,
                location: `${place.city}, ${place.state}`,
                state: place.state,
                email,
                phone: faker.phone.number({ style: 'national' }),
                hireYearsAgo: faker.number.int({ min: 1, max: 20 }),
                seniority,
                assignedClients,
                rapidReady: dept === PRESET.rapidReadyDept ? true : faker.datatype.boolean({ probability: 0.3 }),
                spanish: pickWeighted([
                    { value: 'None' as const, weight: 6 },
                    { value: 'Conversational' as const, weight: 3 },
                    { value: 'Business' as const, weight: 2 },
                    { value: 'Native' as const, weight: 2 },
                ]),
                contactMethods: [
                    { type: 'Work Email', value: email, verified: true },
                    { type: 'Mobile', value: faker.phone.number({ style: 'national' }), verified: faker.datatype.boolean({ probability: 0.85 }) },
                    { type: PRESET.pagerLabel, value: faker.string.numeric(7), verified: dept === PRESET.rapidReadyDept },
                ],
            });
        }
    }
    return plans;
}

async function wipe(pool: sql.ConnectionPool) {
    const wipeOrder = [
        'ResourceAttributeValue',
        'AttributeCollectionMember',
        'AttributeCollectionAccess',
        'AttributeCollection',
        'Dispatches',
        'ContactMethods',
        'Employees',
        'Events',
        'Clients',
        'ResourceAttribute',
    ];
    for (const t of wipeOrder) {
        try { await pool.request().query(`DELETE FROM ${t};`); }
        catch (err) { console.warn(`Skip wipe ${t}:`, (err as Error).message); }
    }
}

async function seedClients(pool: sql.ConnectionPool) {
    const vals = PRESET.clients.map(c => `('${e(c.id)}', '${e(c.name)}')`).join(', ');
    await pool.request().query(`INSERT INTO Clients (Id, Name) VALUES ${vals}`);
}

async function seedEmployees(pool: sql.ConnectionPool, plans: EmployeePlan[]) {
    for (const c of chunk(plans, 200)) {
        const vals = c.map(p => `(
            '${e(p.id)}', '${e(p.firstName)}', '${e(p.lastName)}', '${e(p.title)}',
            '${e(p.phone)}', '${e(p.email)}', '${e(p.location)}',
            'ACTIVE', '${e(PRESET.systemSetupTier)}', '${e(p.department)}'
        )`).join(', ');
        await pool.request().query(`
            INSERT INTO Employees (Id, FirstName, LastName, Title, Phone, Email, Location, Status, SystemSetup, Department)
            VALUES ${vals}
        `);
    }
    for (const p of plans) {
        for (const cm of p.contactMethods) {
            await pool.request()
                .input('EmpId', sql.NVarChar, p.id)
                .input('Type', sql.NVarChar, cm.type)
                .input('Value', sql.NVarChar, cm.value)
                .input('Verified', sql.Bit, cm.verified ? 1 : 0)
                .query(`INSERT INTO ContactMethods (EmployeeId, Type, Value, Verified) VALUES (@EmpId, @Type, @Value, @Verified)`);
        }
    }
}

interface EventRow {
    id: string;
    clientId: string;
    department: string;
    callType: string;
    priority: string;
    location: string;
    title: string;
}

async function seedEvents(pool: sql.ConnectionPool): Promise<EventRow[]> {
    const events: EventRow[] = [];
    let n = 1;
    for (const dept of PRESET.departments) {
        const fitClients = PRESET.clients.filter(c => PRESET.clientFitsDept(c, dept));
        const clientPool = fitClients.length > 0 ? fitClients : PRESET.clients;
        const callTypes = PRESET.deptCallTypes[dept] || ['Standard Assignment'];

        for (let i = 0; i < NUM_EVENTS_PER_DEPT; i++) {
            const client = faker.helpers.arrayElement(clientPool);
            const place = faker.helpers.arrayElement(STATE_CITIES);
            const callType = faker.helpers.arrayElement(callTypes);
            const priority = pickWeighted([
                { value: 'Low', weight: 2 },
                { value: 'Medium', weight: 4 },
                { value: 'High', weight: 3 },
                { value: 'Critical', weight: 2 },
            ]);
            events.push({
                id: `evt-${String(n).padStart(4, '0')}`,
                clientId: client.id,
                department: dept,
                callType,
                priority,
                location: `${place.city}, ${place.state}`,
                title: PRESET.eventTitleFor(dept, callType, place.city, place.state, client.name),
            });
            n++;
        }
    }

    const hexes = await pmap(events, MAX_PARALLEL_ENCODES, evt => encodeRowWeighted({
        Department: { Value: evt.department, Weight: 3 },
        CallType: { Value: evt.callType, Weight: 2 },
        Location: { Value: evt.location, Weight: 2 },
        Priority: { Value: evt.priority, Weight: 2 },
    }));

    for (let i = 0; i < events.length; i++) {
        const evt = events[i];
        await pool.request()
            .input('Id', sql.NVarChar, evt.id)
            .input('ClientId', sql.NVarChar, evt.clientId)
            .input('Title', sql.NVarChar, evt.title)
            .input('Location', sql.NVarChar, evt.location)
            .input('CallType', sql.NVarChar, evt.callType)
            .input('Priority', sql.NVarChar, evt.priority)
            .input('Department', sql.NVarChar, evt.department)
            .input('Vector', sql.VarBinary(1024), Buffer.from(hexes[i].replace(/^0x/, ''), 'hex'))
            .query(`INSERT INTO Events (Id, ClientId, Title, Location, CallType, Priority, Department, HdcVector)
                    VALUES (@Id, @ClientId, @Title, @Location, @CallType, @Priority, @Department, @Vector)`);
    }
    return events;
}

async function seedDispatches(pool: sql.ConnectionPool, plans: EmployeePlan[], events: EventRow[]) {
    type DRow = { id: string; empId: string; evtId: string; status: string; pos: string; arrived: string; rate: number; rateType: string };
    const rows: DRow[] = [];
    let dn = 1;
    for (const p of plans) {
        const fit = events.filter(ev => ev.department === p.department && p.assignedClients.includes(ev.clientId));
        const pool2 = fit.length > 0 ? fit : events.filter(ev => ev.department === p.department);
        const count = faker.number.int({ min: MIN_DISPATCHES_PER_EMP, max: MAX_DISPATCHES_PER_EMP });
        const picks = faker.helpers.arrayElements(pool2, Math.min(count, pool2.length));
        for (const ev of picks) {
            const completed = faker.datatype.boolean({ probability: 0.85 });
            rows.push({
                id: `disp-${String(dn).padStart(5, '0')}`,
                empId: p.id,
                evtId: ev.id,
                status: completed ? 'Completed' : 'Active',
                pos: p.title,
                arrived: isoDaysAgo(faker.number.int({ min: 1, max: 360 })),
                rate: faker.number.float({ min: 32, max: 115, fractionDigits: 2 }),
                rateType: faker.helpers.arrayElement(['Hourly', 'Per Diem']),
            });
            dn++;
        }
    }
    for (const c of chunk(rows, 300)) {
        const vals = c.map(r => `(
            '${e(r.id)}', '${e(r.empId)}', '${e(r.evtId)}',
            '${e(r.status)}', '${e(r.pos)}', '${r.arrived}',
            '${e(r.rateType)}', ${r.rate}
        )`).join(', ');
        await pool.request().query(`
            INSERT INTO Dispatches (Id, EmployeeId, EventId, Status, Position, DateArrived, RateType, Rate)
            VALUES ${vals}
        `);
    }
}

interface InsertedField {
    id: number;
    key: string;
    name: string;
    type: number;
    folderName: string;
    cardName: string;
    options?: string[];
    isCalculated?: boolean;
    isIntegrated?: boolean;
}

async function insertField(
    pool: sql.ConnectionPool,
    name: string,
    type: number,
    parentId: number | null,
    options?: string[],
    isCalculated?: boolean,
    isIntegrated?: boolean,
): Promise<number> {
    const res = await pool.request()
        .input('Name', sql.NVarChar, name)
        .input('Display', sql.NVarChar, name)
        .input('Type', sql.Int, type)
        .input('Parent', sql.Int, parentId)
        .input('Options', sql.NVarChar, options && options.length ? JSON.stringify(options) : null)
        .input('Calc', sql.Bit, isCalculated ? 1 : 0)
        .input('Integ', sql.Bit, isIntegrated ? 1 : 0)
        .query(`
            INSERT INTO ResourceAttribute
                (AttributeName, AttributeDisplayName, AttributeTypeId,
                 ParentAttributeId, AttributeOptions, IsCalculated, IsIntegrated)
            OUTPUT INSERTED.AttributeId
            VALUES (@Name, @Display, @Type, @Parent, @Options, @Calc, @Integ)
        `);
    return res.recordset[0].AttributeId as number;
}

async function seedFolderTree(pool: sql.ConnectionPool, folder: FolderDef): Promise<InsertedField[]> {
    const folderId = await insertField(pool, folder.name, FIELD_TYPES.FOLDER, null);
    const fields: InsertedField[] = [];
    for (const card of folder.cards) {
        const cardId = await insertField(pool, card.name, FIELD_TYPES.CARD, folderId);
        for (const f of card.fields) {
            const fid = await insertField(pool, f.name, f.type, cardId, f.options, f.isCalculated, f.isIntegrated);
            fields.push({
                id: fid,
                key: f.key,
                name: f.name,
                type: f.type,
                folderName: folder.name,
                cardName: card.name,
                options: f.options,
                isCalculated: f.isCalculated,
                isIntegrated: f.isIntegrated,
            });
        }
    }
    return fields;
}

interface ValueRow {
    empId: string;
    fieldId: number;
    value: string;
    updated: string;
    updatedBy: string;
}

function planValues(plans: EmployeePlan[], allFields: InsertedField[]): ValueRow[] {
    const out: ValueRow[] = [];
    for (const p of plans) {
        const operators = [
            `mgr-${p.department.toLowerCase().replace(/[^a-z]/g, '').slice(0, 8)}`,
            `hr-${p.state.toLowerCase()}`,
            'system-integration',
        ];
        const myDeptFolderName = PRESET.deptSpecializationFolders[p.department]?.name || '';

        for (const f of allFields) {
            if (f.key.startsWith('cl-')) {
                const code = f.key.split('-')[1];
                const isAssigned = p.assignedClients.some(cid => PRESET.clients.find(c => c.id === cid)?.programCode === code);
                if (!isAssigned && !f.key.endsWith('-restricted')) continue;
            }

            if (f.folderName.endsWith('Specialization') && f.folderName !== myDeptFolderName) continue;

            const v = PRESET.generateFieldValue(p, f.key, f.options);
            if (v === null) continue;

            const updatedBy = f.isCalculated || f.isIntegrated
                ? 'system-integration'
                : f.folderName.startsWith('Account Program') || f.folderName.startsWith('Shipper Program')
                    ? operators[0]
                    : f.folderName === 'HR Records' || f.folderName === 'Personal Info'
                        ? operators[1]
                        : f.folderName === myDeptFolderName
                            ? operators[0]
                            : faker.helpers.arrayElement(operators);

            out.push({
                empId: p.id,
                fieldId: f.id,
                value: v,
                updated: isoDaysAgo(faker.number.int({ min: 0, max: 180 })),
                updatedBy,
            });
        }
    }
    return out;
}

async function insertValues(pool: sql.ConnectionPool, rows: ValueRow[]) {
    for (const c of chunk(rows, 250)) {
        const vals = c.map(r => `(
            '${e(r.empId)}', ${r.fieldId}, '${e(r.value)}', '${r.updated}', '${e(r.updatedBy)}'
        )`).join(', ');
        await pool.request().query(`
            INSERT INTO ResourceAttributeValue (EmployeeId, AttributeId, AttributeValue, Updated, UpdatedBy)
            VALUES ${vals}
        `);
    }
}

async function seedCollections(pool: sql.ConnectionPool, allFields: InsertedField[]) {
    const byKey = new Map(allFields.map(f => [f.key, f]));
    for (const c of PRESET.curatedCollections) {
        const colRes = await pool.request()
            .input('Name', sql.NVarChar, c.name)
            .input('By', sql.NVarChar, c.createdBy)
            .query(`INSERT INTO AttributeCollection (CollectionName, CreatedBy)
                    OUTPUT INSERTED.CollectionId
                    VALUES (@Name, @By)`);
        const colId: number = colRes.recordset[0].CollectionId;

        for (const k of c.keys) {
            const f = byKey.get(k);
            if (!f) continue;
            await pool.request()
                .input('Col', sql.Int, colId)
                .input('Fid', sql.Int, f.id)
                .query(`INSERT INTO AttributeCollectionMember (CollectionId, AttributeId)
                        VALUES (@Col, @Fid)`);
        }
        for (const u of c.sharedWith) {
            await pool.request()
                .input('Col', sql.Int, colId)
                .input('User', sql.NVarChar, u.userId)
                .input('Access', sql.NVarChar, u.access)
                .query(`INSERT INTO AttributeCollectionAccess (CollectionId, AppUserId, AccessType)
                        VALUES (@Col, @User, @Access)`);
        }
    }
}

async function vectorizeFields(pool: sql.ConnectionPool, allFields: InsertedField[]) {
    const typeName: Record<number, string> = {
        [FIELD_TYPES.TEXT]: 'Text',
        [FIELD_TYPES.DATE]: 'Date',
        [FIELD_TYPES.DROPDOWN]: 'Dropdown',
        [FIELD_TYPES.NUMBER]: 'Number',
        [FIELD_TYPES.CHECKBOX]: 'Checkbox',
    };

    const hexes = await pmap(allFields, MAX_PARALLEL_ENCODES, async f => {
        const seqPath: string[] = [];
        if (f.folderName) seqPath.push(f.folderName);
        if (f.cardName) seqPath.push(f.cardName);
        return encodeContextPacket({
            DisplayName: { value: f.name, weight: 3 },
            Name: { value: f.name, weight: 2 },
            TypeName: { value: typeName[f.type] || 'Text', weight: 2 },
            Options: { value: (f.options || []).join('|'), weight: 1 },
        }, seqPath, 2);
    });

    for (let i = 0; i < allFields.length; i++) {
        const f = allFields[i];
        const buf = Buffer.from(hexes[i].replace(/^0x/, ''), 'hex');
        await pool.request()
            .input('Id', sql.Int, f.id)
            .input('Vec', sql.VarBinary(1024), buf)
            .query(`UPDATE ResourceAttribute SET HdcVector = @Vec WHERE AttributeId = @Id`);
    }
}

async function seed() {
    const started = Date.now();
    console.log(`Using preset: ${PRESET.id} (${PRESET.label})`);
    const pool = await sql.connect(config);
    try {
        console.log('1. Wiping existing data...');
        await wipe(pool);

        console.log('2. Seeding accounts...');
        await seedClients(pool);

        console.log('3. Planning personnel...');
        const employees = planEmployees();
        console.log(`   -> ${employees.length} personnel across ${PRESET.departments.length} divisions`);

        console.log('4. Seeding personnel + contact methods...');
        await seedEmployees(pool, employees);

        console.log('5. Seeding events/orders with HDC row vectors...');
        const events = await seedEvents(pool);
        console.log(`   -> ${events.length} events`);

        console.log('6. Seeding dispatches...');
        await seedDispatches(pool, employees, events);

        console.log('7. Building nested EAV attribute schema...');
        const schemaFolders: FolderDef[] = [
            ...PRESET.commonFolders,
            ...Object.values(PRESET.deptSpecializationFolders),
            ...PRESET.clients.map(c => PRESET.buildClientFolder(c)),
        ];
        const allFields: InsertedField[] = [];
        for (const f of schemaFolders) {
            allFields.push(...await seedFolderTree(pool, f));
        }
        console.log(`   -> ${allFields.length} leaf fields across ${schemaFolders.length} root folders`);

        console.log('8. Generating patterned field values...');
        const values = planValues(employees, allFields);
        console.log(`   -> ${values.length} value rows`);
        await insertValues(pool, values);

        console.log('9. Seeding curated collections...');
        await seedCollections(pool, allFields);

        console.log('10. Encoding HDC vectors for fields (path-aware context packets)...');
        await vectorizeFields(pool, allFields);

        console.log(`Done in ${((Date.now() - started) / 1000).toFixed(1)}s`);
    } catch (err) {
        console.error('Seeding failed:', err);
        process.exitCode = 1;
    } finally {
        await pool.close();
    }
}

seed().then(() => process.exit(process.exitCode || 0));
