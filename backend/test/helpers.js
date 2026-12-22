// Test harness: starts a throwaway single-node replica set mongod (transactions
// need one), boots the Express app on a random port, and offers small factories.
const { spawn } = require('child_process');
const fs = require('fs');
const os = require('os');
const path = require('path');
const net = require('net');
const mongoose = require('mongoose');

process.env.JWT_SECRET = 'test_secret';
process.env.NODE_ENV = 'test';

function freePort() {
  return new Promise((resolve, reject) => {
    const s = net.createServer();
    s.listen(0, '127.0.0.1', () => {
      const { port } = s.address();
      s.close(() => resolve(port));
    });
    s.on('error', reject);
  });
}

let mongod, dbDir, server, baseUrl;

async function start() {
  const port = await freePort();
  dbDir = fs.mkdtempSync(path.join(os.tmpdir(), 'hb-test-'));
  const bin = process.env.MONGOD_PATH || 'mongod';
  mongod = spawn(bin, ['--dbpath', dbDir, '--port', String(port), '--bind_ip', '127.0.0.1', '--replSet', 'rs0'], {
    stdio: 'ignore',
  });
  // wait until it accepts connections, then initiate the replica set
  const direct = `mongodb://127.0.0.1:${port}/?directConnection=true`;
  let ok = false;
  for (let i = 0; i < 60 && !ok; i++) {
    try {
      const c = await mongoose.createConnection(direct, { serverSelectionTimeoutMS: 500 }).asPromise();
      try {
        await c.db.admin().command({
          replSetInitiate: { _id: 'rs0', members: [{ _id: 0, host: `127.0.0.1:${port}` }] },
        });
      } catch (e) {
        if (!/already initialized/i.test(e.message)) throw e;
      }
      await c.close();
      ok = true;
    } catch (e) {
      await new Promise((r) => setTimeout(r, 500));
    }
  }
  if (!ok) throw new Error('mongod did not start');
  await mongoose.connect(`mongodb://127.0.0.1:${port}/hb_test?replicaSet=rs0`);
  // wait for primary
  for (let i = 0; i < 60; i++) {
    const hello = await mongoose.connection.db.admin().command({ hello: 1 });
    if (hello.isWritablePrimary) break;
    await new Promise((r) => setTimeout(r, 250));
  }
  const app = require('../src/app');
  await new Promise((r) => {
    server = app.listen(0, '127.0.0.1', r);
  });
  baseUrl = `http://127.0.0.1:${server.address().port}`;
  // make sure indexes exist before tests rely on them
  await Promise.all(Object.values(mongoose.models).map((m) => m.init()));
}

async function stop() {
  if (server) await new Promise((r) => server.close(r));
  await mongoose.disconnect();
  if (mongod) {
    mongod.kill();
    await new Promise((r) => setTimeout(r, 500));
  }
  try { fs.rmSync(dbDir, { recursive: true, force: true }); } catch (_) {}
}

async function reset() {
  const cols = await mongoose.connection.db.collections();
  await Promise.all(cols.map((c) => c.deleteMany({})));
}

async function api(method, url, { token, body } = {}) {
  const res = await fetch(baseUrl + url, {
    method,
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  let json = null;
  try { json = await res.json(); } catch (_) {}
  return { status: res.status, body: json };
}

let counter = 0;
async function makeUser(role = 'customer', extra = {}) {
  const User = require('../src/models/User');
  const generateToken = require('../src/utils/generateToken');
  counter += 1;
  const user = await User.create({
    name: `User ${counter}`, email: `u${counter}_${Date.now()}@test.com`, password: 'secret12', role, ...extra,
  });
  return { user, token: generateToken(user) };
}

async function makeHotel(owner, extra = {}) {
  const Hotel = require('../src/models/Hotel');
  return Hotel.create({ name: 'Test Hotel', location: { city: 'Hyderabad' }, owner: owner._id, status: 'approved', ...extra });
}

async function makeRoomType(hotel, extra = {}) {
  const RoomType = require('../src/models/RoomType');
  return RoomType.create({ hotel: hotel._id, name: 'Deluxe', basePricePerNight: 1000, totalUnits: 1, ...extra });
}

function daysFromNow(n) {
  const d = new Date();
  d.setUTCHours(0, 0, 0, 0);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

module.exports = { start, stop, reset, api, makeUser, makeHotel, makeRoomType, daysFromNow };
