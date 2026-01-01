const db = require('../config/database');

// Start exam attempt
const startAttempt = async (req, res) => {
    try {
        const { id: examId } = req.params;
        const { id: studentId } = req.user;

        // Get exam
        const [exams] = await db.execute(
            'SELECT * FROM exams WHERE id = ?',
            [examId]
        );

        if (exams.length === 0) {
            return res.status(404).json({ error: 'Exam not found.' });
        }

        const exam = exams[0];

        // Check if exam is published
        if (!exam.is_published) {
            return res.status(403).json({ error: 'Exam is not available.' });
        }

        // Check time window
        const now = new Date();
        const startTime = new Date(exam.start_time);
        const endTime = new Date(exam.end_time);

        if (now < startTime) {
            return res.status(400).json({ error: 'Exam has not started yet.' });
        }

        if (now > endTime) {
            return res.status(400).json({ error: 'Exam has ended.' });
        }

        // Check if attempt already exists
        const [existingAttempts] = await db.execute(
            'SELECT * FROM exam_attempts WHERE exam_id = ? AND student_id = ?',
            [examId, studentId]
        );

        if (existingAttempts.length > 0) {
            const attempt = existingAttempts[0];
            if (attempt.status === 'in_progress') {
                // Return existing attempt
                const [questions] = await db.execute(
                    'SELECT id, exam_id, question_text, question_type, points, options FROM questions WHERE exam_id = ? ORDER BY id',
                    [examId]
                );
                // Parse options (mysql2 handles JSON columns automatically)
                // questions.forEach(q => {
                //     if (q.options) q.options = JSON.parse(q.options);
                // });

                // Get existing answers
                const [answers] = await db.execute(
                    'SELECT * FROM answers WHERE attempt_id = ?',
                    [attempt.id]
                );

                return res.json({
                    attempt,
                    exam,
                    questions,
                    answers,
                    timeRemaining: attempt.time_remaining || (exam.duration * 60)
                });
            } else {
                return res.status(400).json({ error: 'You have already submitted this exam.' });
            }
        }

        // Create new attempt
        const timeRemaining = exam.duration * 60; // Convert minutes to seconds
        const [result] = await db.execute(
            `INSERT INTO exam_attempts (exam_id, student_id, started_at, time_remaining, status)
             VALUES (?, ?, ?, ?, 'in_progress')`,
            [examId, studentId, now, timeRemaining]
        );

        const attemptId = result.insertId;

        // Get questions (without correct answers)
        const [questions] = await db.execute(
            'SELECT id, exam_id, question_text, question_type, points, options FROM questions WHERE exam_id = ? ORDER BY id',
            [examId]
        );

        // Parse options (mysql2 handles JSON columns automatically)
        // questions.forEach(q => {
        //     if (q.options) q.options = JSON.parse(q.options);
        // });

        // Create empty answer records
        for (const question of questions) {
            await db.execute(
                'INSERT INTO answers (attempt_id, question_id, answer_text) VALUES (?, ?, ?)',
                [attemptId, question.id, '']
            );
        }

        const [newAttempt] = await db.execute(
            'SELECT * FROM exam_attempts WHERE id = ?',
            [attemptId]
        );

        res.status(201).json({
            message: 'Exam started',
            attempt: newAttempt[0],
            exam,
            questions,
            timeRemaining
        });
    } catch (error) {
        if (error.code === 'ER_DUP_ENTRY') {
            // If duplicate entry occurs, it means an attempt was created between our check and insert.
            // Retry startAttempt to return the existing attempt.
            return startAttempt(req, res);
        }
        console.error('Start attempt error:', error);
        res.status(500).json({ error: 'Server error.' });
    }
};

// Get attempt details
const getAttempt = async (req, res) => {
    try {
        const { id } = req.params;
        const { id: userId, role } = req.user;

        // Get attempt
        const [attempts] = await db.execute(
            'SELECT * FROM exam_attempts WHERE id = ?',
            [id]
        );

        if (attempts.length === 0) {
            return res.status(404).json({ error: 'Attempt not found.' });
        }

        const attempt = attempts[0];

        // Check permissions
        if (role === 'student' && attempt.student_id !== userId) {
            return res.status(403).json({ error: 'Access denied.' });
        }

        // Get exam
        const [exams] = await db.execute(
            'SELECT * FROM exams WHERE id = ?',
            [attempt.exam_id]
        );

        // Get questions
        let questionsQuery;
        if (role === 'student' && attempt.status === 'in_progress') {
            questionsQuery = 'SELECT id, exam_id, question_text, question_type, points, options FROM questions WHERE exam_id = ? ORDER BY id';
        } else {
            questionsQuery = 'SELECT * FROM questions WHERE exam_id = ? ORDER BY id';
        }

        const [questions] = await db.execute(questionsQuery, [attempt.exam_id]);

        // Parse options (mysql2 handles JSON columns automatically)
        // questions.forEach(q => {
        //     if (q.options) q.options = JSON.parse(q.options);
        // });

        // Get answers
        const [answers] = await db.execute(
            'SELECT * FROM answers WHERE attempt_id = ?',
            [id]
        );

        res.json({
            attempt,
            exam: exams[0],
            questions,
            answers
        });
    } catch (error) {
        console.error('Get attempt error:', error);
        res.status(500).json({ error: 'Server error.' });
    }
};

