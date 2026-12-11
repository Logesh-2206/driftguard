import mongoose from 'mongoose';
import request from 'supertest';
import { MongoMemoryServer } from 'mongodb-memory-server';
import { createApp } from '../src/app.js';
import { User } from '../src/models/User.js';
import { Project } from '../src/models/Project.js';
import { EnvConfig } from '../src/models/EnvConfig.js';
import { ConfigRevision } from '../src/models/ConfigRevision.js';

const app = createApp();
let mongod = null;

beforeAll(async () => {
  mongod = await MongoMemoryServer.create();
  await mongoose.connect(mongod.getUri());
}, 120000);

afterEach(async () => {
  await Promise.all([
    User.deleteMany({}),
    Project.deleteMany({}),
    EnvConfig.deleteMany({}),
    ConfigRevision.deleteMany({}),
  ]);
});

afterAll(async () => {
  await mongoose.disconnect();
  if (mongod) {
    await mongod.stop();
  }
});

describe('DriftGuard MongoDB end-to-end workflows', () => {
  test('register, create project, detect drift, import .env, and roll back revision', async () => {
    const reg = await request(app).post('/api/v1/auth/register').send({
      name: 'Test Engineer',
      email: 'eng@driftguard.dev',
      password: 'Password123!',
    });
    expect(reg.status).toBe(201);
    const token = reg.body.token;
    const authHeader = { Authorization: `Bearer ${token}` };

    const created = await request(app)
      .post('/api/v1/projects')
      .set(authHeader)
      .send({
        name: 'Payments API',
        description: 'Payment microservice',
        environments: ['development', 'production'],
        schemaKeys: [
          { key: 'PORT', type: 'number', required: true, isSecret: false },
          { key: 'API_SECRET', type: 'string', required: true, isSecret: true },
        ],
      });
    expect(created.status).toBe(201);
    const projectId = created.body.project.id;

    const devImport = await request(app)
      .post(`/api/v1/projects/${projectId}/environments/development/import`)
      .set(authHeader)
      .send({
        rawText: 'PORT=4000\nAPI_SECRET=shared-secret-value\n',
        mode: 'replace',
        note: 'Initial dev import',
      });
    expect(devImport.status).toBe(200);
    expect(devImport.body.version).toBe(2);

    const prodUpdate = await request(app)
      .put(`/api/v1/projects/${projectId}/environments/production`)
      .set(authHeader)
      .send({
        entries: [
          { key: 'PORT', value: 'bad-port' },
          { key: 'API_SECRET', value: 'shared-secret-value' },
        ],
        note: 'Broken prod push',
      });
    expect(prodUpdate.status).toBe(200);
    expect(prodUpdate.body.version).toBe(2);

    const matrix = await request(app)
      .get(`/api/v1/projects/${projectId}/matrix`)
      .set(authHeader);
    expect(matrix.status).toBe(200);
    const codes = matrix.body.issues.map((i) => i.code);
    expect(codes).toContain('TYPE_MISMATCH');
    expect(codes).toContain('SHARED_SECRET_WARNING');

    const prodFix = await request(app)
      .put(`/api/v1/projects/${projectId}/environments/production`)
      .set(authHeader)
      .send({
        entries: [
          { key: 'PORT', value: '8080' },
          { key: 'API_SECRET', value: 'unique-prod-secret-999' },
        ],
        note: 'Fixed prod values',
      });
    expect(prodFix.status).toBe(200);
    expect(prodFix.body.version).toBe(3);

    const exported = await request(app)
      .get(`/api/v1/projects/${projectId}/environments/production/export?redactSecrets=true`)
      .set(authHeader);
    expect(exported.status).toBe(200);
    expect(exported.body.content).toContain('PORT=8080');
    expect(exported.body.content).toContain('API_SECRET=<REDACTED>');

    const rollback = await request(app)
      .post(`/api/v1/projects/${projectId}/environments/production/rollback/2`)
      .set(authHeader);
    expect(rollback.status).toBe(200);
    expect(rollback.body.version).toBe(4);

    const revisions = await request(app)
      .get(`/api/v1/projects/${projectId}/environments/production/revisions`)
      .set(authHeader);
    expect(revisions.status).toBe(200);
    expect(revisions.body.revisions[0].note).toBe('Rollback to v2');
  });

  test('enforces optimistic version locking, rejects duplicate schema keys, and handles invalid ObjectId', async () => {
    const reg = await request(app).post('/api/v1/auth/register').send({
      name: 'Lock Tester',
      email: 'lock@driftguard.dev',
      password: 'Password123!',
    });
    const authHeader = { Authorization: `Bearer ${reg.body.token}` };

    const badId = await request(app).get('/api/v1/projects/not-a-valid-id').set(authHeader);
    expect(badId.status).toBe(400);
    expect(badId.body.error.code).toBe('INVALID_ID');

    const created = await request(app)
      .post('/api/v1/projects')
      .set(authHeader)
      .send({ name: 'Auth API', environments: ['production'] });
    const projectId = created.body.project.id;

    const dupSchema = await request(app)
      .put(`/api/v1/projects/${projectId}/schema`)
      .set(authHeader)
      .send({
        schemaKeys: [
          { key: 'PORT', type: 'number', required: true },
          { key: 'PORT', type: 'string', required: false },
        ],
      });
    expect(dupSchema.status).toBe(400);
    expect(dupSchema.body.error.code).toBe('VALIDATION_ERROR');

    const okUpdate = await request(app)
      .put(`/api/v1/projects/${projectId}/environments/production`)
      .set(authHeader)
      .send({
        entries: [{ key: 'PORT', value: '8080' }],
        expectedVersion: 1,
        note: 'Set initial port',
      });
    expect(okUpdate.status).toBe(200);
    expect(okUpdate.body.version).toBe(2);

    const staleUpdate = await request(app)
      .put(`/api/v1/projects/${projectId}/environments/production`)
      .set(authHeader)
      .send({
        entries: [{ key: 'PORT', value: '9090' }],
        expectedVersion: 1,
        note: 'Stale tab overwrite attempt',
      });
    expect(staleUpdate.status).toBe(409);
    expect(staleUpdate.body.error.code).toBe('VERSION_CONFLICT');
  });
});
