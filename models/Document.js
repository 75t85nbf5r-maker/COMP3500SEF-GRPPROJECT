const mongoose = require('mongoose');

const documentSchema = new mongoose.Schema(
  {
    applicationId: { type: mongoose.Schema.Types.ObjectId, ref: 'Application', required: true },
    documentType: { type: String, required: true, trim: true },
    filePath: { type: String, required: true, trim: true },
    uploadStatus: {
      type: String,
      enum: ['Uploaded', 'Verified', 'Rejected'],
      default: 'Uploaded'
    },
    feedback: { type: String, default: '' }
  },
  { timestamps: true }
);

module.exports = mongoose.model('Document', documentSchema);
