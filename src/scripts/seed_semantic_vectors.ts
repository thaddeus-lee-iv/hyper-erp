import mssql from 'mssql';
import * as dotenv from 'dotenv';
import * as path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Load environment variables configured in .env
dotenv.config({ path: path.resolve(__dirname, '../../.env'), override: true });

const HDC_ENGINE_URL = process.env.HDC_ENGINE_URL || 'http://localhost:5055';

const sqlConfig: mssql.config = {
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
    database: process.env.DB_DATABASE,
    server: process.env.DB_SERVER || 'localhost',
    port: process.env.DB_PORT ? parseInt(process.env.DB_PORT) : undefined,
    pool: {
        max: 10,
        min: 0,
        idleTimeoutMillis: 30000
    },
    options: {
        encrypt: true, // for azure
        trustServerCertificate: true // change to true for local dev / self-signed certs
    }
};

interface AttributeContext {
    AttributeId: number;
    Name: string;
    DisplayName: string;
    TypeId: number;
    TypeName: string;
    Options: string | null;
    IsCalculated: boolean;
    IsIntegrated: boolean;
    CardName: string | null;
    FolderName: string | null;
}

export async function seedSemanticVectors() {
    console.log(`Starting Semantic Vector Seeding... connecting to ${sqlConfig.server}`);
    
    let pool: mssql.ConnectionPool | null = null;
    try {
        pool = await mssql.connect(sqlConfig);
        console.log("Connected to database successfully. Updating v_SemanticEmployeeProfile view...");

        await pool.request().query(`
            CREATE OR ALTER VIEW v_SemanticEmployeeProfile AS
            SELECT 
                e.Id as EmployeeId,
                e.FirstName, 
                e.LastName, 
                e.Title, 
                e.Department, 
                e.Location,
                e.Status,
                e.HdcVector,
                ISNULL((
                    SELECT STRING_AGG(
                        CAST(
                            evt.Title + ' [' + ISNULL(evt.CallType, '') + ' | ' + ISNULL(evt.Department, '') + ' | ' + ISNULL(evt.Location, '') + ' | ' + ISNULL(evt.Priority, '') + '] (End: ' + ISNULL(CONVERT(VARCHAR, d.DateReleased, 23), 'OPEN') + ')'
                            AS VARCHAR(MAX)
                        ), ' | '
                    ) 
                    FROM Dispatches d 
                    JOIN Events evt ON d.EventId = evt.Id 
                    WHERE d.EmployeeId = e.Id AND d.Deleted = 0
                ), 'No History') as DispatchHistory,
                ISNULL((
                    SELECT STRING_AGG(CAST('[' + ISNULL(fol.AttributeDisplayName, 'ROOT') + ' > ' + ISNULL(c.AttributeDisplayName, 'CORE') + '] ' + a.AttributeDisplayName + ': ' + ISNULL(rv.AttributeValue, 'N/A') AS VARCHAR(MAX)), ' | ') 
                    FROM ResourceAttributeValue rv 
                    JOIN ResourceAttribute a ON rv.AttributeId = a.AttributeId 
                    LEFT JOIN ResourceAttribute c ON a.ParentAttributeId = c.AttributeId AND c.AttributeTypeId = 11
                    LEFT JOIN ResourceAttribute fol ON c.ParentAttributeId = fol.AttributeId AND fol.AttributeTypeId = 10
                    WHERE rv.EmployeeId = e.Id AND rv.Deleted = 0
                ), 'No Skills') as CustomFields
            FROM Employees e;
        `);
        console.log("v_SemanticEmployeeProfile view updated. Fetching context view...");

        // Fetch all attributes from the context view
        const result = await pool.request().query<AttributeContext>(`SELECT * FROM vw_ResourceAttributeContext`);
        const fields = result.recordset;
        console.log(`Found ${fields.length} ResourceAttributes to process...`);

        let successCount = 0;
        let failCount = 0;

        for (const field of fields) {
            try {
                // 1. Build the Path Sequence (Root -> Card)
                const sequencePath: string[] = [];
                if (field.FolderName) sequencePath.push(field.FolderName);
                if (field.CardName) sequencePath.push(field.CardName);
                
                // 2. Build the Weighted Field Properties
                const payload = {
                    Fields: {
                        "DisplayName": { Value: field.DisplayName, Weight: 3 },
                        "Name": { Value: field.Name, Weight: 2 },
                        "TypeName": { Value: field.TypeName, Weight: 2 },
                        "Options": { Value: field.Options || "", Weight: 1 }
                    },
                    SequencePath: sequencePath.length > 0 ? sequencePath : null,
                    SequenceWeight: 2 // Give structural hierarchy significant gravity
                };

                // 3. Request Hybrid Encoding from .NET Engine
                const response = await fetch(`${HDC_ENGINE_URL}/encode-context-packet`, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify(payload)
                });
                
                if (!response.ok) {
                    throw new Error(`Engine returned ${response.status}: ${await response.text()}`);
                }

                const data: any = await response.json();
                const hexString = data.hex; // e.g. "0xABC123..."

                if (!hexString || !hexString.startsWith('0x')) {
                    throw new Error(`Invalid hex returned: ${hexString}`);
                }

                // 4. Update the Database with the resulting Hash
                // Strip the 0x for the CONVERT function if using inline string or just pass buffer
                const bufferHex = Buffer.from(hexString.replace('0x', ''), 'hex');

                await pool.request()
                    .input('FieldId', mssql.Int, field.AttributeId)
                    .input('HdcVector', mssql.VarBinary(1024), bufferHex)
                    .query(`
                        UPDATE ResourceAttribute
                        SET HdcVector = @HdcVector
                        WHERE AttributeId = @FieldId
                    `);

                successCount++;
                if (successCount % 50 === 0) {
                    console.log(`Processed ${successCount}/${fields.length}...`);
                }
            } catch (err: any) {
                console.error(`Failed to seed vector for AttributeId ${field.AttributeId}:`, err.message);
                failCount++;
            }
        }

        console.log(`\nEAV Attribute Seeding Complete!`);
        console.log(`Successfully Updated: ${successCount}`);
        console.log(`Failed: ${failCount}`);

        // Re-encode all Events using the aligned 4-slot weighted row space
        const eventsRes = await pool.request().query(`SELECT Id, Department, CallType, Location, Priority FROM Events`);
        const events = eventsRes.recordset;
        console.log(`\nRe-encoding ${events.length} Events in aligned weighted row space...`);
        let eventSuccess = 0;
        for (const evt of events) {
            const resp = await fetch(`${HDC_ENGINE_URL}/encode-row-weighted`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    Department: { Value: evt.Department || '', Weight: 3 },
                    CallType: { Value: evt.CallType || '', Weight: 2 },
                    Location: { Value: evt.Location || '', Weight: 2 },
                    Priority: { Value: evt.Priority || '', Weight: 2 }
                })
            });
            if (resp.ok) {
                const { hex } = await resp.json() as { hex: string };
                const bufferHex = Buffer.from(hex.replace(/^0x/, ''), 'hex');
                await pool.request()
                    .input('Id', mssql.NVarChar, evt.Id)
                    .input('HdcVector', mssql.VarBinary(1024), bufferHex)
                    .query(`UPDATE Events SET HdcVector = @HdcVector WHERE Id = @Id`);
                eventSuccess++;
            }
        }
        console.log(`Updated ${eventSuccess}/${events.length} Event vectors.`);

    } catch (err) {
        console.error("Critical Execution Error:", err);
    } finally {
        if (pool) {
            await pool.close();
            console.log("Database connection closed.");
        }
    }
}

// Automatically Execute if script is run directly
if (import.meta.url.startsWith('file:')) {
    const modulePath = fileURLToPath(import.meta.url);
    if (process.argv[1] === modulePath || process.argv[1].endsWith('seed_semantic_vectors.ts')) {
        seedSemanticVectors();
    }
}
