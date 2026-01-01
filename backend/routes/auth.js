const express = require('express');
const router = express.Router();
const { register, login, getMe, updateProfile, getAllUsers, getUserById, getProctors, verifyUser } = require('../controllers/authController');
const { authenticate, authorize } = require('../middleware/auth');

router.post('/register', register);
router.post('/login', login);
router.get('/me', authenticate, getMe);
router.put('/profile', authenticate, updateProfile);
router.get('/proctors', authenticate, getProctors);

// Admin only routes
router.get('/users', authenticate, authorize('admin'), getAllUsers);
router.get('/users/:id', authenticate, authorize('admin'), getUserById);
router.put('/users/:id/verify', authenticate, authorize('admin'), verifyUser);

module.exports = router;

