const mongoose = require('mongoose');
const { MongoMemoryServer } = require('mongodb-memory-server');
const request = require('supertest');
const bcrypt = require('bcryptjs');

// allow longer startup for CI
jest.setTimeout(60000);

let mongod;
let app;

const User = require('../src/models/User');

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
  await Promise.all([User.deleteMany({})]);
});

describe('auth edge cases', () => {
  test('register duplicate username returns 409', async () => {
    await request(app)
      .post('/auth/register')
      .send({ username: 'dupuser', password: 'pass' })
      .expect(201);

    await request(app)
      .post('/auth/register')
      .send({ username: 'dupuser', password: 'pass' })
      .expect(409);
  });

  test('login missing fields returns 400', async () => {
    await request(app).post('/auth/login').send({ username: 'nope' }).expect(400);
    await request(app).post('/auth/login').send({ password: 'nope' }).expect(400);
  });

  test('login with wrong password returns 401', async () => {
    const passwordHash = await bcrypt.hash('right', 10);
    await new User({ username: 'u', passwordHash, role: 'driver' }).save();

    await request(app).post('/auth/login').send({ username: 'u', password: 'wrong' }).expect(401);
  });

  test('refresh missing token returns 400, invalid returns 401', async () => {
    await request(app).post('/auth/refresh').send({}).expect(400);
    await request(app).post('/auth/refresh').send({ refreshToken: 'nope' }).expect(401);
  });

  test('refresh rotates token and invalidates old token', async () => {
    // register & login
    await request(app).post('/auth/register').send({ username: 'r1', password: 'p1' }).expect(201);
    const loginRes = await request(app).post('/auth/login').send({ username: 'r1', password: 'p1' }).expect(200);

    const oldRefresh = loginRes.body.refreshToken;
    expect(oldRefresh).toBeDefined();

    // refresh
    const refreshRes = await request(app).post('/auth/refresh').send({ refreshToken: oldRefresh }).expect(200);
    expect(refreshRes.body.refreshToken).toBeDefined();
    expect(refreshRes.body.accessToken).toBeDefined();
    const newRefresh = refreshRes.body.refreshToken;

    // old refresh should now be invalid
    await request(app).post('/auth/refresh').send({ refreshToken: oldRefresh }).expect(401);

    // logout with newRefresh should succeed and then further refresh should fail
    await request(app).post('/auth/logout').send({ refreshToken: newRefresh }).expect(200);
    await request(app).post('/auth/refresh').send({ refreshToken: newRefresh }).expect(401);
  });
});