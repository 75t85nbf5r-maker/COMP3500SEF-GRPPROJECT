const mongoose = require('mongoose');

const systemLogSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    action: { type: String, required: true, trim: true },
    details: { type: String, default: '' }
  },
  { timestamps: true }
);

module.exports = mongoose.model('SystemLog', systemLogSchema);
