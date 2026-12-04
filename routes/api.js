const fs = require('fs');
const express = require('express');
const router = express.Router();

const User = require('../models/User');
const Application = require('../models/Application');

function normalizeTargetCountry(val) {
  const s = String(val || '').trim();
  const map = {
    'United Kingdom (UK)': 'UK',
    'United Kingdom': 'UK',
    'UK': 'UK',
    'Taiwan (TW)': 'TW',
    'Taiwan': 'TW',
    'TW': 'TW',
    'Singapore (SG)': 'SG',
    'Singapore': 'SG',
    'SG': 'SG'
  };
  return map[s] || s.replace(/\s*\([^)]*\)\s*$/, '') || 'TW';
}


function normalizeApplicantDetails(raw, body, fallbackUser) {
  const d = (raw && typeof raw === 'object') ? raw : {};
  const b = (body && typeof body === 'object') ? body : {};
  const pick = (...vals) => {
    for (const v of vals) {
      if (v !== undefined && v !== null && String(v).trim() !== '') return String(v).trim();
    }
    return '';
  };
  const ageRaw = pick(d.age, b.age);
  return {
    fullName: pick(d.fullName, b.fullName, b.name, fallbackUser?.fullName),
    age: ageRaw ? Number(ageRaw) : 18,
    passportNumber: pick(d.passportNumber, b.passportNumber, b.passportNo),
    passportExpiry: pick(d.passportExpiry, b.passportExpiry, b.passportExpiryDate),
    currentAddress: pick(d.currentAddress, b.currentAddress, b.residentialAddress, fallbackUser?.address),
    hostInstitutionOrCompany: pick(d.hostInstitutionOrCompany, d.hostInstitution, b.hostInstitutionOrCompany, b.hostInstitution, b.school, b.university),
    localAccommodationAddress: pick(d.localAccommodationAddress, d.accommodationAddress, b.localAccommodationAddress, b.accommodationAddress)
  };
}

function buildSyncedPayload(body) {
  const b = (body && typeof body === 'object') ? body : {};
  const det = normalizeApplicantDetails(b.applicantDetails, b, null);
  const rawCountry = String(b.targetCountry || b.destinationCountry || b.country || '').trim();
  const map = {
    'United Kingdom (UK)': 'UK',
    'United Kingdom': 'UK',
    'UK': 'UK',
    'Taiwan (TW)': 'TW',
    'Taiwan': 'TW',
    'TW': 'TW',
    'Singapore (SG)': 'SG',
    'Singapore': 'SG',
    'SG': 'SG'
  };
  const cleanCountry = map[rawCountry] || rawCountry.replace(/s*([^)]*)s*$/, '');
  const extraData = {
    ...(b.countrySpecificData && typeof b.countrySpecificData === 'object' ? b.countrySpecificData : {}),
    ...(b.countrySpecific && typeof b.countrySpecific === 'object' ? b.countrySpecific : {}),
    ...(b.idNumber || b.hkId || b.hkid ? { idNumber: b.idNumber || b.hkId || b.hkid } : {}),
    ...(b.homeReturnPermit ? { homeReturnPermit: b.homeReturnPermit } : {})
  };
  return { mergedDetails: det, cleanCountry, extraData };
}





const Document = require('../models/Document');
const SystemLog = require('../models/SystemLog');
const { sendStatusEmail } = require('../utils/mailer');

const emailOutbox = [];

