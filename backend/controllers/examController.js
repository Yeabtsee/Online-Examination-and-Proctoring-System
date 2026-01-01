const db = require('../config/database');

// Get all exams (role-based filtering)
const getExams = async (req, res) => {
    try {
        const { role, id: userId } = req.user;

        let query;
        let params;

        if (role === 'student') {
            // Students see only published exams
            query = `
                SELECT e.*, u.name as instructor_name,
                (SELECT COUNT(*) FROM exam_attempts WHERE exam_id = e.id AND student_id = ?) as attempt_count
                FROM exams e
                JOIN users u ON e.instructor_id = u.id
                WHERE e.is_published = TRUE
                ORDER BY e.start_time DESC
            `;
            params = [userId];
        } else if (role === 'instructor') {
            // Instructors see their own exams and exams shared with them
            query = `
                SELECT e.*, u.name as instructor_name, p.name as proctor_name,
                (SELECT COUNT(*) FROM exam_attempts WHERE exam_id = e.id) as attempt_count,
                (SELECT COUNT(*) FROM questions WHERE exam_id = e.id) as question_count,
                ep.can_view, ep.can_edit, ep.can_publish
                FROM exams e
                JOIN users u ON e.instructor_id = u.id
                LEFT JOIN users p ON e.proctor_id = p.id
                LEFT JOIN exam_permissions ep ON e.id = ep.exam_id AND ep.user_id = ?
                WHERE e.instructor_id = ? OR ep.can_view = TRUE
                ORDER BY e.created_at DESC
            `;
            params = [userId, userId];
        } else {
            // Admin sees all exams
            query = `
                SELECT e.*, u.name as instructor_name, p.name as proctor_name,
                (SELECT COUNT(*) FROM exam_attempts WHERE exam_id = e.id) as attempt_count
                FROM exams e
                JOIN users u ON e.instructor_id = u.id
                LEFT JOIN users p ON e.proctor_id = p.id
                ORDER BY e.created_at DESC
            `;
            params = [];
        }

        const [exams] = await db.execute(query, params);
        res.json({ exams });
    } catch (error) {
        console.error('Get exams error:', error);
        res.status(500).json({ error: 'Server error.' });
    }
};

// Get available exams for students (within time window)
const getAvailableExams = async (req, res) => {
    try {
        const { id: userId } = req.user;
        const now = new Date();

        const [exams] = await db.execute(`
            SELECT e.*, u.name as instructor_name,
            (SELECT COUNT(*) FROM exam_attempts WHERE exam_id = e.id AND student_id = ?) as attempt_count,
            (SELECT id FROM exam_attempts WHERE exam_id = e.id AND student_id = ? AND status = 'in_progress' LIMIT 1) as active_attempt_id
            FROM exams e
            JOIN users u ON e.instructor_id = u.id
            WHERE e.is_published = TRUE
            AND e.start_time <= ?
            AND e.end_time >= ?
            ORDER BY e.start_time DESC
        `, [userId, userId, now, now]);

        res.json({ exams });
    } catch (error) {
        console.error('Get available exams error:', error);
        res.status(500).json({ error: 'Server error.' });
    }
};

// Get single exam with questions
const getExam = async (req, res) => {
    try {
        const { id } = req.params;
        const { role, id: userId } = req.user;

        // Get exam
        const [exams] = await db.execute(
            `SELECT e.*, ep.can_view, ep.can_edit, ep.can_publish, p.name as proctor_name
             FROM exams e
             LEFT JOIN exam_permissions ep ON e.id = ep.exam_id AND ep.user_id = ?
             LEFT JOIN users p ON e.proctor_id = p.id
             WHERE e.id = ?`,
            [userId, id]
        );

        if (exams.length === 0) {
            return res.status(404).json({ error: 'Exam not found.' });
        }

        const exam = exams[0];

        // Check permissions
        if (role === 'student' && !exam.is_published) {
            return res.status(403).json({ error: 'Exam not available.' });
        }

        if (role === 'instructor' && exam.instructor_id !== userId && !exam.can_view) {
            return res.status(403).json({ error: 'Access denied.' });
        }

        // Get questions (hide correct answers for students)
        let questionsQuery;
        if (role === 'student') {
            questionsQuery = `
                SELECT id, exam_id, question_text, question_type, points, options
                FROM questions
                WHERE exam_id = ?
                ORDER BY id
            `;
        } else {
            questionsQuery = `
                SELECT * FROM questions
                WHERE exam_id = ?
                ORDER BY id
            `;
        }

        const [questions] = await db.execute(questionsQuery, [id]);

        res.json({ exam, questions });
    } catch (error) {
        console.error('Get exam error:', error);
        res.status(500).json({ error: 'Server error.' });
    }
};

