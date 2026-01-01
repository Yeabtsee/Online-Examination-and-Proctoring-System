const express = require('express');
const router = express.Router();
const { authenticate, authorize } = require('../middleware/auth');
const { checkVerified } = require('../middleware/checkVerified');
const {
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
} = require('../controllers/examController');
const {
    addQuestion,
    updateQuestion,
    deleteQuestion
} = require('../controllers/questionController');

// Get exams (role-based)
router.get('/', authenticate, getExams);

// Create exam (instructors only)
router.post('/', authenticate, authorize('instructor', 'admin'), checkVerified, createExam);

// Get available exams (students only)
router.get('/available', authenticate, authorize('student'), getAvailableExams);

// Permission management
router.post('/permissions', authenticate, authorize('instructor'), checkVerified, addPermission);
router.delete('/permissions', authenticate, authorize('instructor'), checkVerified, removePermission);
router.get('/permissions/received', authenticate, authorize('instructor'), checkVerified, getReceivedPermissions);
router.get('/:exam_id/permissions', authenticate, authorize('instructor'), checkVerified, getPermissions);

// Get single exam
router.get('/:id', authenticate, getExam);

// Update exam (instructors only)
router.put('/:id', authenticate, authorize('instructor', 'admin'), checkVerified, updateExam);

// Delete exam (instructors only)
router.delete('/:id', authenticate, authorize('instructor', 'admin'), checkVerified, deleteExam);

// Publish exam (instructors only)
router.post('/:id/publish', authenticate, authorize('instructor', 'admin'), checkVerified, publishExam);

// Question routes
router.post('/:examId/questions', authenticate, authorize('instructor'), checkVerified, addQuestion);
router.put('/questions/:id', authenticate, authorize('instructor'), checkVerified, updateQuestion);
router.delete('/questions/:id', authenticate, authorize('instructor'), checkVerified, deleteQuestion);

module.exports = router;

