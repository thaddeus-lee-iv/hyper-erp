import sql from 'mssql';
import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

dotenv.config({ path: path.resolve(__dirname, '../../.env'), override: true });

const config = {
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
    server: process.env.DB_SERVER,
    port: process.env.DB_PORT ? parseInt(process.env.DB_PORT) : undefined,
    database: process.env.DB_DATABASE, // Connect to target database
    options: {
        encrypt: true,
        trustServerCertificate: true,
    },
};

async function checkVersion() {
    try {
        console.log(`Connecting to ${config.server} / ${config.database}...`);
        const pool = await sql.connect(config);
        const result = await pool.request().query('SELECT @@VERSION as version');
        console.log('SQL Version:');
        console.log(result.recordset[0].version);
        
        const tables = await pool.request().query("SELECT name FROM sys.tables");
        console.log('Tables in database:');
        console.log(tables.recordset.map(t => t.name).join(', '));
        
        await pool.close();
    } catch (err) {
        console.error('Failed to connect to SQL Server:', err.message);
        process.exit(1);
    }
}

checkVersion();
