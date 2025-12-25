const mongoose = require('mongoose');
const { MongoMemoryServer } = require('mongodb-memory-server');
const request = require('supertest');
const bcrypt = require('bcryptjs');

// allow longer startup for CI
jest.setTimeout(60000);

let mongod;
let app;

const User = require('../src/models/User');
const Driver = require('../src/models/Driver');
const Trip = require('../src/models/Trip');

beforeAll(async () => {
  if (process.env.MONGO_URI) {
    await mongoose.connect(process.env.MONGO_URI);
  } else {
    mongod = await MongoMemoryServer.create();
    const uri = mongod.getUri();
    await mongoose.connect(uri);
  }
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

describe('drivers & trips CRUD and auth', () => {
  async function createAdminAndToken() {
    const passwordHash = await bcrypt.hash('adminpass', 10);
    const admin = await new User({ username: 'adminp', passwordHash, role: 'admin' }).save();
    const loginRes = await request(app).post('/auth/login').send({ username: 'adminp', password: 'adminpass' }).expect(200);
    return loginRes.body.accessToken;
  }

  test('creating driver requires auth and supports full CRUD', async () => {
    // without auth
    await request(app).post('/api/drivers').send({ name: 'D1' }).expect(401);

    const token = await createAdminAndToken();

    // create
    const cr = await request(app).post('/api/drivers').set('Authorization', `Bearer ${token}`).send({ name: 'D1', mobile: '111' }).expect(201);
    const id = cr.body._id;
    expect(cr.body.name).toBe('D1');

    // list
    const list = await request(app).get('/api/drivers').set('Authorization', `Bearer ${token}`).expect(200);
    expect(list.body.find(d => d._id === id)).toBeDefined();

    // update
    const updated = await request(app).put(`/api/drivers/${id}`).set('Authorization', `Bearer ${token}`).send({ mobile: '222' }).expect(200);
    expect(updated.body.mobile).toBe('222');

    // delete (returns 204 No Content)
    await request(app).delete(`/api/drivers/${id}`).set('Authorization', `Bearer ${token}`).expect(204);
    const after = await request(app).get('/api/drivers').set('Authorization', `Bearer ${token}`).expect(200);
    expect(after.body.find(d => d._id === id)).toBeUndefined();
  });

  test('trips CRUD updates driver aggregates', async () => {
    const token = await createAdminAndToken();
    // create driver
    const drv = await request(app).post('/api/drivers').set('Authorization', `Bearer ${token}`).send({ name: 'TripDriver' }).expect(201);
    const driverId = drv.body._id;

    // create trip
    const t1 = await request(app).post('/api/trips').set('Authorization', `Bearer ${token}`).send({ date: '2025-02-01', driverId, totalTrips: 3, earnings: 300, subscription: 50, cash: 200, cng: 20, carRent: 100, roomRent: 0, tripPenalty: 50, uberAmount: 0, driverAmount: 200 }).expect(201);
    const tripId = t1.body._id;

    // driver should reflect aggregates
    const drivers1 = await request(app).get('/api/drivers').set('Authorization', `Bearer ${token}`).expect(200);
    const d = drivers1.body.find(x => x._id === driverId);
    expect(d).toBeDefined();
    expect(d.tripPending).toBeGreaterThanOrEqual(50);

    // update trip
    await request(app).put(`/api/trips/${tripId}`).set('Authorization', `Bearer ${token}`).send({ tripPenalty: 0 }).expect(200);
    const drivers2 = await request(app).get('/api/drivers').set('Authorization', `Bearer ${token}`).expect(200);
    const d2 = drivers2.body.find(x => x._id === driverId);
    expect(d2.tripPending).toBeLessThanOrEqual(d.tripPending);

    // delete trip (returns 204 No Content)
    await request(app).delete(`/api/trips/${tripId}`).set('Authorization', `Bearer ${token}`).expect(204);
    const drivers3 = await request(app).get('/api/drivers').set('Authorization', `Bearer ${token}`).expect(200);
    const d3 = drivers3.body.find(x => x._id === driverId);
    expect(d3).toBeDefined();
  });
});