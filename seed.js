require('dotenv').config();
const crypto = require('crypto');
const mongoose = require('mongoose');

const connectDB = require('./config/db');
const User = require('./models/User');
const Application = require('./models/Application');
const Document = require('./models/Document');
const SystemLog = require('./models/SystemLog');

function hashPassword(password) {
  return crypto.createHash('sha256').update(password).digest('hex');
}

async function runSeed() {
  await connectDB(process.env.MONGO_URI);

  let student = await User.findOne({ username: 'student_demo' });
  if (!student) {
    student = await User.create({
      username: 'student_demo',
      email: 'student_demo@example.com',
      passwordHash: hashPassword('123456'),
      role: 'student',
      address: 'Kowloon, Hong Kong'
    });
  }

  let officer = await User.findOne({ username: 'officer_demo' });
  if (!officer) {
    officer = await User.create({
      username: 'officer_demo',
      email: 'officer_demo@example.com',
      passwordHash: hashPassword('123456'),
      role: 'officer',
      address: 'Immigration Headquarters'
    });
  }

  const existingApp = await Application.findOne({ userId: student._id, targetCountry: 'UK' });
  if (!existingApp) {
    const appDoc = await Application.create({
      userId: student._id,
      targetCountry: 'UK',
      visaType: 'Student Visa (Tier 4)',
      applicantDetails: {
        fullName: 'Law Wan In',
        age: 23,
        passportNumber: 'K12345678',
        passportExpiry: '2030-08-12',
        currentAddress: 'Flat A, 12/F, Kowloon, Hong Kong',
        hostInstitutionOrCompany: 'University of Sheffield',
        localAccommodationAddress: 'Endcliffe Student Village, Sheffield S10 3DG, UK'
      },
      countrySpecificData: {
        casNumber14Digits: '12345678901234',
        bankDeposit28DayRuleMet: 'Yes',
        tbTestCertificateNo: 'UKVI-TB-2026-8891'
      },
      status: 'Under Review',
      isSubmitted: true
    });

    await Document.create({
      applicationId: appDoc._id,
      documentType: 'CAS Statement & Passport Scan',
      filePath: '/uploads/uk_cas_passport.pdf',
      uploadStatus: 'Uploaded'
    });

    await SystemLog.create({
      userId: student._id,
      action: 'SEED_APPLICATION',
      details: `Seeded full UK Student Visa application for Law Wan In (${appDoc._id})`
    });
  }

  console.log('Seed completed successfully');
  await mongoose.connection.close();
}

runSeed().catch((err) => {
  console.error('Seed error:', err.message);
  process.exit(1);
});
