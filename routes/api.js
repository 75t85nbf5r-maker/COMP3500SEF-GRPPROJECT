const express = require('express');
const router = express.Router();

const User = require('../models/User');
const Application = require('../models/Application');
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
    const {
      userId,
      targetCountry,
      visaType,
      applicantDetails,
      countrySpecificData,
      documentType,
      filePath,
      isDraft
    } = req.body;

    if (!userId || !targetCountry || !visaType || !applicantDetails) {
      return res.status(400).json({ error: 'Missing required applicant or visa fields' });
    }

    const user = await User.findById(userId);
    if (!user) {
      return res.status(404).json({ error: 'Applicant user account not found' });
    }

    const submitted = !Boolean(isDraft);
    const application = await Application.create({
      userId,
      targetCountry,
      visaType,
      applicantDetails,
      countrySpecificData: countrySpecificData || {},
      status: submitted ? 'Pending' : 'Draft',
      isSubmitted: submitted,
      submittedAt: submitted ? new Date() : null
    });

    let document = null;
    if (documentType || filePath) {
      document = await Document.create({
        applicationId: application._id,
        documentType: documentType || 'Passport & Admission Proof',
        filePath: filePath || '/uploads/supporting_doc.pdf',
        uploadStatus: 'Uploaded'
      });
    }

    await SystemLog.create({
      userId,
      action: submitted ? 'SUBMIT_APPLICATION' : 'SAVE_APPLICATION_DRAFT',
      details: `${submitted ? 'Submitted' : 'Saved draft'} ${targetCountry} ${visaType} for ${applicantDetails.fullName}`
    });

    if (submitted) {
      const mailResult = await sendStatusEmail({
        toEmail: user.email,
        applicantName: applicantDetails.fullName,
        targetCountry,
        visaType,
        status: 'Pending (Application Received)'
      });
      emailOutbox.unshift({ ...mailResult, timestamp: new Date() });
    }

    res.status(201).json({ application, document });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

router.patch('/applications/:id', async (req, res) => {
  try {
    const appDoc = await Application.findById(req.params.id).populate('userId', 'email username');
    if (!appDoc) return res.status(404).json({ error: 'Application not found' });
    if (appDoc.isSubmitted) {
      return res.status(400).json({ error: 'Submitted applications are locked and cannot be edited' });
    }

    const { submitNow, userId } = req.body;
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
    const { status, rejectionReason, officerId } = req.body;
    const updated = await Application.findByIdAndUpdate(
      req.params.id,
      {
        status,
        isSubmitted: true,
        rejectionReason: status === 'Rejected' || status === 'Missing Documents'
          ? (rejectionReason || 'Incomplete or invalid documents')
          : ''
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
    const { applicationId, documentType, filePath, userId } = req.body;
    if (!applicationId || !documentType || !filePath) {
      return res.status(400).json({ error: 'applicationId, documentType, and filePath are required' });
    }

    const doc = await Document.create({
      applicationId,
      documentType,
      filePath,
      uploadStatus: 'Uploaded',
      feedback: ''
    });

    const appDoc = await Application.findByIdAndUpdate(
      applicationId,
      { status: 'Under Review', isSubmitted: true },
      { new: true }
    ).populate('userId', 'email');

    await SystemLog.create({
      userId: userId || null,
      action: 'UPLOAD_DOCUMENT',
      details: `Uploaded ${documentType} (${filePath}) for application ${applicationId}`
    });

    if (appDoc && appDoc.userId) {
      const mailResult = await sendStatusEmail({
        toEmail: appDoc.userId.email,
        applicantName: appDoc.applicantDetails.fullName,
        targetCountry: appDoc.targetCountry,
        visaType: appDoc.visaType,
        status: 'Under Review (Supplementary Document Uploaded)'
      });
      emailOutbox.unshift({ ...mailResult, timestamp: new Date() });
    }

    res.status(201).json(doc);
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

router.patch('/documents/:id/status', async (req, res) => {
  try {
    const { uploadStatus, feedback, officerId } = req.body;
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
    const apps = await Application.find().populate('userId', 'username email').sort({ updatedAt: -1 }).limit(10);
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

module.exports = router;
