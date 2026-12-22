// CLI script to provision a platform admin account. This is intentionally
// NOT exposed via any HTTP endpoint - creating a platform_admin is an
// operator action (run on the server / in the deploy pipeline), never a
// public API call, to avoid privilege-escalation via self-signup.
//
// Usage:
//   node src/createPlatformAdmin.js "Jane Doe" jane@company.com "strongpassword123"
//
// Or via npm script:
//   npm run create-admin -- "Jane Doe" jane@company.com "strongpassword123"
require('dotenv').config();
const mongoose = require('mongoose');
const connectDB = require('./config/db');
const User = require('./models/User');

async function run() {
  const [, , name, email, password] = process.argv;
  if (!name || !email || !password) {
    console.error('Usage: node src/createPlatformAdmin.js "<name>" <email> <password>');
    process.exit(1);
  }
  if (password.length < 6) {
    console.error('Password must be at least 6 characters.');
    process.exit(1);
  }

  await connectDB();

  const existing = await User.findOne({ email: email.toLowerCase() });
  if (existing) {
    if (existing.role === 'platform_admin') {
      console.log(`[create-admin] ${email} is already a platform admin. Nothing to do.`);
    } else {
      existing.role = 'platform_admin';
      await existing.save();
      console.log(`[create-admin] Promoted existing user ${email} to platform_admin.`);
    }
  } else {
    await User.create({ name, email, password, role: 'platform_admin' });
    console.log(`[create-admin] Created new platform_admin: ${email}`);
  }

  await mongoose.disconnect();
}

run().catch((err) => {
  console.error('[create-admin] failed:', err.message);
  process.exit(1);
});
