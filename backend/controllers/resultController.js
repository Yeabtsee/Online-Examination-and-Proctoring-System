const db = require('../config/database');

// Get results (role-based)
const getResults = async (req, res) => {
    try {
        const { role, id: userId } = req.user;

        let query;
        let params;

        if (role === 'student') {
            // Students see their own results
            query = `
                SELECT 
                    ea.*,
                    e.title as exam_title,
                    e.duration,
                    u.name as instructor_name
                FROM exam_attempts ea
                JOIN exams e ON ea.exam_id = e.id
                JOIN users u ON e.instructor_id = u.id
                WHERE ea.student_id = ?
                ORDER BY ea.submitted_at DESC
            `;
            params = [userId];
        } else if (role === 'instructor') {
            // Instructors see results for their exams
            query = `
                SELECT 
                    ea.*,
                    e.title as exam_title,
                    e.duration,
                    u.name as student_name,
                    u.email as student_email
                FROM exam_attempts ea
                JOIN exams e ON ea.exam_id = e.id
                JOIN users u ON ea.student_id = u.id
                WHERE e.instructor_id = ?
                ORDER BY ea.submitted_at DESC
            `;
            params = [userId];
        } else {
            // Admin sees all results
            query = `
                SELECT 
                    ea.*,
                    e.title as exam_title,
                    e.duration,
                    u1.name as student_name,
                    u1.email as student_email,
                    u2.name as instructor_name
                FROM exam_attempts ea
                JOIN exams e ON ea.exam_id = e.id
                JOIN users u1 ON ea.student_id = u1.id
                JOIN users u2 ON e.instructor_id = u2.id
                ORDER BY ea.submitted_at DESC
            `;
            params = [];
        }

        const [results] = await db.execute(query, params);
        res.json({ results });
    } catch (error) {
        console.error('Get results error:', error);
        res.status(500).json({ error: 'Server error.' });
    }
};

// Get detailed result for an attempt
const getResult = async (req, res) => {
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
            const [exams] = await db.execute(
                'SELECT instructor_id FROM exams WHERE id = ?',
                [attempt.exam_id]
            );

            if (exams.length === 0 || exams[0].instructor_id !== userId) {
                return res.status(403).json({ error: 'Access denied.' });
            }
        }

        // Get exam
        const [exams] = await db.execute(
            'SELECT * FROM exams WHERE id = ?',
            [attempt.exam_id]
        );

        // Get questions
        const [questions] = await db.execute(
            'SELECT * FROM questions WHERE exam_id = ? ORDER BY id',
            [attempt.exam_id]
        );

        // Parse options (mysql2 handles JSON columns automatically)
        // questions.forEach(q => {
        //     if (q.options) q.options = JSON.parse(q.options);
        // });

        // Get answers
        const [answers] = await db.execute(
            'SELECT * FROM answers WHERE attempt_id = ?',
            [attemptId]
        );

        // Get student info (for instructors)
        let studentInfo = null;
        if (role !== 'student') {
            const [students] = await db.execute(
                'SELECT id, name, email FROM users WHERE id = ?',
                [attempt.student_id]
            );
            studentInfo = students[0];
        }

        res.json({
            attempt,
            exam: exams[0],
            questions,
            answers,
            student: studentInfo
        });
    } catch (error) {
        console.error('Get result error:', error);
        res.status(500).json({ error: 'Server error.' });
    }
};

// Grade attempt (for instructors)
const gradeAttempt = async (req, res) => {
    try {
        const { attemptId } = req.params;
        const { questionId, pointsEarned } = req.body;
        const { id: instructorId, role } = req.user;

        if (role !== 'instructor') {
            return res.status(403).json({ error: 'Access denied.' });
        }

        if (!questionId || pointsEarned === undefined) {
            return res.status(400).json({ error: 'Question ID and points earned are required.' });
        }

        // Get attempt
        const [attempts] = await db.execute(
            'SELECT * FROM exam_attempts WHERE id = ?',
            [attemptId]
        );

        if (attempts.length === 0) {
            return res.status(404).json({ error: 'Attempt not found.' });
        }

        // Check if instructor owns the exam
        const [exams] = await db.execute(
            'SELECT instructor_id FROM exams WHERE id = ?',
            [attempts[0].exam_id]
        );

        if (exams.length === 0 || (exams[0].instructor_id !== instructorId && role !== 'admin')) {
            return res.status(403).json({ error: 'Access denied.' });
        }

        // Get question to check max points
        const [questions] = await db.execute(
            'SELECT points FROM questions WHERE id = ?',
            [questionId]
        );

        if (questions.length === 0) {
            return res.status(404).json({ error: 'Question not found.' });
        }

        const maxPoints = questions[0].points || 1;

        if (pointsEarned < 0 || pointsEarned > maxPoints) {
            return res.status(400).json({ error: `Points must be between 0 and ${maxPoints}.` });
        }

        // Update answer
        await db.execute(
            `UPDATE answers 
             SET points_earned = ?, graded_by = ?, graded_at = ?
             WHERE attempt_id = ? AND question_id = ?`,
            [pointsEarned, instructorId, new Date(), attemptId, questionId]
        );

        // Recalculate total score
        const [answers] = await db.execute(
            'SELECT SUM(points_earned) as total FROM answers WHERE attempt_id = ?',
            [attemptId]
        );

        const [maxScores] = await db.execute(
            'SELECT SUM(points) as max FROM questions WHERE exam_id = ?',
            [attempts[0].exam_id]
        );

        const totalScore = parseFloat(answers[0].total) || 0;
        const maxScore = parseFloat(maxScores[0].max) || 0;

        await db.execute(
            'UPDATE exam_attempts SET total_score = ?, max_score = ? WHERE id = ?',
            [totalScore, maxScore, attemptId]
        );

        res.json({ message: 'Answer graded successfully', totalScore, maxScore });
    } catch (error) {
        console.error('Grade attempt error:', error);
        res.status(500).json({ error: 'Server error.' });
    }
};

module.exports = {
    getResults,
    getResult,
    gradeAttempt
};

