const crypto = require('crypto');
const User = require('./models/User');

function hashPassword(password) {
  return crypto.createHash('sha256').update(password).digest('hex');
}

async function ensureDefaultAdmin() {
  const existing = await User.findOne({ email: 'admin@vas.gov.hk' });
  if (!existing) {
    await User.create({
      username: 'admin',
      email: 'admin@vas.gov.hk',
      passwordHash: hashPassword('123456789'),
      role: 'admin',
      address: ''
    });
    console.log('Default admin created: admin@vas.gov.hk');
  }
}

module.exports = ensureDefaultAdmin;
