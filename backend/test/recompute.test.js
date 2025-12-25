const mongoose = require('mongoose');
const { MongoMemoryServer } = require('mongodb-memory-server');
const request = require('supertest');
const bcrypt = require('bcryptjs');

// increase timeout to allow mongodb-memory-server to download/start on CI or slow networks
jest.setTimeout(60000);

let mongod;
let app;
let server;

const User = require('../src/models/User');
const Driver = require('../src/models/Driver');
const Trip = require('../src/models/Trip');

beforeAll(async () => {
  // allow using a real MongoDB for tests by setting MONGO_URI env var (useful on CI or restricted envs)
  if (process.env.MONGO_URI) {
    await mongoose.connect(process.env.MONGO_URI, { useNewUrlParser: true, useUnifiedTopology: true });
  } else {
    mongod = await MongoMemoryServer.create();
    const uri = mongod.getUri();
    await mongoose.connect(uri);
  }

  // require app after DB is connected so any startup logic that expects DB works
  ({ app } = require('../src/index'));
});

afterAll(async () => {
  await mongoose.disconnect();
  if (mongod && typeof mongod.stop === 'function') {
    await mongod.stop();
  }
});

afterEach(async () => {
  await Promise.all([User.deleteMany({}), Driver.deleteMany({}), Trip.deleteMany({})]);
});

describe('recompute driver stats', () => {
  test('creating trips updates driver aggregates', async () => {
    // seed an admin user
    const passwordHash = await bcrypt.hash('adminpass', 10);
    const admin = await new User({ username: 'admin1', passwordHash, role: 'admin' }).save();

    // login
    const loginRes = await request(app)
      .post('/auth/login')
      .send({ username: 'admin1', password: 'adminpass' })
      .expect(200);

    const token = loginRes.body.accessToken;
    expect(token).toBeDefined();

    // create a driver
    const drvRes = await request(app)
      .post('/api/drivers')
      .set('Authorization', `Bearer ${token}`)
      .send({ name: 'Test Driver', mobile: '9999999999' })
      .expect(201);

    const driverId = drvRes.body._id;

    // create a positive profit trip
    await request(app)
      .post('/api/trips')
      .set('Authorization', `Bearer ${token}`)
      .send({ date: '2025-01-01', driverId, totalTrips: 10, earnings: 1000, subscription: 100, cash: 900, cng: 50, carRent: 200, roomRent: 0, tripPenalty: 0, uberAmount: 0, driverAmount: 900 })
      .expect(201);

    // create a negative profit trip
    await request(app)
      .post('/api/trips')
      .set('Authorization', `Bearer ${token}`)
      .send({ date: '2025-01-02', driverId, totalTrips: 5, earnings: 500, subscription: 150, cash: 200, cng: 50, carRent: 300, roomRent: 0, tripPenalty: 200, uberAmount: 0, driverAmount: 200 })
      .expect(201);

    // fetch drivers and expect aggregates
    const drivers = await request(app)
      .get('/api/drivers')
      .set('Authorization', `Bearer ${token}`)
      .expect(200);

    const d = drivers.body.find(x => x._id === driverId);
    expect(d).toBeDefined();
    // tripPenalty should be 200
    expect(d.tripPending).toBe(200);
    // pending should be > 0 due to negative profit
    expect(d.pending).toBeGreaterThan(0);
  });

  test('recompute endpoint works', async () => {
    const passwordHash = await bcrypt.hash('adminpass', 10);
    const admin = await new User({ username: 'admin2', passwordHash, role: 'admin' }).save();
    const loginRes = await request(app)
      .post('/auth/login')
      .send({ username: 'admin2', password: 'adminpass' })
      .expect(200);
    const token = loginRes.body.accessToken;

    const drvRes = await request(app)
      .post('/api/drivers')
      .set('Authorization', `Bearer ${token}`)
      .send({ name: 'DriverX' })
      .expect(201);
    const driverId = drvRes.body._id;

    // create a trip
    await request(app)
      .post('/api/trips')
      .set('Authorization', `Bearer ${token}`)
      .send({ date: '2025-01-03', driverId, totalTrips: 4, earnings: 400, subscription: 100, cash: 100, cng: 50, carRent: 300, roomRent: 0, tripPenalty: 200, uberAmount: 0, driverAmount: 100 })
      .expect(201);

    // Manually call recompute
    const recomputeRes = await request(app)
      .post(`/api/drivers/${driverId}/recompute`)
      .set('Authorization', `Bearer ${token}`)
      .expect(200);

    expect(recomputeRes.body).toBeDefined();
    expect(recomputeRes.body.tripPending).toBeGreaterThanOrEqual(200);
  });
});