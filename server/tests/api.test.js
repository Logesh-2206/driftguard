import request from 'supertest';
import { createApp } from '../src/app.js';

const app = createApp();

describe('DriftGuard API HTTP contract', () => {
  test('GET /api/v1/health returns service metadata', async () => {
    const res = await request(app).get('/api/v1/health');
    expect(res.status).toBe(200);
    expect(res.body.status).toBe('ok');
    expect(res.body.service).toBe('driftguard-api');
  });

  test('POST /api/v1/auth/register rejects invalid payload with structured 400 errors', async () => {
    const res = await request(app).post('/api/v1/auth/register').send({
      name: 'A',
      email: 'not-an-email',
      password: '123',
    });

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
    expect(Array.isArray(res.body.error.details)).toBe(true);
    expect(res.body.error.details.length).toBeGreaterThanOrEqual(3);
  });

  test('GET /api/v1/projects rejects missing or invalid Bearer tokens with 401', async () => {
    const noToken = await request(app).get('/api/v1/projects');
    expect(noToken.status).toBe(401);
    expect(noToken.body.error.code).toBe('UNAUTHORIZED');

    const badToken = await request(app)
      .get('/api/v1/projects')
      .set('Authorization', 'Bearer malformed.jwt.token');
    expect(badToken.status).toBe(401);
    expect(badToken.body.error.code).toBe('INVALID_TOKEN');
  });

  test('unknown routes return structured 404 JSON', async () => {
    const res = await request(app).get('/api/v1/does-not-exist');
    expect(res.status).toBe(404);
    expect(res.body.error.code).toBe('NOT_FOUND');
  });
});
