const db = require('./config/database');

async function updateSchema() {
    try {
        console.log('Updating schema...');
        
        // Update users table role enum
        await db.execute(`
            ALTER TABLE users 
            MODIFY COLUMN role ENUM('student', 'instructor', 'admin', 'proctor') NOT NULL DEFAULT 'student'
        `);
        console.log('Updated users table role enum.');

        // Update exam_attempts table with flagging columns
        try {
            await db.execute(`
                ALTER TABLE exam_attempts 
                ADD COLUMN is_flagged BOOLEAN DEFAULT FALSE
            `);
            console.log('Added is_flagged column.');
        } catch (e) {
            if (e.code === 'ER_DUP_FIELDNAME') {
                console.log('is_flagged column already exists.');
            } else {
                throw e;
            }
        }

        try {
            await db.execute(`
                ALTER TABLE exam_attempts 
                ADD COLUMN flag_reason TEXT
            `);
            console.log('Added flag_reason column.');
        } catch (e) {
            if (e.code === 'ER_DUP_FIELDNAME') {
                console.log('flag_reason column already exists.');
            } else {
                throw e;
            }
        }

        console.log('Schema update completed successfully.');
        process.exit(0);
    } catch (error) {
        console.error('Error updating schema:', error);
        process.exit(1);
    }
}

updateSchema();
