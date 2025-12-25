const mongoose = require('mongoose');
const { MongoMemoryServer } = require('mongodb-memory-server');
const request = require('supertest');

// increase timeout to allow mongodb-memory-server to download/start on CI or slow networks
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

describe('auth endpoints', () => {
  test('register and login', async () => {
    await request(app)
      .post('/auth/register')
      .send({ username: 'u1', password: 'pass', role: 'driver', name: 'User One' })
      .expect(201);

    const loginRes = await request(app)
      .post('/auth/login')
      .send({ username: 'u1', password: 'pass' })
      .expect(200);

    expect(loginRes.body.accessToken).toBeDefined();
    expect(loginRes.body.refreshToken).toBeDefined();
    expect(loginRes.body.user.username).toBe('u1');
  });

  test('protected endpoint requires auth', async () => {
    const loginRes = await request(app)
      .post('/auth/register')
      .send({ username: 'u2', password: 'pass', role: 'driver', name: 'User Two' })
      .expect(201);

    const login = await request(app).post('/auth/login').send({ username: 'u2', password: 'pass' }).expect(200);
    const token = login.body.accessToken;

    await request(app).get('/api/drivers').expect(401);
    await request(app).get('/api/drivers').set('Authorization', `Bearer ${token}`).expect(200);
  });
});