const db = require('../config/database');

const checkVerified = async (req, res, next) => {
    try {
        const { role, id } = req.user;
        
        // Admins don't need verification check
        if (role === 'admin') {
            return next();
        }
        
        // Fetch the latest verification status from database
        const [users] = await db.execute(
            'SELECT is_verified FROM users WHERE id = ?',
            [id]
        );
        
        if (users.length === 0) {
            return res.status(404).json({ error: 'User not found.' });
        }
        
        // Check if user is verified
        if (!users[0].is_verified) {
            return res.status(403).json({ 
                error: 'Your account is pending verification. Please contact an administrator.',
                verified: false 
            });
        }
        
        next();
    } catch (error) {
        console.error('Verification check error:', error);
        res.status(500).json({ error: 'Server error.' });
    }
};

module.exports = { checkVerified };