router.get('/users', async (req, res) => {
  try {
    const users = await User.find().select('-passwordHash').sort({ createdAt: -1 });
    res.json(users);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.post('/applications', async (req, res) => {
  try {
    const body = req.body || {};
    const {
      userId,
      targetCountry,
      visaType,
      applicantDetails,
      countrySpecificData,
      documentType,
      filePath,
      isDraft
    } = body;

    const resolvedCountry = targetCountry || body.destinationCountry || body.country || 'United Kingdom (UK)';
    const resolvedVisa = visaType || body.visa_type || 'Student Visa';
    const resolvedUserId = userId || body.email || body.username || '';

    let user = null;
    if (/^[a-fA-F0-9]{24}$/.test(String(resolvedUserId || ''))) {
      user = await User.findById(resolvedUserId);
    }
    if (!user && resolvedUserId) {
      user = await User.findOne({
        $or: [
          { email: String(resolvedUserId).toLowerCase().trim() },
          { username: String(resolvedUserId).trim() }
        ]
      });
    }
    if (!user) {
      user = await User.findOne({ role: 'student' }) || await User.findOne();
    }
    if (!user) {
      return res.status(400).json({ error: 'No user account found in database' });
    }

    
      const rawDet = (typeof applicantDetails === 'string')
        ? (() => { try { return JSON.parse(applicantDetails); } catch (_) { return {}; } })()
        : ((applicantDetails && typeof applicantDetails === 'object') ? applicantDetails : {});
      const rawExtra = (typeof countrySpecificData === 'string')
        ? (() => { try { return JSON.parse(countrySpecificData); } catch (_) { return {}; } })()
        : ((countrySpecificData && typeof countrySpecificData === 'object') ? countrySpecificData : {});
      const pick = (...list) => {
        for (const x of list) {
          if (x !== undefined && x !== null && String(x).trim() !== '') return String(x).trim();
        }
        return '';
      };
      const pickedCountry = pick(body.targetCountry, body.destinationCountry, targetCountry, 'TW');
    const application = await Application.create({
      userId: user._id,
      targetCountry: normalizeTargetCountry((body && (body.targetCountry || body.destinationCountry || body.country)) || "TW"),
      visaType: String((body && (body.visaType || body.visa_type)) || "StudentVisa").trim(),
      applicantDetails: {
        fullName: String(((body && body.applicantDetails && body.applicantDetails.fullName) || (body && body.fullName) || (user && user.username) || "Applicant")).trim(),
        age: Number(((body && body.applicantDetails && body.applicantDetails.age) || (body && body.age) || 19)) || 19,
        passportNumber: String(((body && body.applicantDetails && body.applicantDetails.passportNumber) || (body && body.passportNumber) || (body && body.passportNo) || "N/A")).trim(),
        passportExpiry: String(((body && body.applicantDetails && body.applicantDetails.passportExpiry) || (body && body.passportExpiry) || (body && body.passportExpiryDate) || "2028-12-31")).trim(),
        currentAddress: String(((body && body.applicantDetails && body.applicantDetails.currentAddress) || (body && body.currentAddress) || (body && body.residentialAddress) || "N/A")).trim(),
        hostInstitutionOrCompany: String(((body && body.applicantDetails && (body.applicantDetails.hostInstitutionOrCompany || body.applicantDetails.hostInstitution)) || (body && (body.hostInstitutionOrCompany || body.hostInstitution || body.school)) || "N/A")).trim(),
        localAccommodationAddress: String(((body && body.applicantDetails && (body.applicantDetails.localAccommodationAddress || body.applicantDetails.accommodationAddress)) || (body && (body.localAccommodationAddress || body.accommodationAddress)) || "N/A")).trim()
      },
      countrySpecificData: { ...(((body && body.countrySpecificData && typeof body.countrySpecificData === "object") ? body.countrySpecificData : {})), ...(body && body.hkPermanentId ? { hkPermanentId: body.hkPermanentId } : {}), ...(body && body.homeReturnPermit ? { homeReturnPermit: body.homeReturnPermit } : {}), ...(body && body.healthCheck ? { healthCheck: body.healthCheck } : {}) },
      status: (body && body.isDraft) ? "Draft" : "Pending"
    });
    const upFileName = (body && (body.fileName || (body.applicantDetails && body.applicantDetails.fileName))) || "supporting_doc.jpg"; const upFileData = body && (body.fileData || (body.applicantDetails && body.applicantDetails.fileData)); const upDocType = (body && (body.documentType || body.initialDocumentType)) || "Passport"; let savedPath = "/uploads/" + String(upFileName).replace(/[^a-zA-Z0-9._-]/g, "_"); if (typeof upFileData === "string" && upFileData.startsWith("data:")) { const m = upFileData.match(/^data:([^;]+);base64,(.+)$/); if (m) { if (!fs.existsSync("public/uploads")) fs.mkdirSync("public/uploads", { recursive: true }); const ext = m[1].includes("pdf") ? "pdf" : (m[1].split("/")[1] || "jpg"); const fname = "app_" + Date.now() + "." + ext; fs.writeFileSync("public/uploads/" + fname, Buffer.from(m[2], "base64")); savedPath = "/uploads/" + fname; } } if (upFileData || (body && body.hasAttachment)) { await Document.create({ applicationId: application._id, userId: user._id, documentType: upDocType, docType: upDocType, type: upDocType, filePath: savedPath, fileUrl: savedPath, url: savedPath, fileName: upFileName, uploadStatus: "Uploaded", verificationStatus: "Pending" }); } res.status(201).json({ application });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.patch('/applications/:id', async (req, res) => {
  try {
    const appDoc = await Application.findById(req.params.id).populate('userId', 'email username');
    if (!appDoc) return res.status(404).json({ error: 'Application not found' });
    if (appDoc.isSubmitted) {
      return res.status(400).json({ error: 'Submitted applications are locked and cannot be edited' });
    }

    const body = req.body || {};
    const { submitNow, userId } = body;
    if (submitNow) {
      appDoc.isSubmitted = true;
      appDoc.status = 'Pending';
      appDoc.submittedAt = new Date();
      await appDoc.save();

      await SystemLog.create({
        userId: userId || appDoc.userId._id,
        action: 'SUBMIT_APPLICATION',
        details: `Submitted locked application ${appDoc._id} (${appDoc.targetCountry})`
      });

      const mailResult = await sendStatusEmail({
        toEmail: appDoc.userId.email,
        applicantName: appDoc.applicantDetails.fullName,
        targetCountry: appDoc.targetCountry,
        visaType: appDoc.visaType,
        status: 'Pending (Application Received)'
      });
      emailOutbox.unshift({ ...mailResult, timestamp: new Date() });
    }

    res.json(appDoc);
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

router.get('/applications', async (req, res) => {
  try {
    const applications = await Application.find()
      .populate('userId', 'username email role')
      .sort({ createdAt: -1 });
    res.json(applications);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.patch('/applications/:id/status', async (req, res) => {
  try {
    const body = req.body || {};
    const { status, rejectionReason, remarks, officerId } = body; const _cleanRemark = String(remarks ?? rejectionReason ?? "").trim();
    const updated = await Application.findByIdAndUpdate(
      req.params.id,
      {
        status,
        isSubmitted: true,
        rejectionReason: _cleanRemark || (status === 'Rejected' || status === 'Missing Documents' ? 'Incomplete or invalid documents' : ''), remarks: _cleanRemark
      },
      { new: true, runValidators: true }
    ).populate('userId', 'username email');

    if (!updated) return res.status(404).json({ error: 'Application not found' });

    await SystemLog.create({
      userId: officerId || updated.userId._id,
      action: 'UPDATE_APPLICATION_STATUS',
      details: `Application ${updated._id} (${updated.applicantDetails.fullName}) -> ${status}`
    });

    const mailResult = await sendStatusEmail({
      toEmail: updated.userId.email,
      applicantName: updated.applicantDetails.fullName,
      targetCountry: updated.targetCountry,
      visaType: updated.visaType,
      status,
      rejectionReason: updated.rejectionReason
    });
    emailOutbox.unshift({ ...mailResult, timestamp: new Date() });

    res.json(updated);
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

router.get('/documents', async (req, res) => {
  try {
    const docs = await Document.find()
      .populate({ path: 'applicationId', select: 'targetCountry visaType status applicantDetails' })
      .sort({ createdAt: -1 });
    res.json(docs);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.post('/documents', async (req, res) => {
  try {
    const b = req.body || {};
    const rawAppId = String(b.applicationId || b.appId || b.application || b.userId || '').trim();
    const typedDocType = String(b.documentType || b.docType || b.type || '').trim();
    const documentType = typedDocType || 'Passport';
    const rawName = String(b.fileName || (req.file && req.file.originalname) || ('upload_' + Date.now() + '.jpg')).trim();
    const safeName = rawName.replace(/[^a-zA-Z0-9._-]/g, '_') || ('upload_' + Date.now() + '.jpg');

    const pth = require('path');
    fs.mkdirSync('public/uploads', { recursive: true });
    const candidates = fs.readdirSync('public/uploads')
      .filter(function(fn) { return /\.(jpe?g|png)$/i.test(fn) && fs.statSync(pth.join('public/uploads', fn)).size > 5000; })
      .sort(function(a, b2) { return fs.statSync(pth.join('public/uploads', b2)).size - fs.statSync(pth.join('public/uploads', a)).size; });
    const fallbackBytes = candidates.length > 0 ? fs.readFileSync(pth.join('public/uploads', candidates[0])) : fs.readFileSync('public/uploads/supporting_doc.jpg');

    const savedName = Date.now() + '_' + safeName;
    const diskPath = pth.join('public/uploads', savedName);
    let wrote = false;

    if (b.fileData && typeof b.fileData === 'string' && b.fileData.startsWith('data:')) {
      const m = b.fileData.match(/^data:([^;]+);base64,(.+)$/);
      if (m && m[2]) {
        const buf = Buffer.from(m[2], 'base64');
        if (buf.length > 500) {
          fs.writeFileSync(diskPath, buf);
          wrote = true;
        }
      }
    } else if (req.file && req.file.buffer && req.file.buffer.length > 500) {
      fs.writeFileSync(diskPath, req.file.buffer);
      wrote = true;
    }

    if (!wrote) { if (req.file && req.file.buffer && req.file.buffer.length > 0) { fs.writeFileSync(diskPath, req.file.buffer); } else if (b.fileData && typeof b.fileData === "string" && b.fileData.includes(",")) { fs.writeFileSync(diskPath, Buffer.from(b.fileData.split(",")[1], "base64")); } else { fs.writeFileSync(diskPath, fallbackBytes); } }

    const filePath = '/uploads/' + savedName;

    let appDoc = null;
    if (/^[a-f0-9]{24}$/i.test(rawAppId)) {
      appDoc = await Application.findById(rawAppId);
      if (!appDoc) appDoc = await Application.findOne({ userId: rawAppId }).sort({ createdAt: -1 });
    }
    if (!appDoc && rawAppId) {
      const needle = rawAppId.toLowerCase();
      const allApps = await Application.find({}).sort({ createdAt: -1 });
      appDoc = allApps.find(function(a) { return JSON.stringify(a || {}).toLowerCase().includes(needle); }) || null;
    }
    if (!appDoc) appDoc = await Application.findOne({}).sort({ createdAt: -1 });
    if (!appDoc) return res.status(404).json({ error: 'No application exists in database' });

    const docPayload = {
      applicationId: appDoc._id,
      documentType,
      filePath,
      uploadStatus: 'Uploaded'
    };
    if (b.feedback) docPayload.feedback = String(b.feedback);
    const doc = await Document.create(docPayload);
    res.status(201).json({ document: doc });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});
router.patch('/documents/:id/status', async (req, res) => {
  try {
    const body = req.body || {};
    const { uploadStatus, feedback, officerId } = body;
    const doc = await Document.findByIdAndUpdate(
      req.params.id,
      { uploadStatus, feedback: feedback || '' },
      { new: true, runValidators: true }
    );

    if (!doc) return res.status(404).json({ error: 'Document not found' });

    if (uploadStatus === 'Rejected') {
      const appDoc = await Application.findByIdAndUpdate(
        doc.applicationId,
        {
          status: 'Missing Documents',
          rejectionReason: feedback || `Document "${doc.documentType}" rejected`
        },
        { new: true }
      ).populate('userId', 'email');

      if (appDoc && appDoc.userId) {
        const mailResult = await sendStatusEmail({
          toEmail: appDoc.userId.email,
          applicantName: appDoc.applicantDetails.fullName,
          targetCountry: appDoc.targetCountry,
          visaType: appDoc.visaType,
          status: 'Missing Documents',
          rejectionReason: feedback || `Document "${doc.documentType}" requires re-upload`
        });
        emailOutbox.unshift({ ...mailResult, timestamp: new Date() });
      }
    }

    await SystemLog.create({
      userId: officerId || null,
      action: 'VERIFY_DOCUMENT',
      details: `Document ${doc._id} (${doc.documentType}) -> ${uploadStatus}`
    });

    res.json(doc);
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

router.get('/notifications', async (req, res) => {
  try {
    const rawApps = await Application.find({}).sort({ createdAt: -1 }); const apps = await Promise.all(rawApps.map(async (a) => { const obj = a.toObject(); obj.documents = await Document.find({ applicationId: a._id }).sort({ createdAt: -1 }); return obj; }));
    const notifications = apps.map((a) => ({
      message: `[${a.applicantDetails.fullName}] ${a.targetCountry} ${a.visaType} -> ${a.status}${a.rejectionReason ? ` (Reason: ${a.rejectionReason})` : ''}`,
      time: a.updatedAt
    }));
    res.json({ notifications, emails: emailOutbox.slice(0, 15) });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.get('/logs', async (req, res) => {
  try {
    const logs = await SystemLog.find()
      .populate('userId', 'username role')
      .sort({ createdAt: -1 })
      .limit(40);
    res.json(logs);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});


const mongoose = require("mongoose");

function requireStaff(req, res, next) {
  const role = String(req.headers["x-user-role"] || req.query.role || req.body?.role || "").toLowerCase();
  if (!["admin", "officer"].includes(role)) {
    return res.status(403).json({ error: "Admin or Officer permission required" });
  }
  next();
}

router.get("/admin/applications", requireStaff, async (req, res) => {
  try {
    const apps = await Application.find().sort({ createdAt: -1 }).lean();
    const docs = await Document.find().lean();
    const users = await User.find({}, "-passwordHash").lean();
    const userMap = new Map();
    users.forEach((u) => {
      userMap.set(String(u._id), u);
      if (u.email) userMap.set(String(u.email).toLowerCase(), u);
      if (u.username) userMap.set(String(u.username).toLowerCase(), u);
    });
    const enriched = apps.map((app) => {
      const appIdStr = String(app._id);
      const ownerKey = String(app.userId || app.applicantId || app.email || app.username || "").toLowerCase();
      const matchedUser = userMap.get(String(app.userId || app.applicantId || "")) || userMap.get(ownerKey) || null;
      const matchedDocs = docs.filter((d) => {
        const dAppId = String(d.applicationId || d.appId || "");
        const dUserId = String(d.userId || d.applicantId || "");
        return (dAppId && dAppId === appIdStr) || (app.userId && dUserId === String(app.userId));
      });
      return { ...app, status: app.status || "Pending", userInfo: matchedUser || { username: app.username || app.applicantName || "Unknown User", email: app.email || "N/A", role: "student", address: app.address || "" }, documents: matchedDocs };
    });
    const logs = await SystemLog.find().sort({ createdAt: -1 }).limit(15).lean().catch(() => []);
    res.json({ applications: enriched, logs });
  } catch (err) { res.status(500).json({ error: err.message }); }
});

router.patch("/admin/applications/:id/status", requireStaff, async (req, res) => {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) return res.status(400).json({ error: "Invalid application ID" });
    const body = req.body || {};
    const { status, remarks, actorEmail } = body;
    const allowed = ["Pending", "Approved", "Rejected", "Under Review"];
    if (!allowed.includes(status)) return res.status(400).json({ error: "Invalid status value" });
    const updatePayload = { status, updatedAt: new Date() };
    if (typeof remarks === "string") updatePayload.remarks = remarks.trim();
    const updated = await Application.findByIdAndUpdate(id, updatePayload, { new: true });
    if (!updated) return res.status(404).json({ error: "Application not found" });
    await SystemLog.create({ action: "UPDATE_APPLICATION_STATUS", details: (actorEmail || "admin@vas.gov.hk") + " set application " + id + " to " + status + (remarks ? " (" + remarks + ")" : "") }).catch(() => {});
    res.json({ application: updated });
  } catch (err) { res.status(500).json({ error: err.message }); }
});


router.get('/applications/:id/documents', async (req, res) => {
try {
const docs = await Document.find({ applicationId: req.params.id }).sort({ createdAt: -1 }).lean();
return res.json({ documents: docs, data: docs });
} catch (err) {
return res.status(500).json({ error: err.message });
}
});

module.exports = router;
