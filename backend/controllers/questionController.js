const db = require('../config/database');

// Add question to exam
const addQuestion = async (req, res) => {
    try {
        const { exam_id, question_text, question_type, points, options, correct_answer } = req.body;
        const instructorId = req.user.id;

        // Validation
        if (!exam_id || !question_text || !question_type) {
            return res.status(400).json({ error: 'Exam ID, question text, and question type are required.' });
        }

        const validTypes = ['multiple_choice', 'true_false', 'short_answer'];
        if (!validTypes.includes(question_type)) {
            return res.status(400).json({ error: 'Invalid question type.' });
        }

        // Check if exam exists and belongs to instructor
        const [exams] = await db.execute(
            'SELECT * FROM exams WHERE id = ?',
            [exam_id]
        );

        if (exams.length === 0) {
            return res.status(404).json({ error: 'Exam not found.' });
        }

        if (exams[0].instructor_id !== instructorId) {
            return res.status(403).json({ error: 'Access denied.' });
        }

        // Check if exam is published (prevent adding questions to published exams)
        if (exams[0].is_published) {
            return res.status(400).json({ error: 'Cannot add questions to published exam.' });
        }

        // Validate question type specific requirements
        if (question_type === 'multiple_choice') {
            if (!options || !Array.isArray(options) || options.length < 2) {
                return res.status(400).json({ error: 'Multiple choice questions require at least 2 options.' });
            }
            if (correct_answer === undefined || correct_answer < 0 || correct_answer >= options.length) {
                return res.status(400).json({ error: 'Invalid correct answer index.' });
            }
        } else if (question_type === 'true_false') {
            if (correct_answer !== true && correct_answer !== false && correct_answer !== 'true' && correct_answer !== 'false') {
                return res.status(400).json({ error: 'True/False questions require correct_answer to be true or false.' });
            }
        } else if (question_type === 'short_answer') {
            if (!correct_answer || correct_answer.trim() === '') {
                return res.status(400).json({ error: 'Short answer questions require a correct answer.' });
            }
        }

        // Insert question
        const [result] = await db.execute(
            `INSERT INTO questions (exam_id, question_text, question_type, points, options, correct_answer)
             VALUES (?, ?, ?, ?, ?, ?)`,
            [
                exam_id,
                question_text,
                question_type,
                points || 1,
                options ? JSON.stringify(options) : null,
                correct_answer
            ]
        );

        const [newQuestion] = await db.execute(
            'SELECT * FROM questions WHERE id = ?',
            [result.insertId]
        );

        // Parse JSON options (mysql2 handles JSON columns automatically)
        // if (newQuestion[0].options) {
        //     newQuestion[0].options = JSON.parse(newQuestion[0].options);
        // }

        res.status(201).json({
            message: 'Question added successfully',
            question: newQuestion[0]
        });
    } catch (error) {
        console.error('Add question error:', error);
        res.status(500).json({ error: 'Server error.' });
    }
};

// Update question
const updateQuestion = async (req, res) => {
    try {
        const { id } = req.params;
        const { question_text, question_type, points, options, correct_answer } = req.body;
        const instructorId = req.user.id;

        // Get question and exam
        const [questions] = await db.execute(
            'SELECT q.*, e.instructor_id, e.is_published FROM questions q JOIN exams e ON q.exam_id = e.id WHERE q.id = ?',
            [id]
        );

        if (questions.length === 0) {
            return res.status(404).json({ error: 'Question not found.' });
        }

        const question = questions[0];

        if (question.instructor_id !== instructorId) {
            return res.status(403).json({ error: 'Access denied.' });
        }

        if (question.is_published) {
            return res.status(400).json({ error: 'Cannot update question in published exam.' });
        }

        // Build update query
        const updates = [];
        const values = [];

        if (question_text !== undefined) {
            updates.push('question_text = ?');
            values.push(question_text);
        }
        if (question_type !== undefined) {
            updates.push('question_type = ?');
            values.push(question_type);
        }
        if (points !== undefined) {
            updates.push('points = ?');
            values.push(points);
        }
        if (options !== undefined) {
            updates.push('options = ?');
            values.push(JSON.stringify(options));
        }
        if (correct_answer !== undefined) {
            updates.push('correct_answer = ?');
            values.push(correct_answer);
        }

        if (updates.length === 0) {
            return res.status(400).json({ error: 'No fields to update.' });
        }

        values.push(id);

        await db.execute(
            `UPDATE questions SET ${updates.join(', ')} WHERE id = ?`,
            values
        );

        const [updatedQuestion] = await db.execute(
            'SELECT * FROM questions WHERE id = ?',
            [id]
        );

        // Parse JSON options (mysql2 handles JSON columns automatically)
        // if (updatedQuestion[0].options) {
        //     updatedQuestion[0].options = JSON.parse(updatedQuestion[0].options);
        // }

        res.json({
            message: 'Question updated successfully',
            question: updatedQuestion[0]
        });
    } catch (error) {
        console.error('Update question error:', error);
        res.status(500).json({ error: 'Server error.' });
    }
};

// Delete question
const deleteQuestion = async (req, res) => {
    try {
        const { id } = req.params;
        const instructorId = req.user.id;

        // Get question and exam
        const [questions] = await db.execute(
            'SELECT q.*, e.instructor_id, e.is_published FROM questions q JOIN exams e ON q.exam_id = e.id WHERE q.id = ?',
            [id]
        );

        if (questions.length === 0) {
            return res.status(404).json({ error: 'Question not found.' });
        }

        if (questions[0].instructor_id !== instructorId) {
            return res.status(403).json({ error: 'Access denied.' });
        }

        if (questions[0].is_published) {
            return res.status(400).json({ error: 'Cannot delete question from published exam.' });
        }

        await db.execute('DELETE FROM questions WHERE id = ?', [id]);

        res.json({ message: 'Question deleted successfully' });
    } catch (error) {
        console.error('Delete question error:', error);
        res.status(500).json({ error: 'Server error.' });
    }
};

module.exports = {
    addQuestion,
    updateQuestion,
    deleteQuestion
};

