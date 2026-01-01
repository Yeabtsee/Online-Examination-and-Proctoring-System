const express = require('express');
const router = express.Router();
const { authenticate, authorize } = require('../middleware/auth');
const { checkVerified } = require('../middleware/checkVerified');
const {
    startAttempt,
    getAttempt,
    saveAnswer,
    submitAttempt
} = require('../controllers/attemptController');

// Start exam attempt (students only)
router.post('/exams/:id/start', authenticate, authorize('student'), checkVerified, startAttempt);

// Get attempt details
router.get('/:id', authenticate, getAttempt);

// Save answer (students only)
router.post('/save-answer', authenticate, authorize('student'), checkVerified, saveAnswer);

// Submit exam (students only)
router.post('/:id/submit', authenticate, authorize('student'), checkVerified, submitAttempt);

module.exports = router;