// Save answer
const saveAnswer = async (req, res) => {
    try {
        const { attemptId, questionId, answerText } = req.body;
        const { id: userId } = req.user;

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
        if (attempt.student_id !== userId) {
            return res.status(403).json({ error: 'Access denied.' });
        }

        // Check if attempt is still in progress
        if (attempt.status !== 'in_progress') {
            return res.status(400).json({ error: 'Cannot update answers for submitted exam.' });
        }

        // Update or insert answer
        const [existingAnswers] = await db.execute(
            'SELECT * FROM answers WHERE attempt_id = ? AND question_id = ?',
            [attemptId, questionId]
        );

        if (existingAnswers.length > 0) {
            await db.execute(
                'UPDATE answers SET answer_text = ? WHERE attempt_id = ? AND question_id = ?',
                [answerText, attemptId, questionId]
            );
        } else {
            await db.execute(
                'INSERT INTO answers (attempt_id, question_id, answer_text) VALUES (?, ?, ?)',
                [attemptId, questionId, answerText]
            );
        }

        res.json({ message: 'Answer saved successfully' });
    } catch (error) {
        console.error('Save answer error:', error);
        res.status(500).json({ error: 'Server error.' });
    }
};

// Submit exam
const submitAttempt = async (req, res) => {
    try {
        const { id } = req.params;
        const { timeRemaining } = req.body;
        const { id: userId } = req.user;

        // Get attempt
        const [attempts] = await db.execute(
            'SELECT * FROM exam_attempts WHERE id = ?',
            [id]
        );

        if (attempts.length === 0) {
            return res.status(404).json({ error: 'Attempt not found.' });
        }

        const attempt = attempts[0];

        // Check permissions
        if (attempt.student_id !== userId) {
            return res.status(403).json({ error: 'Access denied.' });
        }

        // Check if already submitted
        if (attempt.status !== 'in_progress') {
            return res.status(400).json({ error: 'Exam already submitted.' });
        }

        const now = new Date();
        const isAutoSubmit = timeRemaining === 0 || timeRemaining < 0;

        // Update attempt status
        await db.execute(
            `UPDATE exam_attempts 
             SET submitted_at = ?, time_remaining = ?, status = ?
             WHERE id = ?`,
            [now, timeRemaining || 0, isAutoSubmit ? 'auto_submitted' : 'submitted', id]
        );

        // Auto-grade objective questions
        await autoGradeAttempt(id);

        res.json({ message: 'Exam submitted successfully' });
    } catch (error) {
        console.error('Submit attempt error:', error);
        res.status(500).json({ error: 'Server error.' });
    }
};

// Auto-grade objective questions
const autoGradeAttempt = async (attemptId) => {
    try {
        // Get attempt and exam
        const [attempts] = await db.execute(
            'SELECT * FROM exam_attempts WHERE id = ?',
            [attemptId]
        );

        if (attempts.length === 0) return;

        const attempt = attempts[0];

        // Get all questions and answers
        const [questions] = await db.execute(
            'SELECT * FROM questions WHERE exam_id = ?',
            [attempt.exam_id]
        );

        const [answers] = await db.execute(
            'SELECT * FROM answers WHERE attempt_id = ?',
            [attemptId]
        );

        let totalScore = 0;
        let maxScore = 0;

        // Grade each answer
        for (const question of questions) {
            maxScore += question.points || 1;

            const answer = answers.find(a => a.question_id === question.id);
            if (!answer) continue;

            let isCorrect = false;
            let pointsEarned = 0;

            if (question.question_type === 'multiple_choice') {
                const correctIndex = parseInt(question.correct_answer);
                const studentAnswer = parseInt(answer.answer_text);
                isCorrect = studentAnswer === correctIndex;
            } else if (question.question_type === 'true_false') {
                const correct = question.correct_answer === 'true' || question.correct_answer === true;
                const studentAnswer = answer.answer_text === 'true' || answer.answer_text === true;
                isCorrect = correct === studentAnswer;
            }
            // short_answer questions are not auto-graded

            if (isCorrect) {
                pointsEarned = question.points || 1;
                totalScore += pointsEarned;
            }

            // Update answer
            await db.execute(
                `UPDATE answers 
                 SET is_correct = ?, points_earned = ?
                 WHERE id = ?`,
                [isCorrect, pointsEarned, answer.id]
            );
        }

        // Update attempt total score
        await db.execute(
            'UPDATE exam_attempts SET total_score = ?, max_score = ? WHERE id = ?',
            [totalScore, maxScore, attemptId]
        );
    } catch (error) {
        console.error('Auto-grade error:', error);
    }
};

module.exports = {
    startAttempt,
    getAttempt,
    saveAnswer,
    submitAttempt
};

