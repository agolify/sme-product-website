const express = require('express');
const jwt = require('jsonwebtoken');
const User = require('../models/User');
const { auth, requireRole } = require('../middleware/auth');

const router = express.Router();
const MANAGER_ROLES = ['admin', 'merchant'];

router.get('/manage/users', auth, requireRole(MANAGER_ROLES), async (req, res) => {
  try {
    const users = await User.find({ isActive: true, role: { $in: MANAGER_ROLES } })
      .select('_id name email role')
      .sort({ name: 1 })
      .lean();
    return res.json(users);
  } catch (error) {
    console.error('List team members error:', error.message);
    return res.status(500).json({ message: 'Error fetching team members.' });
  }
});

// Generate JWT token
const generateToken = (userId) => {
  return jwt.sign({ userId }, process.env.JWT_SECRET, { expiresIn: '7d' });
};

// Register admin/merchant (only for initial setup)
router.post('/register', async (req, res) => {
  try {
    const setupKey = process.env.ADMIN_SETUP_KEY;
    if (!setupKey || req.header('x-admin-setup-key') !== setupKey) {
      return res.status(403).json({ message: 'Account registration is disabled. Use the configured administrator setup procedure.' });
    }
    const { email, password, name, role } = req.body;

    if (await User.exists({ role: 'admin' })) {
      return res.status(403).json({ message: 'Administrator setup is already complete.' });
    }

    // Check if user already exists
    const existingUser = await User.findOne({ email });
    if (existingUser) {
      return res.status(400).json({ message: 'User already exists' });
    }

    // Validate role
    if (role !== 'admin') {
      return res.status(400).json({ message: 'Invalid role' });
    }

    // Create user
    const user = new User({
      email,
      password,
      name,
      role
    });

    await user.save();

    const token = generateToken(user._id);

    res.status(201).json({
      message: 'User created successfully',
      token,
      user: {
        id: user._id,
        email: user.email,
        name: user.name,
        role: user.role
      }
    });
  } catch (error) {
    console.error('Registration error:', error);
    res.status(500).json({ message: 'Server error during registration' });
  }
});

// Login
router.post('/login', async (req, res) => {
  try {
    const { email, password } = req.body;

    // Find user
    const user = await User.findOne({ email });
    if (!user || !user.isActive) {
      return res.status(401).json({ message: 'Invalid credentials' });
    }

    // Check password
    const isMatch = await user.comparePassword(password);
    if (!isMatch) {
      return res.status(401).json({ message: 'Invalid credentials' });
    }

    const token = generateToken(user._id);

    res.json({
      message: 'Login successful',
      token,
      user: {
        id: user._id,
        email: user.email,
        name: user.name,
        role: user.role
      }
    });
  } catch (error) {
    console.error('Login error:', error);
    res.status(500).json({ message: 'Server error during login' });
  }
});

// Get current user
router.get('/me', auth, async (req, res) => {
  try {
    res.json({
      user: {
        id: req.user._id,
        email: req.user.email,
        name: req.user.name,
        role: req.user.role
      }
    });
  } catch (error) {
    console.error('Get user error:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// Verify token
router.get('/verify', auth, (req, res) => {
  res.json({ valid: true, user: req.user });
});

// Change password
router.put('/change-password', auth, async (req, res) => {
  try {
    const { currentPassword, newPassword } = req.body;

    // Validate input
    if (!currentPassword || !newPassword) {
      return res.status(400).json({ message: 'Current password and new password are required' });
    }

    if (newPassword.length < 6) {
      return res.status(400).json({ message: 'New password must be at least 6 characters long' });
    }

    // Get user from database (including password)
    const user = await User.findById(req.user._id).select('+password');
    if (!user) {
      return res.status(404).json({ message: 'User not found' });
    }

    // Verify current password
    const isCurrentPasswordValid = await user.comparePassword(currentPassword);
    if (!isCurrentPasswordValid) {
      return res.status(400).json({ message: 'Current password is incorrect' });
    }

    // Update password
    user.password = newPassword;
    await user.save();

    res.json({ message: 'Password changed successfully' });
  } catch (error) {
    console.error('Change password error:', error);
    res.status(500).json({ message: 'Server error during password change' });
  }
});

// Change username
router.put('/change-username', auth, async (req, res) => {
  try {
    const { newName, currentPassword } = req.body;

    // Validate input
    if (!newName || !currentPassword) {
      return res.status(400).json({ message: 'New username and current password are required' });
    }

    if (newName.trim().length < 2) {
      return res.status(400).json({ message: 'Username must be at least 2 characters long' });
    }

    // Get user from database (including password)
    const user = await User.findById(req.user._id).select('+password');
    if (!user) {
      return res.status(404).json({ message: 'User not found' });
    }

    // Verify current password
    const isCurrentPasswordValid = await user.comparePassword(currentPassword);
    if (!isCurrentPasswordValid) {
      return res.status(400).json({ message: 'Current password is incorrect' });
    }

    // Update username
    user.name = newName.trim();
    await user.save();

    res.json({ 
      message: 'Username changed successfully',
      user: {
        id: user._id,
        email: user.email,
        name: user.name,
        role: user.role
      }
    });
  } catch (error) {
    console.error('Change username error:', error);
    res.status(500).json({ message: 'Server error during username change' });
  }
});

module.exports = router;
