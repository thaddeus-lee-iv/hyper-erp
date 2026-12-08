import sql from 'mssql';
import { readFileSync } from 'fs';
import path, { join, dirname } from 'path';
import { fileURLToPath } from 'url';
import dotenv from 'dotenv';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

dotenv.config({ path: path.resolve(__dirname, '../../.env'), override: true });

const dbConfig: sql.config = {
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
    server: process.env.DB_SERVER || 'localhost',
    port: process.env.DB_PORT ? parseInt(process.env.DB_PORT) : undefined,
    database: process.env.DB_DATABASE || 'HyperERP',
    options: {
        encrypt: true,
        trustServerCertificate: true,
    },
};

async function applySchema() {
    try {
        console.log(`Connecting to database: ${dbConfig.server}/${dbConfig.database}...`);
        const pool = await sql.connect(dbConfig);
        console.log('Connected.');

        const schemaFiles = ['../../sql/eav_relational_schema.sql', '../../sql/semantic_views_and_procs.sql'];
        for (const rel of schemaFiles) {
            const sqlPath = join(__dirname, rel);
            console.log(`Applying ${rel}...`);
            const schemaContent = readFileSync(sqlPath, 'utf8');
            const batches = schemaContent.split(/\bGO\b/i);
            for (const batch of batches) {
                if (batch.trim()) {
                    await pool.request().query(batch);
                }
            }
        }

        console.log('Schema applied successfully.');
        await pool.close();
    } catch (err) {
        console.error('Failed to apply schema:', err);
        process.exit(1);
    }
}

applySchema();
