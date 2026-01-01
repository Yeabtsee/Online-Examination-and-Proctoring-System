const db = require('../config/database');
const multer = require('multer');
const path = require('path');
const fs = require('fs');

// Configure multer for file uploads
const storage = multer.diskStorage({
    destination: (req, file, cb) => {
        const uploadDir = path.join(__dirname, '..', process.env.UPLOAD_DIR || 'uploads');
        if (!fs.existsSync(uploadDir)) {
            fs.mkdirSync(uploadDir, { recursive: true });
        }
        cb(null, uploadDir);
    },
    filename: (req, file, cb) => {
        const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
        cb(null, 'snapshot-' + uniqueSuffix + path.extname(file.originalname));
    }
});

const upload = multer({
    storage: storage,
    limits: { fileSize: 5 * 1024 * 1024 }, // 5MB limit
    fileFilter: (req, file, cb) => {
        const allowedTypes = /jpeg|jpg|png|gif/;
        const extname = allowedTypes.test(path.extname(file.originalname).toLowerCase());
        const mimetype = allowedTypes.test(file.mimetype);
        
        if (extname && mimetype) {
            cb(null, true);
        } else {
            cb(new Error('Only image files are allowed'));
        }
    }
});

// Upload snapshot
const uploadSnapshot = async (req, res) => {
    try {
        const { attemptId, eventType = 'snapshot' } = req.body;
        const { id: userId } = req.user;

        if (!attemptId) {
            return res.status(400).json({ error: 'Attempt ID is required.' });
        }

        // Verify attempt belongs to user
        const [attempts] = await db.execute(
            'SELECT * FROM exam_attempts WHERE id = ? AND student_id = ?',
            [attemptId, userId]
        );

        if (attempts.length === 0) {
            return res.status(404).json({ error: 'Attempt not found.' });
        }

        if (attempts[0].status !== 'in_progress') {
            return res.status(400).json({ error: 'Cannot upload snapshot for submitted exam.' });
        }

        // Get file path
        const filePath = req.file ? req.file.path : null;

        // Log proctoring event
        await db.execute(
            `INSERT INTO proctoring_events (attempt_id, event_type, event_data)
             VALUES (?, ?, ?)`,
            [
                attemptId,
                eventType,
                JSON.stringify({
                    snapshot_path: filePath,
                    timestamp: new Date().toISOString()
                })
            ]
        );

        res.json({ message: 'Snapshot uploaded successfully' });
    } catch (error) {
        console.error('Upload snapshot error:', error);
        res.status(500).json({ error: 'Server error.' });
    }
};

// Log proctoring event
const logEvent = async (req, res) => {
    try {
        const { attemptId, eventType, eventData } = req.body;
        const { id: userId } = req.user;

        if (!attemptId || !eventType) {
            return res.status(400).json({ error: 'Attempt ID and event type are required.' });
        }

        const validEventTypes = ['camera_disabled', 'tab_switch', 'page_visibility', 'window_blur'];
        if (!validEventTypes.includes(eventType)) {
            return res.status(400).json({ error: 'Invalid event type.' });
        }

        // Verify attempt belongs to user
        const [attempts] = await db.execute(
            'SELECT * FROM exam_attempts WHERE id = ? AND student_id = ?',
            [attemptId, userId]
        );

        if (attempts.length === 0) {
            return res.status(404).json({ error: 'Attempt not found.' });
        }

        if (attempts[0].status !== 'in_progress') {
            return res.status(400).json({ error: 'Cannot log events for submitted exam.' });
        }

        // Log event
        await db.execute(
            `INSERT INTO proctoring_events (attempt_id, event_type, event_data)
             VALUES (?, ?, ?)`,
            [
                attemptId,
                eventType,
                JSON.stringify({
                    ...eventData,
                    timestamp: new Date().toISOString()
                })
            ]
        );

        res.json({ message: 'Event logged successfully' });
    } catch (error) {
        console.error('Log event error:', error);
        res.status(500).json({ error: 'Server error.' });
    }
};

