const mysql = require('mysql2/promise');
const fs = require('fs');
const path = require('path');
require('dotenv').config();

async function migrate() {
    let connection;
    
    try {
        // Connect to MySQL (without database first)
        connection = await mysql.createConnection({
            host: process.env.DB_HOST || 'localhost',
            user: process.env.DB_USER || 'root',
            password: process.env.DB_PASSWORD || '',
        });

        // Create database if it doesn't exist
        const dbName = process.env.DB_NAME || 'exam_system';
        await connection.query(`CREATE DATABASE IF NOT EXISTS \`${dbName}\``);
        await connection.query(`USE \`${dbName}\``);

        console.log(`Database '${dbName}' ready.`);

        // Read and execute schema
        const schemaPath = path.join(__dirname, 'schema.sql');
        const schema = fs.readFileSync(schemaPath, 'utf8');
        
        // Split by semicolons and execute each statement
        const statements = schema
            .split(';')
            .map(s => s.trim())
            .filter(s => s.length > 0);

        for (const statement of statements) {
            try {
                await connection.query(statement);
            } catch (err) {
                if (err.code !== 'ER_TABLE_EXISTS_ERROR') {
                    console.error('Error executing statement:', err.message);
                }
            }
        }

        console.log('Database schema migrated successfully!');
        
        // Create uploads directory if it doesn't exist
        const uploadsDir = path.join(__dirname, '..', process.env.UPLOAD_DIR || 'uploads');
        if (!fs.existsSync(uploadsDir)) {
            fs.mkdirSync(uploadsDir, { recursive: true });
            console.log('Uploads directory created.');
        }

    } catch (error) {
        console.error('Migration error:', error);
        process.exit(1);
    } finally {
        if (connection) {
            await connection.end();
        }
    }
}

migrate();

