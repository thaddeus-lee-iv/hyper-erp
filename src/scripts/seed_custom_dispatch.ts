import sql from 'mssql';
import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
dotenv.config({ path: path.resolve(__dirname, '../../.env'), override: true });

const config: sql.config = {
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
    server: process.env.DB_SERVER || 'localhost',
    database: process.env.DB_DATABASE || 'HyperERP',
    port: parseInt(process.env.DB_PORT || '1433'),
    options: {
        encrypt: true,
        trustServerCertificate: true,
    },
};

const LETTER_GRADES = ['A+', 'A', 'A-', 'B+', 'B', 'B-', 'C+', 'C', 'C-', 'D', 'F'];
const DEPARTMENTS = ['Security', 'Logistics', 'AV Tech', 'Event Staff', 'Management'];
const CLIENT_LOCATIONS = ['Front Desk', 'Loading Dock', 'Main Hall', 'VIP Section', 'Perimeter'];
const STRATEGIC_ALIGNMENT = ['Low', 'Medium', 'High', 'Strategic Partner'];
const CLIENT_RANTINGS = [
    "Always late but does the job well.",
    "Excellent adherence to safety protocols.",
    "Requires constant supervision during night shifts.",
    "Top-tier performance, highly recommended for VIP events.",
    "Communication could be better, but technical skills are solid.",
    "Outstanding leadership during the last emergency call."
];

const FIELD_TYPES = {
    TEXT: 0, DATE: 1, DROPDOWN: 2, NUMBER: 3, CHECKBOX: 4, FOLDER: 10, CARD: 11
};

function getRandom<T>(arr: T[]): T {
    return arr[Math.floor(Math.random() * arr.length)];
}

async function getOrCreateField(pool: sql.ConnectionPool, name: string, type: number, parentId: number | null = null, options: any = null) {
    const result = await pool.request()
        .input('Name', sql.NVarChar, name)
        .input('Type', sql.Int, type)
        .input('ParentId', sql.Int, parentId)
        .input('Options', sql.NVarChar, options ? JSON.stringify(options) : null)
        .query(`
            DECLARE @ExistingID INT = (SELECT AttributeId FROM ResourceAttribute WHERE AttributeName = @Name AND (ParentAttributeId = @ParentId OR (ParentAttributeId IS NULL AND @ParentId IS NULL)));
            IF @ExistingID IS NULL
            BEGIN
                INSERT INTO ResourceAttribute (AttributeName, AttributeDisplayName, AttributeTypeId, ParentAttributeId, AttributeOptions)
                OUTPUT INSERTED.AttributeId
                VALUES (@Name, @Name, @Type, @ParentId, @Options)
            END
            ELSE
            BEGIN
                SELECT @ExistingID AS AttributeId
            END
        `);
    return result.recordset[0].AttributeId as number;
}

async function upsertValue(pool: sql.ConnectionPool, empId: string, fieldId: number, value: string) {
    await pool.request()
        .input('EmpId', sql.NVarChar, empId)
        .input('FieldId', sql.Int, fieldId)
        .input('Value', sql.NVarChar, value)
        .query(`
            IF NOT EXISTS (SELECT 1 FROM ResourceAttributeValue WHERE EmployeeId = @EmpId AND AttributeId = @FieldId)
                INSERT INTO ResourceAttributeValue (EmployeeId, AttributeId, AttributeValue, Updated) VALUES (@EmpId, @FieldId, @Value, GETDATE())
            ELSE
                UPDATE ResourceAttributeValue SET AttributeValue = @Value, Updated = GETDATE() WHERE EmployeeId = @EmpId AND AttributeId = @FieldId
        `);
}

