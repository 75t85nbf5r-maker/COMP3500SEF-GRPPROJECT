require('dotenv').config();
const express = require('express');
const path = require('path');

const connectDB = require('./config/db');

require('./models/User');
require('./models/Application');
require('./models/Document');
require('./models/SystemLog');

const authRoutes = require('./routes/auth');
const apiRoutes = require('./routes/api');

const app = express();
// __vasStrongPasswordCheck
app.use((req, res, next) => {
  if (req.method === 'POST' && /register|signup/i.test(req.originalUrl || req.url || '') && req.body && typeof req.body.password === 'string') {
    const strongPwRegex = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[^A-Za-z0-9]).{8,}$/;
    if (!strongPwRegex.test(req.body.password)) {
      return res.status(400).json({ error: 'Password must be at least 8 characters and include uppercase, lowercase, number, and symbol.', message: 'Password must be at least 8 characters and include uppercase, lowercase, number, and symbol.' });
    }
  }
  next();
});

const PORT = process.env.PORT || 8099;

app.use(express.json({ limit: "20mb" }));
app.use(express.urlencoded({ limit: "20mb", extended: true }));
app.use(express.static(path.join(__dirname, 'public')));

app.get('/api/health', (req, res) => {
  const mongoose = require('mongoose');
  res.json({
    status: 'ok',
    dbConnected: mongoose.connection.readyState === 1
  });
});

app.use('/api/auth', authRoutes);
app.use('/api', apiRoutes);

connectDB(process.env.MONGO_URI)
  .then(() => {
    app.listen(PORT, () => {
      console.log(`Server running at http://127.0.0.1:${PORT}`);
    });
  })
  .catch((err) => {
    console.error('Database startup failed:', err.message);
  });
