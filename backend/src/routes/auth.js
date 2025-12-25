import express from 'express';
import jwt from 'jsonwebtoken';
import bcrypt from 'bcryptjs';
import crypto from 'crypto';
import User from '../models/User.js';

const router = express.Router();

function generateAccessToken(user) {
  const payload = { user: { id: user._id, username: user.username, role: user.role, name: user.name, vehicle: user.vehicle } };
  return jwt.sign(payload, process.env.JWT_SECRET || 'change-me', { expiresIn: '8h' });
}

function generateRefreshToken() {
  return crypto.randomBytes(40).toString('hex');
}

// Register new user
router.post('/register', async (req, res) => {
  try {
    const { username, password, role = 'driver', name, vehicle } = req.body;
    if (!username || !password) return res.status(400).json({ message: 'username and password required' });

    const existing = await User.findOne({ username });
    if (existing) return res.status(409).json({ message: 'User already exists' });

    const passwordHash = await bcrypt.hash(password, 10);
    const user = new User({ username, passwordHash, role, name, vehicle });
    await user.save();

    return res.status(201).json({ user: { id: user._id, username: user.username, role: user.role, name: user.name, vehicle: user.vehicle } });
  } catch (e) {
    console.error('Register error', e);
    return res.status(500).json({ message: 'Server error' });
  }
});

// Login - issue access + refresh token
router.post('/login', async (req, res) => {
  try {
    const { username, password } = req.body;
    if (!username || !password) return res.status(400).json({ message: 'username and password required' });

    const user = await User.findOne({ username });
    if (!user) return res.status(401).json({ message: 'Invalid credentials' });

    const ok = await bcrypt.compare(password, user.passwordHash);
    if (!ok) return res.status(401).json({ message: 'Invalid credentials' });

    const accessToken = generateAccessToken(user);
    const refreshToken = generateRefreshToken();

    user.refreshTokens.push({ token: refreshToken });
    await user.save();

    return res.json({
      accessToken,
      refreshToken,
      user: {
        id: user._id,
        username: user.username,
        role: user.role,
        name: user.name,
        vehicle: user.vehicle
      }
    });
  } catch (e) {
    console.error('Login error', e);
    return res.status(500).json({ message: 'Server error' });
  }
});


// Refresh access token (rotate refresh token)
router.post('/refresh', async (req, res) => {
  try {
    const { refreshToken } = req.body;
    if (!refreshToken) return res.status(400).json({ message: 'refreshToken required' });

    const user = await User.findOne({ 'refreshTokens.token': refreshToken });
    if (!user) return res.status(401).json({ message: 'Invalid refresh token' });

    // Remove old token
    user.refreshTokens = user.refreshTokens.filter(rt => rt.token !== refreshToken);
    const newRefreshToken = generateRefreshToken();
    user.refreshTokens.push({ token: newRefreshToken });
    await user.save();

    const accessToken = generateAccessToken(user);
    return res.json({ accessToken, refreshToken: newRefreshToken });
  } catch (e) {
    console.error('Refresh error', e);
    return res.status(500).json({ message: 'Server error' });
  }
});

// Logout - revoke refresh token
router.post('/logout', async (req, res) => {
  try {
    const { refreshToken } = req.body;
    if (!refreshToken) return res.status(400).json({ message: 'refreshToken required' });

    const user = await User.findOne({ 'refreshTokens.token': refreshToken });
    if (!user) return res.status(200).json({ message: 'Logged out' });

    user.refreshTokens = user.refreshTokens.filter(rt => rt.token !== refreshToken);
    await user.save();
    return res.status(200).json({ message: 'Logged out' });
  } catch (e) {
    console.error('Logout error', e);
    return res.status(500).json({ message: 'Server error' });
  }
});

export default router;
