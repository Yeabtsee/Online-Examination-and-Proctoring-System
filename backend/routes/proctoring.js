const express = require('express');
const router = express.Router();
const { authenticate, authorize } = require('../middleware/auth');
const { checkVerified } = require('../middleware/checkVerified');
const {
    uploadSnapshot,
    logEvent,
    getEvents,
    getLiveAttempts,
    flagAttempt
} = require('../controllers/proctoringController');

// Upload snapshot (students only)
router.post('/snapshot', authenticate, authorize('student'), uploadSnapshot);

// Log proctoring event (students only)
router.post('/event', authenticate, authorize('student'), logEvent);

// Get live attempts (proctors/admins)
router.get('/live', authenticate, authorize('proctor', 'admin', 'instructor'), checkVerified, getLiveAttempts);

// Flag attempt (proctors/instructors only)
router.post('/flag', authenticate, authorize('proctor', 'instructor'), checkVerified, flagAttempt);

// Get proctoring events (instructors/admins)
router.get('/events/:attemptId', authenticate, authorize('instructor', 'admin', 'proctor'), checkVerified, getEvents);

module.exports = router;

