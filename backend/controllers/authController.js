const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const db = require('../config/database');
require('dotenv').config();

// Register new user
const register = async (req, res) => {
    try {
        const { email, password, name, role = 'student' } = req.body;

        // Validate input
        if (!email || !password || !name) {
            return res.status(400).json({ error: 'Email, password, and name are required.' });
        }

        // Check if user exists
        const [existingUsers] = await db.execute(
            'SELECT id FROM users WHERE email = ?',
            [email]
        );

        if (existingUsers.length > 0) {
            return res.status(400).json({ error: 'User with this email already exists.' });
        }

        // Validate role
        const validRoles = ['student', 'instructor', 'admin', 'proctor'];
        if (!validRoles.includes(role)) {
            return res.status(400).json({ error: 'Invalid role.' });
        }

        // Hash password
        const salt = await bcrypt.genSalt(10);
        const hashedPassword = await bcrypt.hash(password, salt);

        // Create user
        const [result] = await db.execute(
            'INSERT INTO users (email, password, name, role) VALUES (?, ?, ?, ?)',
            [email, hashedPassword, name, role]
        );

        // Generate JWT token
        const token = jwt.sign(
            { id: result.insertId, email, role, is_verified: role === 'admin' ? true : false },
            process.env.JWT_SECRET,
            { expiresIn: process.env.JWT_EXPIRE || '7d' }
        );

        res.status(201).json({
            message: 'User registered successfully',
            token,
            user: {
                id: result.insertId,
                email,
                name,
                role
            }
        });
    } catch (error) {
        console.error('Registration error:', error);
        res.status(500).json({ error: 'Server error during registration.' });
    }
};

// Login user
const login = async (req, res) => {
    try {
        const { email, password } = req.body;

        if (!email || !password) {
            return res.status(400).json({ error: 'Email and password are required.' });
        }

        // Find user
        const [users] = await db.execute(
            'SELECT id, email, password, name, role, is_verified FROM users WHERE email = ?',
            [email]
        );

        if (users.length === 0) {
            return res.status(401).json({ error: 'Invalid credentials.' });
        }

        const user = users[0];

        // Verify password
        const isMatch = await bcrypt.compare(password, user.password);
        if (!isMatch) {
            return res.status(401).json({ error: 'Invalid credentials.' });
        }

        // Generate JWT token
        const token = jwt.sign(
            { id: user.id, email: user.email, role: user.role, is_verified: user.is_verified },
            process.env.JWT_SECRET,
            { expiresIn: process.env.JWT_EXPIRE || '7d' }
        );

        res.json({
            message: 'Login successful',
            token,
            user: {
                id: user.id,
                email: user.email,
                name: user.name,
                role: user.role
            }
        });
    } catch (error) {
        console.error('Login error:', error);
        res.status(500).json({ error: 'Server error during login.' });
    }
};

// Get current user
const getMe = async (req, res) => {
    try {
        const [users] = await db.execute(
            'SELECT id, email, name, role, created_at, is_verified FROM users WHERE id = ?',
            [req.user.id]
        );

        if (users.length === 0) {
            return res.status(404).json({ error: 'User not found.' });
        }

        res.json({ user: users[0] });
    } catch (error) {
        console.error('Get user error:', error);
        res.status(500).json({ error: 'Server error.' });
    }
};

// Update user profile
const updateProfile = async (req, res) => {
    try {
        const { name, email } = req.body;
        const userId = req.user.id;

        if (!name && !email) {
            return res.status(400).json({ error: 'At least one field (name or email) is required.' });
        }

        const updates = [];
        const values = [];

        if (name) {
            updates.push('name = ?');
            values.push(name);
        }

        if (email) {
            // Check if email is already taken by another user
            const [existingUsers] = await db.execute(
                'SELECT id FROM users WHERE email = ? AND id != ?',
                [email, userId]
            );

            if (existingUsers.length > 0) {
                return res.status(400).json({ error: 'Email already in use.' });
            }

            updates.push('email = ?');
            values.push(email);
        }

        values.push(userId);

        await db.execute(
            `UPDATE users SET ${updates.join(', ')} WHERE id = ?`,
            values
        );

        // Fetch updated user
        const [users] = await db.execute(
            'SELECT id, email, name, role FROM users WHERE id = ?',
            [userId]
        );

        res.json({
            message: 'Profile updated successfully',
            user: users[0]
        });
    } catch (error) {
        console.error('Update profile error:', error);
        res.status(500).json({ error: 'Server error.' });
    }
};

// Get all users (Admin only)
const getAllUsers = async (req, res) => {
    try {
        const [users] = await db.execute(
            'SELECT id, email, name, role, created_at, is_verified FROM users ORDER BY created_at DESC'
        );
        res.json({ users });
    } catch (error) {
        console.error('Get all users error:', error);
        res.status(500).json({ error: 'Server error.' });
    }
};

// Get user by ID (Admin only)
const getUserById = async (req, res) => {
    try {
        const [users] = await db.execute(
            'SELECT id, email, name, role, created_at, is_verified FROM users WHERE id = ?',
            [req.params.id]
        );

        if (users.length === 0) {
            return res.status(404).json({ error: 'User not found.' });
        }

        res.json({ user: users[0] });
    } catch (error) {
        console.error('Get user by ID error:', error);
        res.status(500).json({ error: 'Server error.' });
    }
};

// Get all proctors
const getProctors = async (req, res) => {
    try {
        const [users] = await db.execute(
            "SELECT id, email, name FROM users WHERE role = 'proctor' ORDER BY name ASC"
        );
        res.json({ proctors: users });
    } catch (error) {
        console.error('Get proctors error:', error);
        res.status(500).json({ error: 'Server error.' });
    }
};

// Verify user (Admin only)
const verifyUser = async (req, res) => {
    try {
        const { id } = req.params;
        
        await db.execute(
            'UPDATE users SET is_verified = TRUE WHERE id = ?',
            [id]
        );
        
        res.json({ message: 'User verified successfully' });
    } catch (error) {
        console.error('Verify user error:', error);
        res.status(500).json({ error: 'Server error.' });
    }
};

module.exports = { register, login, getMe, updateProfile, getAllUsers, getUserById, getProctors, verifyUser };