// Create exam
const createExam = async (req, res) => {
    try {
        const { title, description, duration, start_time, end_time } = req.body;
        const instructorId = req.user.id;

        // Validation
        if (!title || !duration || !start_time || !end_time) {
            return res.status(400).json({ error: 'Title, duration, start_time, and end_time are required.' });
        }

        const startTime = new Date(start_time);
        const endTime = new Date(end_time);

        if (startTime >= endTime) {
            return res.status(400).json({ error: 'End time must be after start time.' });
        }

        if (duration <= 0) {
            return res.status(400).json({ error: 'Duration must be positive.' });
        }

        const [result] = await db.execute(
            `INSERT INTO exams (instructor_id, title, description, duration, start_time, end_time, proctor_id)
             VALUES (?, ?, ?, ?, ?, ?, ?)`,
            [instructorId, title, description || null, duration, startTime, endTime, req.body.proctor_id || null]
        );

        const examId = result.insertId;

        // Handle initial permissions if provided
        const { permissions } = req.body;
        if (permissions && Array.isArray(permissions)) {
            for (const p of permissions) {
                if (p.email) {
                    const [users] = await db.execute('SELECT id, role FROM users WHERE email = ?', [p.email]);
                    if (users.length > 0 && users[0].role === 'instructor' && users[0].id !== instructorId) {
                        await db.execute(
                            `INSERT INTO exam_permissions (exam_id, user_id, can_view, can_edit, can_publish)
                             VALUES (?, ?, ?, ?, ?)`,
                            [examId, users[0].id, true, p.can_edit || false, p.can_publish || false]
                        );
                    }
                }
            }
        }

        const [newExam] = await db.execute(
            'SELECT * FROM exams WHERE id = ?',
            [examId]
        );

        res.status(201).json({
            message: 'Exam created successfully',
            exam: newExam[0]
        });
    } catch (error) {
        console.error('Create exam error:', error);
        res.status(500).json({ error: 'Server error.' });
    }
};

// Update exam
const updateExam = async (req, res) => {
    try {
        const { id } = req.params;
        const { title, description, duration, start_time, end_time, proctor_id } = req.body;
        const instructorId = req.user.id;

        // Check if exam exists and belongs to instructor
        const [exams] = await db.execute(
            'SELECT * FROM exams WHERE id = ?',
            [id]
        );

        if (exams.length === 0) {
            return res.status(404).json({ error: 'Exam not found.' });
        }

        const exam = exams[0];

        if (exam.instructor_id !== instructorId) {
            // Check edit permission
            const [permissions] = await db.execute(
                'SELECT can_edit FROM exam_permissions WHERE exam_id = ? AND user_id = ?',
                [id, instructorId]
            );
            if (permissions.length === 0 || !permissions[0].can_edit) {
                return res.status(403).json({ error: 'Access denied.' });
            }
        }

        // Check if exam has attempts (prevent editing published exams with attempts)
        const [attempts] = await db.execute(
            'SELECT COUNT(*) as count FROM exam_attempts WHERE exam_id = ?',
            [id]
        );

        if (attempts[0].count > 0 && exam.is_published) {
            return res.status(400).json({ error: 'Cannot edit published exam with existing attempts.' });
        }

        // Build update query
        const updates = [];
        const values = [];

        if (title !== undefined) {
            updates.push('title = ?');
            values.push(title);
        }
        if (description !== undefined) {
            updates.push('description = ?');
            values.push(description);
        }
        if (duration !== undefined) {
            updates.push('duration = ?');
            values.push(duration);
        }
        if (start_time !== undefined) {
            updates.push('start_time = ?');
            values.push(new Date(start_time));
        }
        if (end_time !== undefined) {
            updates.push('end_time = ?');
            values.push(new Date(end_time));
        }
        if (proctor_id !== undefined) {
            updates.push('proctor_id = ?');
            values.push(proctor_id || null);
        }

        if (updates.length === 0) {
            return res.status(400).json({ error: 'No fields to update.' });
        }

        values.push(id);

        await db.execute(
            `UPDATE exams SET ${updates.join(', ')} WHERE id = ?`,
            values
        );

        const [updatedExam] = await db.execute(
            'SELECT * FROM exams WHERE id = ?',
            [id]
        );

        res.json({
            message: 'Exam updated successfully',
            exam: updatedExam[0]
        });
    } catch (error) {
        console.error('Update exam error:', error);
        res.status(500).json({ error: 'Server error.' });
    }
};

// Delete exam
const deleteExam = async (req, res) => {
    try {
        const { id } = req.params;
        const instructorId = req.user.id;

        // Check if exam exists and belongs to instructor
        const [exams] = await db.execute(
            'SELECT * FROM exams WHERE id = ?',
            [id]
        );

        if (exams.length === 0) {
            return res.status(404).json({ error: 'Exam not found.' });
        }

        if (exams[0].instructor_id !== instructorId) {
            return res.status(403).json({ error: 'Access denied.' });
        }

        // Check if exam has attempts
        const [attempts] = await db.execute(
            'SELECT COUNT(*) as count FROM exam_attempts WHERE exam_id = ?',
            [id]
        );

        if (attempts[0].count > 0) {
            return res.status(400).json({ error: 'Cannot delete exam with existing attempts.' });
        }

        await db.execute('DELETE FROM exams WHERE id = ?', [id]);

        res.json({ message: 'Exam deleted successfully' });
    } catch (error) {
        console.error('Delete exam error:', error);
        res.status(500).json({ error: 'Server error.' });
    }
};