// Get proctoring events for an attempt (for instructors/admins)
const getEvents = async (req, res) => {
    try {
        const { attemptId } = req.params;
        const { role, id: userId } = req.user;

        // Get attempt
        const [attempts] = await db.execute(
            'SELECT * FROM exam_attempts WHERE id = ?',
            [attemptId]
        );

        if (attempts.length === 0) {
            return res.status(404).json({ error: 'Attempt not found.' });
        }

        const attempt = attempts[0];

        // Check permissions
        if (role === 'student' && attempt.student_id !== userId) {
            return res.status(403).json({ error: 'Access denied.' });
        }

        if (role === 'instructor') {
            // Check if instructor owns the exam
            const [exams] = await db.execute(
                'SELECT instructor_id FROM exams WHERE id = ?',
                [attempt.exam_id]
            );

            if (exams.length === 0 || exams[0].instructor_id !== userId) {
                return res.status(403).json({ error: 'Access denied.' });
            }
        }

        if (role === 'proctor') {
            // Check if proctor is assigned to the exam
            const [exams] = await db.execute(
                'SELECT proctor_id FROM exams WHERE id = ?',
                [attempt.exam_id]
            );

            if (exams.length === 0 || exams[0].proctor_id !== userId) {
                return res.status(403).json({ error: 'Access denied. You are not assigned to this exam.' });
            }
        }

        // Get events
        const [events] = await db.execute(
            'SELECT * FROM proctoring_events WHERE attempt_id = ? ORDER BY created_at ASC',
            [attemptId]
        );

        // Parse event_data JSON (mysql2 handles JSON columns automatically)
        // events.forEach(event => {
        //     if (event.event_data) {
        //         event.event_data = JSON.parse(event.event_data);
        //     }
        // });

        res.json({ events });
    } catch (error) {
        console.error('Get events error:', error);
        res.status(500).json({ error: 'Server error.' });
    }
};

// Get live exam attempts for proctors
const getLiveAttempts = async (req, res) => {
    try {
        const { role, id: userId } = req.user;
        
        let query = `
            SELECT 
                ea.*, 
                u.name as student_name, 
                u.email as student_email,
                e.title as exam_title
            FROM exam_attempts ea
            JOIN users u ON ea.student_id = u.id
            JOIN exams e ON ea.exam_id = e.id
            WHERE ea.status = 'in_progress'
        `;
        
        const params = [];
        
        if (role === 'proctor') {
            query += ' AND e.proctor_id = ?';
            params.push(userId);
        }
        
        query += ' ORDER BY ea.started_at DESC';
        
        const [attempts] = await db.execute(query, params);
        res.json({ attempts });
    } catch (error) {
        console.error('Get live attempts error:', error);
        res.status(500).json({ error: 'Server error.' });
    }
};

// Flag an attempt
const flagAttempt = async (req, res) => {
    try {
        const { attemptId, reason } = req.body;
        const { role, id: userId } = req.user;
        
        if (!attemptId || !reason) {
            return res.status(400).json({ error: 'Attempt ID and reason are required.' });
        }

        // Check permissions for proctors
        if (role === 'proctor') {
            const [attempts] = await db.execute(
                `SELECT e.proctor_id FROM exam_attempts ea 
                 JOIN exams e ON ea.exam_id = e.id 
                 WHERE ea.id = ?`,
                [attemptId]
            );
            if (attempts.length === 0 || attempts[0].proctor_id !== userId) {
                return res.status(403).json({ error: 'Access denied. You are not assigned to this exam.' });
            }
        }

        await db.execute(
            'UPDATE exam_attempts SET is_flagged = TRUE, flag_reason = ? WHERE id = ?',
            [reason, attemptId]
        );

        res.json({ message: 'Attempt flagged successfully' });
    } catch (error) {
        console.error('Flag attempt error:', error);
        res.status(500).json({ error: 'Server error.' });
    }
};

module.exports = {
    uploadSnapshot: [upload.single('snapshot'), uploadSnapshot],
    logEvent,
    getEvents,
    getLiveAttempts,
    flagAttempt
};

