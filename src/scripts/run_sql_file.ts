import sql from 'mssql';
import dotenv from 'dotenv';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

dotenv.config({ path: path.resolve(__dirname, '../../.env'), override: true });

const config = {
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
    server: process.env.DB_SERVER,
    port: process.env.DB_PORT ? parseInt(process.env.DB_PORT) : undefined,
    database: process.env.DB_DATABASE,
    options: {
        encrypt: true,
        trustServerCertificate: true,
    },
};

async function runSqlFile(filePath: string) {
    try {
        console.log(`Running SQL file: ${filePath}...`);
        const fullPath = path.resolve(__dirname, '../../', filePath);
        let sqlContent = fs.readFileSync(fullPath, 'utf8');
        
        // Remove USE [Database] statements if they don't match the current database
        sqlContent = sqlContent.replace(/USE \[?HyperERP\]?;/gi, `USE [${process.env.DB_DATABASE}];`);
        
        const pool = await sql.connect(config);
        
        // Split by GO if necessary, mssql doesn't support GO natively.
        const batches = sqlContent.split(/^\s*GO\s*$/im);
        
        for (const batch of batches) {
            if (batch.trim()) {
                await pool.request().query(batch);
            }
        }
        
        console.log(`Successfully completed: ${filePath}`);
        await pool.close();
    } catch (err) {
        console.error(`Error running ${filePath}:`, err.message);
        process.exit(1);
    }
}

const fileToRun = process.argv[2];
if (!fileToRun) {
    console.error('Please provide a SQL file path.');
    process.exit(1);
}

runSqlFile(fileToRun);
