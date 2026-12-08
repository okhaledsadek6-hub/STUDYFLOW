const request = require('supertest');
const createApp = require('../src/app');
const { connect, disconnect, reset, makeUser, bearer } = require('./helpers');
const User = require('../src/models/User');

const app = createApp();
const valid = { name: 'Mona Adel', email: 'mona@test.dev', password: 'Secret123' };
const cookieOf = res => res.headers['set-cookie'][0].split(';')[0];

beforeAll(connect);
afterAll(disconnect);
beforeEach(reset);

describe('registration', () => {
  test('creates a student, hashes the password and returns an access token', async () => {
    const res = await request(app).post('/api/v1/auth/register').send(valid);
    expect(res.status).toBe(201);
    expect(res.body.user.role).toBe('student');
    expect(res.body.accessToken).toBeTruthy();
    const stored = await User.findOne({ email: valid.email }).select('+passwordHash');
    expect(stored.passwordHash).not.toBe(valid.password);
    expect(stored.passwordHash).toMatch(/^\$2[aby]\$/);
  });

  test('ignores a role sent by the client (no self-promotion to admin)', async () => {
    const res = await request(app).post('/api/v1/auth/register').send({ ...valid, role: 'admin' });
    expect(res.status).toBe(201);
    expect(res.body.user.role).toBe('student');
  });

  test('rejects a duplicate email with 409', async () => {
    await request(app).post('/api/v1/auth/register').send(valid);
    const res = await request(app).post('/api/v1/auth/register').send(valid);
    expect(res.status).toBe(409);
  });

  test('rejects a weak password with field-level details', async () => {
    const res = await request(app).post('/api/v1/auth/register').send({ ...valid, password: 'short' });
    expect(res.status).toBe(400);
    expect(res.body.status).toBe('error');
    expect(res.body.details.some(d => d.field === 'password')).toBe(true);
  });

  test('strips HTML/script from the name (XSS sanitization)', async () => {
    const res = await request(app).post('/api/v1/auth/register').send({ ...valid, name: '<script>alert(1)</script>Bob <b>Smith</b>' });
    expect(res.status).toBe(201);
    expect(res.body.user.name).not.toContain('<');
    expect(res.body.user.name).toContain('Bob');
  });
});

describe('login', () => {
  beforeEach(async () => { await request(app).post('/api/v1/auth/register').send(valid); });

  test('logs in with correct credentials and sets an HTTP-only refresh cookie', async () => {
    const res = await request(app).post('/api/v1/auth/login').send({ email: valid.email, password: valid.password });
    expect(res.status).toBe(200);
    expect(res.headers['set-cookie'][0]).toMatch(/HttpOnly/i);
  });

  test('returns 401 for a wrong password', async () => {
    const res = await request(app).post('/api/v1/auth/login').send({ email: valid.email, password: 'Wrong1234' });
    expect(res.status).toBe(401);
  });

  test('blocks NoSQL operator injection in the login body', async () => {
    const res = await request(app).post('/api/v1/auth/login').send({ email: { $ne: null }, password: { $ne: null } });
    expect([400, 401]).toContain(res.status);
    expect(res.body.accessToken).toBeUndefined();
  });

  test('returns 403 for a deactivated account', async () => {
    await User.updateOne({ email: valid.email }, { active: false });
    const res = await request(app).post('/api/v1/auth/login').send({ email: valid.email, password: valid.password });
    expect(res.status).toBe(403);
  });
});

describe('sessions and tokens', () => {
  test('GET /auth/me requires a token', async () => {
    expect((await request(app).get('/api/v1/auth/me')).status).toBe(401);
  });

  test('GET /auth/me returns the current user with a valid token', async () => {
    const { token, user } = await makeUser('staff');
    const res = await request(app).get('/api/v1/auth/me').set(bearer(token));
    expect(res.status).toBe(200);
    expect(res.body.user.email).toBe(user.email);
  });

  test('rejects a tampered token', async () => {
    const { token } = await makeUser();
    const res = await request(app).get('/api/v1/auth/me').set(bearer(token + 'x'));
    expect(res.status).toBe(401);
  });

  test('refresh rotates the token and detects reuse of the old one', async () => {
    const login = await request(app).post('/api/v1/auth/register').send(valid);
    const first = cookieOf(login);
    const rotated = await request(app).post('/api/v1/auth/refresh').set('Cookie', first);
    expect(rotated.status).toBe(200);
    expect(rotated.body.accessToken).toBeTruthy();
    const second = cookieOf(rotated);
    expect(second).not.toBe(first);

    const reuse = await request(app).post('/api/v1/auth/refresh').set('Cookie', first);
    expect(reuse.status).toBe(401);
    // reuse revokes the whole family, so the newest token no longer works either
    const afterReuse = await request(app).post('/api/v1/auth/refresh').set('Cookie', second);
    expect(afterReuse.status).toBe(401);
  });

  test('logout revokes the refresh token', async () => {
    const login = await request(app).post('/api/v1/auth/register').send(valid);
    const cookie = cookieOf(login);
    await request(app).post('/api/v1/auth/logout').set('Cookie', cookie);
    const res = await request(app).post('/api/v1/auth/refresh').set('Cookie', cookie);
    expect(res.status).toBe(401);
  });
});