// Publish exam
const publishExam = async (req, res) => {
    try {
        const { id } = req.params;
        const instructorId = req.user.id;

        // Check if exam exists and belongs to instructor
        const [exams] = await db.execute(
            'SELECT * FROM exams WHERE id = ?',
            [id]
        );

        if (exams.length === 0) {
            return res.status(404).json({ error: 'Exam not found.' });
        }

        if (exams[0].instructor_id !== instructorId) {
            // Check publish permission
            const [permissions] = await db.execute(
                'SELECT can_publish FROM exam_permissions WHERE exam_id = ? AND user_id = ?',
                [id, instructorId]
            );
            if (permissions.length === 0 || !permissions[0].can_publish) {
                return res.status(403).json({ error: 'Access denied.' });
            }
        }

        // Check if exam has questions
        const [questions] = await db.execute(
            'SELECT COUNT(*) as count FROM questions WHERE exam_id = ?',
            [id]
        );

        if (questions[0].count === 0) {
            return res.status(400).json({ error: 'Cannot publish exam without questions.' });
        }

        await db.execute(
            'UPDATE exams SET is_published = TRUE WHERE id = ?',
            [id]
        );

        res.json({ message: 'Exam published successfully' });
    } catch (error) {
        console.error('Publish exam error:', error);
        res.status(500).json({ error: 'Server error.' });
    }
};

// Add permission
const addPermission = async (req, res) => {
    try {
        const { exam_id, email, can_view, can_edit, can_publish } = req.body;
        const ownerId = req.user.id;

        // Check if exam exists and belongs to owner
        const [exams] = await db.execute(
            'SELECT * FROM exams WHERE id = ? AND instructor_id = ?',
            [exam_id, ownerId]
        );

        if (exams.length === 0) {
            return res.status(404).json({ error: 'Exam not found or you are not the owner.' });
        }

        // Find user by email
        const [users] = await db.execute(
            'SELECT id, role FROM users WHERE email = ?',
            [email]
        );

        if (users.length === 0) {
            return res.status(404).json({ error: 'User not found.' });
        }

        if (users[0].role !== 'instructor') {
            return res.status(400).json({ error: 'Permissions can only be given to other instructors.' });
        }

        const userId = users[0].id;

        if (userId === ownerId) {
            return res.status(400).json({ error: 'You cannot give permissions to yourself.' });
        }

        // Add or update permission
        await db.execute(
            `INSERT INTO exam_permissions (exam_id, user_id, can_view, can_edit, can_publish)
             VALUES (?, ?, ?, ?, ?)
             ON DUPLICATE KEY UPDATE can_view = VALUES(can_view), can_edit = VALUES(can_edit), can_publish = VALUES(can_publish)`,
            [exam_id, userId, can_view || false, can_edit || false, can_publish || false]
        );

        res.json({ message: 'Permission granted successfully' });
    } catch (error) {
        console.error('Add permission error:', error);
        res.status(500).json({ error: 'Server error.' });
    }
};

// Remove permission
const removePermission = async (req, res) => {
    try {
        const { exam_id, user_id } = req.body;
        const ownerId = req.user.id;

        await db.execute(
            'DELETE FROM exam_permissions WHERE exam_id = ? AND user_id = ? AND EXISTS (SELECT 1 FROM exams WHERE id = ? AND instructor_id = ?)',
            [exam_id, user_id, exam_id, ownerId]
        );

        res.json({ message: 'Permission removed successfully' });
    } catch (error) {
        console.error('Remove permission error:', error);
        res.status(500).json({ error: 'Server error.' });
    }
};

// Get permissions for an exam
const getPermissions = async (req, res) => {
    try {
        const { exam_id } = req.params;
        const ownerId = req.user.id;

        const [permissions] = await db.execute(
            `SELECT ep.*, u.name, u.email
             FROM exam_permissions ep
             JOIN users u ON ep.user_id = u.id
             JOIN exams e ON ep.exam_id = e.id
             WHERE ep.exam_id = ? AND e.instructor_id = ?`,
            [exam_id, ownerId]
        );

        res.json({ permissions });
    } catch (error) {
        console.error('Get permissions error:', error);
        res.status(500).json({ error: 'Server error.' });
    }
};

// Get received permissions
const getReceivedPermissions = async (req, res) => {
    try {
        const userId = req.user.id;

        const [permissions] = await db.execute(
            `SELECT ep.*, e.title as exam_title, u.name as owner_name
             FROM exam_permissions ep
             JOIN exams e ON ep.exam_id = e.id
             JOIN users u ON e.instructor_id = u.id
             WHERE ep.user_id = ?`,
            [userId]
        );

        res.json({ permissions });
    } catch (error) {
        console.error('Get received permissions error:', error);
        res.status(500).json({ error: 'Server error.' });
    }
};

module.exports = {
    getExams,
    getAvailableExams,
    getExam,
    createExam,
    updateExam,
    deleteExam,
    publishExam,
    addPermission,
    removePermission,
    getPermissions,
    getReceivedPermissions
};

