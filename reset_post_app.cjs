const fs = require('fs');
let api = fs.readFileSync('routes/api.js', 'utf8');

const cleanHandler = `router.post('/applications', async (req, res) => {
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
    const resolvedDetails = applicantDetails || {
      fullName: body.fullName || 'Applicant',
      age: body.age || '',
      passportNumber: body.passportNumber || '',
      passportExpiry: body.passportExpiry || '',
      currentAddress: body.currentAddress || '',
      hostInstitution: body.hostInstitution || '',
      accommodationAddress: body.accommodationAddress || ''
    };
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

    const application = await Application.create({
      userId: user._id,
      targetCountry: resolvedCountry,
      visaType: resolvedVisa,
      applicantDetails: resolvedDetails,
      countrySpecificData: countrySpecificData || {},
      status: isDraft ? 'Draft' : 'Pending'
    });

    if (documentType || filePath) {
      await Document.create({
        applicationId: application._id,
        userId: user._id,
        documentType: documentType || 'Passport & Admission Proof',
        filePath: filePath || '/uploads/supporting_doc.pdf',
        uploadStatus: 'Uploaded'
      });
    }

    res.status(201).json({ application });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});`;

const startIdx = api.indexOf("router.post('/applications'");
const nextRouteIdx = api.indexOf("router.", startIdx + 10);
if (startIdx !== -1 && nextRouteIdx !== -1) {
  api = api.slice(0, startIdx) + cleanHandler + '\n\n' + api.slice(nextRouteIdx);
  fs.writeFileSync('routes/api.js', api);
  console.log('Reset POST /applications cleanly in routes/api.js');
} else {
  console.log('Could not locate route boundaries');
}
