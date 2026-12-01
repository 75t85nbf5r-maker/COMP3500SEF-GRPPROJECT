const mongoose = require('mongoose');

async function connectDB(mongoUri) {
  if (!mongoUri) {
    throw new Error('Missing MONGO_URI in environment variables');
  }
  mongoose.connection.on('disconnected', () => {
    console.warn('MongoDB disconnected');
  });
  await mongoose.connect(mongoUri);
  console.log('MongoDB connected successfully');
}

module.exports = connectDB;
