const express = require('express');
const request = require('supertest');
const createApp = require('../src/app');
const { connect, disconnect } = require('./helpers');
const { makeLimiter } = require('../src/middleware/rateLimit');
const { toCsv, cell } = require('../src/utils/csv');
const { deepSanitize } = require('../src/utils/sanitize');
const { meta, escapeRegex } = require('../src/utils/pagination');

const app = createApp();

beforeAll(connect);
afterAll(disconnect);

test('GET /api/health reports the database as up', async () => {
  const res = await request(app).get('/api/health');
  expect(res.status).toBe(200);
  expect(res.body).toMatchObject({ status: 'ok', db: 'up' });
});

test('unknown routes return a JSON 404 from the central error handler', async () => {
  const res = await request(app).get('/api/v1/nope');
  expect(res.status).toBe(404);
  expect(res.body.status).toBe('error');
});

test('malformed JSON returns 400', async () => {
  const res = await request(app).post('/api/v1/auth/login').set('Content-Type', 'application/json').send('{bad json');
  expect(res.status).toBe(400);
});

test('the OpenAPI document is served and lists the v1 routes', async () => {
  const res = await request(app).get('/api/v1/openapi.json');
  expect(res.status).toBe(200);
  expect(res.body.paths['/courses']).toBeDefined();
  expect(res.body.paths['/submissions/{id}/grade']).toBeDefined();
});

test('CORS rejects origins that are not allow-listed', async () => {
  const bad = await request(app).get('/api/health').set('Origin', 'https://evil.example');
  expect(bad.status).toBe(403);
  const good = await request(app).get('/api/health').set('Origin', 'http://localhost:5173');
  expect(good.status).toBe(200);
  expect(good.headers['access-control-allow-origin']).toBe('http://localhost:5173');
});

test('security headers are set by helmet', async () => {
  const res = await request(app).get('/api/health');
  expect(res.headers['x-content-type-options']).toBe('nosniff');
  expect(res.headers['x-powered-by']).toBeUndefined();
});

test('the rate limiter returns 429 after the limit', async () => {
  const mini = express();
  mini.use(makeLimiter({ windowMs: 60000, max: 2 }));
  mini.get('/', (req, res) => res.send('ok'));
  expect((await request(mini).get('/')).status).toBe(200);
  expect((await request(mini).get('/')).status).toBe(200);
  expect((await request(mini).get('/')).status).toBe(429);
});

test('CSV cells are quoted and formulas are neutralised', () => {
  expect(cell('a,b')).toBe('"a,b"');
  expect(cell('say "hi"')).toBe('"say ""hi"""');
  expect(cell('=SUM(A1:A2)')).toBe("'=SUM(A1:A2)");
  expect(toCsv([{ key: 'x', label: 'X' }], [{ x: 1 }, { x: null }])).toBe('X\n1\n\n');
});

test('deepSanitize strips markup but leaves passwords untouched', () => {
  const out = deepSanitize({ name: '<img src=x onerror=alert(1)>Ann', nested: { t: '<script>x</script>ok' }, password: 'a<b>c' });
  expect(out.name).not.toContain('<');
  expect(out.nested.t).toBe('ok');
  expect(out.password).toBe('a<b>c');
});

test('pagination helpers', () => {
  expect(meta(25, 2, 10)).toEqual({ page: 2, limit: 10, total: 25, totalPages: 3 });
  expect(meta(0, 1, 10).totalPages).toBe(1);
  expect(new RegExp(escapeRegex('a.b*')).test('a.b*')).toBe(true);
  expect(new RegExp(escapeRegex('a.b*')).test('axbb')).toBe(false);
});