async function seed() {
    try {
        console.log(`Connecting to database: ${config.server}/${config.database}...`);
        const pool = await sql.connect(config);

        console.log('Starting data seeding...');

        // Seed basic clients
        await pool.request().query(`
            IF NOT EXISTS (SELECT * FROM Clients WHERE Id = 'client-1')
            BEGIN
                INSERT INTO Clients (Id, Name) VALUES ('client-1', 'Acme Corp'), ('client-2', 'Global Industries'), ('client-3', 'Tech Solutions Inc.');
            END
        `);

        console.log('Seeding Semantic Events...');
        const baseEvents = [
            { Id: 'event-1', ClientId: 'client-1', Title: 'Annual Summit Security', Location: 'New York, NY', CallType: 'Event Security', Priority: 'High', Department: 'Security' },
            { Id: 'event-2', ClientId: 'client-2', Title: 'Product Launch 2026', Location: 'San Francisco, CA', CallType: 'Executive Protection', Priority: 'Critical', Department: 'Special Ops' },
            { Id: 'event-3', ClientId: 'client-3', Title: 'Conference Center AV Setup', Location: 'Chicago, IL', CallType: 'Tech Support', Priority: 'Medium', Department: 'AV Tech' }
        ];

        for (const evt of baseEvents) {
            const encodeRes = await fetch('http://127.0.0.1:5055/encode-row-weighted', {
                method: 'POST', headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    Department: { Value: evt.Department, Weight: 3 },
                    CallType: { Value: evt.CallType, Weight: 2 },
                    Location: { Value: evt.Location, Weight: 2 },
                    Priority: { Value: evt.Priority, Weight: 2 }
                })
            });
            const { hex } = await encodeRes.json();
            const vectorBuffer = Buffer.from(hex.replace('0x', ''), 'hex');
            
            await pool.request()
                .input('Id', sql.NVarChar, evt.Id).input('ClientId', sql.NVarChar, evt.ClientId).input('Title', sql.NVarChar, evt.Title).input('Location', sql.NVarChar, evt.Location).input('CallType', sql.NVarChar, evt.CallType).input('Priority', sql.NVarChar, evt.Priority).input('Department', sql.NVarChar, evt.Department).input('Vector', sql.VarBinary, vectorBuffer)
                .query(`
                    IF NOT EXISTS (SELECT 1 FROM Events WHERE Id = @Id)
                        INSERT INTO Events (Id, ClientId, Title, Location, CallType, Priority, Department, HdcVector) VALUES (@Id, @ClientId, @Title, @Location, @CallType, @Priority, @Department, @Vector)
                `);
        }

        console.log('Seeding Employees...');
        await pool.request().query(`
            IF NOT EXISTS (SELECT * FROM Employees WHERE Id = 'emp-1')
            BEGIN
                INSERT INTO Employees (Id, FirstName, LastName, Title, Phone, Email, Location, Status, SystemSetup, Department) VALUES
                ('emp-1', 'Jordan', 'Hayes', 'Operations Lead', '555-0101', 'jordan.hayes@example.com', 'New York, NY', 'ACTIVE', 'Pro Tier', 'Security'),
                ('emp-2', 'Sarah', 'Connor', 'Security Specialist', '555-0202', 'sarah@example.com', 'Los Angeles, CA', 'ACTIVE', 'Standard', 'Security'),
                ('emp-3', 'John', 'Wick', 'Tactical Lead', '555-0303', 'john@example.com', 'Chicago, IL', 'ACTIVE', 'High Performance', 'Security'),
                ('emp-4', 'Ellen', 'Ripley', 'HR Manager', '555-0404', 'ellen@example.com', 'Nostromo', 'ACTIVE', 'Enterprise', 'HR');
            END
        `);

        const employeesResult = await pool.request().query('SELECT Id FROM Employees');
        const employees = employeesResult.recordset;
        const clientsResult = await pool.request().query('SELECT * FROM Clients');
        const clients = clientsResult.recordset;

        console.log('Building Global Schema & Seeding Randomized Data...');
        
        // Root Folders
        const attrFolder = await getOrCreateField(pool, 'Employee Attributes', FIELD_TYPES.FOLDER);
        const clientFolder = await getOrCreateField(pool, 'Client Assignments & Data', FIELD_TYPES.FOLDER);

        // Attribute Card & Fields
        const certCard = await getOrCreateField(pool, 'Certifications', FIELD_TYPES.CARD, attrFolder);
        const fBackground = await getOrCreateField(pool, 'Background Check', FIELD_TYPES.CHECKBOX, certCard);
        const fCPR = await getOrCreateField(pool, 'CPR Certified', FIELD_TYPES.CHECKBOX, certCard);
        const fLicense = await getOrCreateField(pool, 'Security License Num', FIELD_TYPES.TEXT, certCard);
        const fUniform = await getOrCreateField(pool, 'Uniform Size', FIELD_TYPES.DROPDOWN, certCard, ['S', 'M', 'L', 'XL', 'XXL']);

        // Client-Specific Schema (Pre-build for all clients)
        const clientFieldMap: Record<string, any> = {};
        for (const client of clients) {
            const folderId = await getOrCreateField(pool, `Client File: ${client.Name}`, FIELD_TYPES.FOLDER, clientFolder);
            const perfCard = await getOrCreateField(pool, 'Performance Metrics', FIELD_TYPES.CARD, folderId);
            const detailCard = await getOrCreateField(pool, 'Detailed Ratings & Feedback', FIELD_TYPES.CARD, folderId);
            
            const fGrade = await getOrCreateField(pool, 'Overall Grade', FIELD_TYPES.DROPDOWN, perfCard, LETTER_GRADES);
            const fReliability = await getOrCreateField(pool, 'Reliability Score', FIELD_TYPES.NUMBER, perfCard);
            
            const fAlignment = await getOrCreateField(pool, 'Strategic Alignment', FIELD_TYPES.DROPDOWN, detailCard, STRATEGIC_ALIGNMENT);
            const fAdherence = await getOrCreateField(pool, 'Security Protocol Adherence', FIELD_TYPES.NUMBER, detailCard);
            const fRanting = await getOrCreateField(pool, 'Client Rantings', FIELD_TYPES.TEXT, detailCard);
            const fNotes = await getOrCreateField(pool, 'Internal Client Notes', FIELD_TYPES.TEXT, detailCard);
            const fAudit = await getOrCreateField(pool, 'Last Performance Audit', FIELD_TYPES.DATE, detailCard);
            
            clientFieldMap[client.Id] = { folderId, fGrade, fReliability, fAlignment, fAdherence, fRanting, fNotes, fAudit };
        }

        // Loop through employees and generate unique data
        for (const emp of employees) {
            // Attributes
            await upsertValue(pool, emp.Id, fBackground, Math.random() > 0.2 ? 'true' : 'false');
            await upsertValue(pool, emp.Id, fCPR, Math.random() > 0.5 ? 'true' : 'false');
            await upsertValue(pool, emp.Id, fLicense, `SEC-${Math.floor(Math.random() * 90000) + 10000}`);
            await upsertValue(pool, emp.Id, fUniform, getRandom(['S', 'M', 'L', 'XL', 'XXL']));

            // Client data
            const myClients = clients.sort(() => 0.5 - Math.random()).slice(0, Math.floor(Math.random() * 2) + 1);
            for (const client of myClients) {
                const fields = clientFieldMap[client.Id];
                await upsertValue(pool, emp.Id, fields.fGrade, getRandom(LETTER_GRADES));
                await upsertValue(pool, emp.Id, fields.fReliability, String(Math.floor(Math.random() * 40) + 60));
                
                await upsertValue(pool, emp.Id, fields.fAlignment, getRandom(STRATEGIC_ALIGNMENT));
                await upsertValue(pool, emp.Id, fields.fAdherence, String(Math.floor(Math.random() * 30) + 70));
                await upsertValue(pool, emp.Id, fields.fRanting, getRandom(CLIENT_RANTINGS));
                await upsertValue(pool, emp.Id, fields.fNotes, "Auto-generated internal assessment for client relationship.");
                await upsertValue(pool, emp.Id, fields.fAudit, new Date(Date.now() - Math.floor(Math.random() * 10000000000)).toISOString().split('T')[0]);
            }
        }

        console.log('Seeding Collections...');
        const stratCol = await pool.request().input('Name', sql.NVarChar, 'Strategic Initiatives').query(`
            IF NOT EXISTS (SELECT 1 FROM AttributeCollection WHERE CollectionName = @Name)
                INSERT INTO AttributeCollection (CollectionName, CreatedBy) OUTPUT INSERTED.CollectionId VALUES (@Name, 'Admin')
            ELSE
                SELECT CollectionId FROM AttributeCollection WHERE CollectionName = @Name
        `);
        const colId = stratCol.recordset[0].CollectionId;
        
        // Link attributes to collection
        await pool.request().input('ColId', sql.Int, colId).input('Fid', sql.Int, fBackground).query('IF NOT EXISTS (SELECT 1 FROM AttributeCollectionMember WHERE CollectionId = @ColId AND AttributeId = @Fid) INSERT INTO AttributeCollectionMember (CollectionId, AttributeId) VALUES (@ColId, @Fid)');
        await pool.request().input('ColId', sql.Int, colId).input('Fid', sql.Int, fLicense).query('IF NOT EXISTS (SELECT 1 FROM AttributeCollectionMember WHERE CollectionId = @ColId AND AttributeId = @Fid) INSERT INTO AttributeCollectionMember (CollectionId, AttributeId) VALUES (@ColId, @Fid)');

        console.log('Seeding Dispatches...');
        const eventsResult = await pool.request().query('SELECT Id FROM Events');
        const events = eventsResult.recordset;
        
        for (let i = 0; i < 20; i++) {
            const emp = getRandom(employees);
            const evt = getRandom(events);
            const id = `disp-seed-${emp.Id}-${evt.Id}-${i}`;
            await pool.request().input('Id', sql.NVarChar, id).input('EmpId', sql.NVarChar, emp.Id).input('EvtId', sql.NVarChar, evt.Id).query(`
                IF NOT EXISTS (SELECT 1 FROM Dispatches WHERE Id = @Id)
                    INSERT INTO Dispatches (Id, EmployeeId, EventId, Status) VALUES (@Id, @EmpId, @EvtId, 'Scheduled')
            `);
        }

        console.log('Generating Semantic Vectors for all fields...');
        await updateFieldVectors(pool);

        console.log('Seeding successfully completed!');
        await pool.close();
        process.exit(0);
    } catch (err) {
        console.error('Seeding failed:', err);
        process.exit(1);
    }
}

