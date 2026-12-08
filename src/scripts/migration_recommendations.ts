import sql from 'mssql';
import dotenv from 'dotenv';

dotenv.config({ override: true });

const config: sql.config = {
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
    server: process.env.DB_SERVER || 'localhost',
    database: process.env.DB_DATABASE,
    port: process.env.DB_PORT ? parseInt(process.env.DB_PORT) : undefined,
    options: {
        encrypt: false,
        trustServerCertificate: true,
        instanceName: 'MSSQLSERVER25'
    }
};

async function migrate() {
    try {
        console.log('Connecting to database...');
        const pool = await sql.connect(config);
        
        console.log('Creating DispatchSnapshots table...');
        await pool.request().query(`
            IF NOT EXISTS (SELECT * FROM sys.tables WHERE name = 'DispatchSnapshots')
            BEGIN
                CREATE TABLE DispatchSnapshots (
                    Id UNIQUEIDENTIFIER PRIMARY KEY DEFAULT NEWID(),
                    DispatchId NVARCHAR(50) NOT NULL FOREIGN KEY REFERENCES Dispatches(Id) ON DELETE CASCADE,
                    SnapshotText NVARCHAR(MAX),
                    Vector VARBINARY(MAX),
                    AuditBreakdown NVARCHAR(MAX),
                    CreatedAt DATETIME DEFAULT GETDATE()
                );
            END
        `);

        console.log('Creating v_SemanticEmployeeProfile view...');
        await pool.request().query(`
            CREATE OR ALTER VIEW v_SemanticEmployeeProfile AS
            SELECT 
                e.Id as EmployeeId,
                e.FirstName + ' ' + e.LastName as FullName,
                e.Title,
                e.Department,
                e.Status,
                (SELECT STRING_AGG(a.AttributeDisplayName + ': ' + rv.AttributeValue, ' | ') 
                 FROM ResourceAttributeValue rv 
                 JOIN ResourceAttribute a ON rv.AttributeId = a.AttributeId 
                 WHERE rv.EmployeeId = e.Id AND rv.Deleted = 0) as CustomFields,
                (SELECT STRING_AGG(ev.Title + ' at ' + ev.Location + ' (' + d.Position + ')', ' | ') 
                 FROM Dispatches d 
                 WHERE d.EmployeeId = e.Id AND d.Status = 'Completed') as DispatchHistory,
                e.HdcVector
            FROM Employees e;
        `);

        console.log('Migration completed successfully.');
        process.exit(0);
    } catch (err) {
        console.error('Migration failed:', err);
        process.exit(1);
    }
}

migrate();
