const express = require('express');
const crypto = require('crypto');
const router = express.Router();

const User = require('../models/User');
const SystemLog = require('../models/SystemLog');

const emailVerificationCodes = new Map();

function hashPassword(password) {
  return crypto.createHash('sha256').update(password).digest('hex');
}

router.post('/send-code', async (req, res) => {
  try {
    const { email } = req.body;
    if (!email) {
      return res.status(400).json({ error: 'Please enter an email address first' });
    }
    const code = String(Math.floor(100000 + Math.random() * 900000));
    emailVerificationCodes.set(email.toLowerCase().trim(), {
      code,
      expiresAt: Date.now() + 10 * 60 * 1000
    });

    console.log(`[EMAIL VERIFICATION CODE] To: ${email} | Code: ${code}`);
    res.json({
      message: `Verification code sent to ${email}`,
      demoCode: code
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.post('/register', async (req, res) => {
  try {
    const { username, email, verificationCode, password, confirmPassword, role, address } = req.body;
    if (!username || !email || !password || !confirmPassword) {
      return res.status(400).json({ error: 'All required fields must be filled' });
    }
    if (password !== confirmPassword) {
      return res.status(400).json({ error: 'Passwords do not match' });
    }

    const record = emailVerificationCodes.get(email.toLowerCase().trim());
    if (!record || record.code !== String(verificationCode || '').trim()) {
      return res.status(400).json({ error: 'Invalid or expired Email Verification Code' });
    }
    emailVerificationCodes.delete(email.toLowerCase().trim());

    const user = await User.create({
      username: username.trim(),
      email: email.toLowerCase().trim(),
      passwordHash: hashPassword(password),
      role: role || 'student',
      address: address || ''
    });

    await SystemLog.create({
      userId: user._id,
      action: 'REGISTER_USER',
      details: `New ${user.role} registered: ${user.username}`
    });

    res.status(201).json({
      id: user._id,
      username: user.username,
      email: user.email,
      role: user.role,
      address: user.address
    });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

router.post('/login', async (req, res) => {
  try {
    const { identifier, password, portalType } = req.body;
    if (!identifier || !password) {
      return res.status(400).json({ error: 'Account and password are required' });
    }

    const user = await User.findOne({
      $or: [{ username: identifier.trim() }, { email: identifier.toLowerCase().trim() }]
    });

    if (!user || user.passwordHash !== hashPassword(password)) {
      return res.status(401).json({ error: 'Invalid account or password' });
    }

    if (portalType === 'student' && user.role !== 'student') {
      return res.status(403).json({ error: 'Please use the Immigration Officer / Admin Login card' });
    }
    if (portalType === 'staff' && !['officer', 'admin'].includes(user.role)) {
      return res.status(403).json({ error: 'Access denied: Officer or Admin account required' });
    }

    await SystemLog.create({
      userId: user._id,
      action: 'LOGIN',
      details: `${user.username} (${user.role}) logged in via ${portalType || 'general'} portal`
    });

    res.json({
      id: user._id,
      username: user.username,
      email: user.email,
      role: user.role,
      address: user.address
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
