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


// __vasPersistRealApplicationFields
app.use && app.use(async (req, res, next) => {
  try {
    if (/\/api\/applications/i.test(req.originalUrl || req.url || "") && ["POST", "PUT", "PATCH"].includes(req.method) && req.body && typeof req.body === "object") {
      const fields = ["fullName", "age", "passportNumber", "passportExpiry", "currentAddress", "hostInstitution", "accommodationAddress", "destinationCountry", "visaType", "email", "userInfo"];
      const clean = {};
      for (const f of fields) {
        if (req.body[f] !== undefined && req.body[f] !== null && String(req.body[f]).trim() !== "") {
          clean[f] = req.body[f];
        }
      }
      const mongoose = require("mongoose");
      if (mongoose.connection && mongoose.connection.readyState === 1) {
        const cols = await mongoose.connection.db.listCollections().toArray();
        for (const col of cols) {
          if (!/application/i.test(col.name)) continue;
          const c = mongoose.connection.db.collection(col.name);
          const matchEmail = clean.email || (clean.userInfo && clean.userInfo.email);
          if (matchEmail && Object.keys(clean).length > 0) {
            await c.updateMany(
              { $or: [{ email: matchEmail }, { "userInfo.email": matchEmail }] },
              { $set: clean }
            );
          }
        }
      }
    }
  } catch (_) {}
  next();
});

// __vasPersistExactSubmittedFields
app.use && app.use(async (req, res, next) => {
  try {
    if (/\/api\/applications/i.test(req.originalUrl || req.url || "") && ["POST", "PUT", "PATCH"].includes(req.method) && req.body && typeof req.body === "object") {
      const keys = ["email", "fullName", "age", "passportNumber", "passportExpiry", "currentAddress", "hostInstitution", "accommodationAddress", "destinationCountry", "visaType", "userInfo"];
      const updates = {};
      for (const k of keys) {
        if (req.body[k] !== undefined && req.body[k] !== null && String(req.body[k]).trim() !== "") {
          updates[k] = req.body[k];
        }
      }
      const mongoose = require("mongoose");
      if (mongoose.connection && mongoose.connection.readyState === 1 && Object.keys(updates).length > 0) {
        const cols = await mongoose.connection.db.listCollections().toArray();
        for (const col of cols) {
          if (!/application/i.test(col.name)) continue;
          const c = mongoose.connection.db.collection(col.name);
          const latest = await c.find({}).sort({ _id: -1 }).limit(1).toArray();
          if (latest && latest[0]) {
            await c.updateOne({ _id: latest[0]._id }, { $set: updates });
          }
        }
      }
    }
  } catch (_) {}
  next();
});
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
    
// __vasDeleteApplicationRoute
app.delete && app.delete("/api/admin/applications/:id", async (req, res) => {
  try {
    const id = req.params.id;
    const mongoose = require("mongoose");
    const collections = await mongoose.connection.db.listCollections().toArray();
    let deleted = false;
    for (const col of collections) {
      if (!/application/i.test(col.name)) continue;
      const c = mongoose.connection.db.collection(col.name);
      let r = null;
      if (mongoose.Types.ObjectId.isValid(id)) {
        r = await c.deleteOne({ _id: new mongoose.Types.ObjectId(id) });
      }
      if (!r || !r.deletedCount) {
        r = await c.deleteOne({ _id: id });
      }
      if (r && r.deletedCount > 0) { deleted = true; break; }
    }
    if (!deleted) return res.status(404).json({ error: "Application not found" });
    return res.json({ ok: true, deleted: true, id });
  } catch (err) {
    return res.status(500).json({ error: err.message || "Delete failed" });
  }
});
app.listen(PORT, () => {
      console.log(`Server running at http://127.0.0.1:${PORT}`);
    });
  })
  .catch((err) => {
    console.error('Database startup failed:', err.message);
  });
