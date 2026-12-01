const mongoose = require('mongoose');

const applicationSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    targetCountry: { type: String, enum: ['UK', 'SG', 'TW'], required: true },
    visaType: { type: String, required: true, trim: true },
    applicantDetails: {
      fullName: { type: String, required: true, trim: true },
      age: { type: Number, required: true, min: 1 },
      passportNumber: { type: String, required: true, trim: true },
      passportExpiry: { type: String, required: true, trim: true },
      currentAddress: { type: String, required: true, trim: true },
      hostInstitutionOrCompany: { type: String, required: true, trim: true },
      localAccommodationAddress: { type: String, required: true, trim: true }
    },
    countrySpecificData: {
      type: mongoose.Schema.Types.Mixed,
      default: {}
    },
    status: {
      type: String,
      enum: ['Draft', 'Pending', 'Under Review', 'Approved', 'Rejected', 'Missing Documents'],
      default: 'Pending'
    },
    isSubmitted: { type: Boolean, default: true },
    rejectionReason: { type: String, default: '' },
    submittedAt: { type: Date, default: Date.now }
  },
  { timestamps: true }
);

module.exports = mongoose.model('Application', applicationSchema);
