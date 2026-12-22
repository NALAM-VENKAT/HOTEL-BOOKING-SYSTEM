const app = require('./app');
const connectDB = require('./config/db');
const { port } = require('./config');
const { releaseExpiredHolds } = require('./modules/inventory-holds/hold.service');

async function start() {
  await connectDB();

  app.listen(port, () => {
    console.log(`[server] listening on port ${port}`);
  });

  // safety-net sweeper for expired inventory holds (see hold.service.js)
  setInterval(() => {
    releaseExpiredHolds().catch((err) => console.error('[holds] sweep failed:', err.message));
  }, 60 * 1000);
}

start();