async function updateFieldVectors(pool: sql.ConnectionPool) {
    const HDC_URL = process.env.HDC_ENGINE_URL || 'http://localhost:5055';
    const fieldsRes = await pool.request().query(`
        SELECT 
            ra.AttributeId, 
            ra.AttributeDisplayName,
            ra.AttributeTypeId,
            ra.AttributeOptions,
            fol.AttributeDisplayName as FolderName,
            c.AttributeDisplayName as CardName
        FROM ResourceAttribute ra
        LEFT JOIN ResourceAttribute c ON ra.ParentAttributeId = c.AttributeId AND c.AttributeTypeId = 11
        LEFT JOIN ResourceAttribute fol ON c.ParentAttributeId = fol.AttributeId AND fol.AttributeTypeId = 10
        WHERE ra.AttributeTypeId NOT IN (10, 11)
    `);
    const fields = fieldsRes.recordset;

    const typeName: Record<number, string> = {
        [FIELD_TYPES.TEXT]: 'Text', [FIELD_TYPES.DATE]: 'Date',
        [FIELD_TYPES.DROPDOWN]: 'Dropdown', [FIELD_TYPES.NUMBER]: 'Number',
        [FIELD_TYPES.CHECKBOX]: 'Checkbox',
    };

    console.log(`Updating vectors for ${fields.length} attributes...`);

    for (const field of fields) {
        try {
            const seqPath: string[] = [];
            if (field.FolderName) seqPath.push(field.FolderName);
            if (field.CardName) seqPath.push(field.CardName);

            const response = await fetch(`${HDC_URL}/encode-context-packet`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    Fields: {
                        DisplayName: { Value: field.AttributeDisplayName, Weight: 3 },
                        Name: { Value: field.AttributeDisplayName, Weight: 2 },
                        TypeName: { Value: typeName[field.AttributeTypeId] || 'Text', Weight: 2 },
                        Options: { Value: field.AttributeOptions || '', Weight: 1 }
                    },
                    SequencePath: seqPath,
                    SequenceWeight: 2
                })
            });

            if (response.ok) {
                const data: any = await response.json();
                const vectorHex = data.hex;
                await pool.request()
                    .input('Id', sql.Int, field.AttributeId)
                    .input('Vector', sql.VarBinary, Buffer.from(vectorHex.slice(2), 'hex'))
                    .query('UPDATE ResourceAttribute SET HdcVector = @Vector WHERE AttributeId = @Id');
            } else {
                console.warn(`Failed to encode attribute ${field.AttributeDisplayName}: ${response.statusText}`);
            }
        } catch (e) {
            console.error(`Error encoding attribute ${field.AttributeDisplayName}:`, e);
        }
    }
}

seed();
