const express = require('express');
const router = express.Router();
const { authenticate } = require('../middleware/auth');
const {
    getResults,
    getResult,
    gradeAttempt
} = require('../controllers/resultController');
const { authorize } = require('../middleware/auth');

// Get results (role-based)
router.get('/', authenticate, getResults);

// Get detailed result
router.get('/:attemptId', authenticate, getResult);

// Grade attempt (instructors only)
router.post('/:attemptId/grade', authenticate, authorize('instructor'), gradeAttempt);

module.exports = router;

