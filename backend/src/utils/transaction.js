const mongoose = require('mongoose');

/**
 * Runs fn(session) in a transaction. On a standalone mongod (no replica set)
 * transactions are unavailable, so fn runs once without a session instead.
 */
async function runInTransaction(fn) {
  const session = await mongoose.startSession();
  try {
    let result;
    try {
      await session.withTransaction(async () => {
        result = await fn(session);
      });
    } catch (err) {
      if (err.message && err.message.includes('Transaction numbers')) return await fn(null);
      throw err;
    }
    return result;
  } finally {
    await session.endSession();
  }
}

module.exports = { runInTransaction };
