import bcrypt from 'bcryptjs';
import { User } from './models/User.js';
import { Project } from './models/Project.js';
import { EnvConfig } from './models/EnvConfig.js';
import { ConfigRevision } from './models/ConfigRevision.js';
import { computeRevisionChanges, normalizeEntries } from './services/driftEngine.js';

async function seedEnvironment(projectId, userId, environment, revisions) {
  let prev = [];
  let version = 0;

  for (const rev of revisions) {
    version += 1;
    const next = normalizeEntries(rev.entries);
    const changes = computeRevisionChanges(prev, next);

    await ConfigRevision.create({
      projectId,
      environment,
      version,
      entries: next,
      changes,
      note: rev.note,
      createdBy: userId,
    });

    prev = next;
  }

  await EnvConfig.create({
    projectId,
    environment,
    entries: prev,
    currentVersion: version,
    updatedBy: userId,
  });
}

export async function seedDemoData() {
  const demoEmail = 'demo@driftguard.dev';
  let user = await User.findOne({ email: demoEmail });
  if (!user) {
    const passwordHash = await bcrypt.hash('DemoPass123!', 10);
    user = await User.create({
      name: 'Demo Engineer',
      email: demoEmail,
      passwordHash,
    });
  }

  const existingProjects = await Project.find({ ownerId: user._id }).select('_id');
  const existingIds = existingProjects.map((p) => p._id);
  if (existingIds.length > 0) {
    await Promise.all([
      EnvConfig.deleteMany({ projectId: { $in: existingIds } }),
      ConfigRevision.deleteMany({ projectId: { $in: existingIds } }),
      Project.deleteMany({ _id: { $in: existingIds } }),
    ]);
  }

  const billingProject = await Project.create({
    ownerId: user._id,
    name: 'Billing API',
    slug: 'billing-api',
    description: 'Core subscription billing and webhook processing service.',
    environments: ['development', 'staging', 'production'],
    schemaKeys: [
      { key: 'PORT', type: 'number', required: true, isSecret: false, description: 'HTTP listen port' },
      { key: 'DATABASE_URL', type: 'url', required: true, isSecret: true, description: 'Primary MongoDB URI' },
      { key: 'JWT_SECRET', type: 'string', required: true, isSecret: true, description: 'HMAC signing secret' },
      { key: 'STRIPE_API_KEY', type: 'string', required: true, isSecret: true, description: 'Stripe secret key' },
      { key: 'ENABLE_INVOICE_PDF', type: 'boolean', required: true, isSecret: false, description: 'Toggle PDF invoice export' },
      { key: 'WEBHOOK_RETRY_POLICY', type: 'json', required: false, isSecret: false, description: 'Retry backoff JSON config' },
    ],
  });

  await seedEnvironment(billingProject._id, user._id, 'development', [
    {
      note: 'Initial local dev setup',
      entries: [
        { key: 'PORT', value: '4000' },
        { key: 'DATABASE_URL', value: 'mongodb://127.0.0.1:27017/billing_dev' },
        { key: 'JWT_SECRET', value: 'dev-shared-jwt-secret-991' },
        { key: 'STRIPE_API_KEY', value: 'sk_test_51devKey0001' },
        { key: 'ENABLE_INVOICE_PDF', value: 'true' },
        { key: 'WEBHOOK_RETRY_POLICY', value: '{"maxAttempts":3,"delayMs":500}' },
      ],
    },
  ]);

  await seedEnvironment(billingProject._id, user._id, 'staging', [
    {
      note: 'Initial staging config',
      entries: [
        { key: 'PORT', value: '8080' },
        { key: 'DATABASE_URL', value: 'mongodb+srv://staging.cluster.internal/billing' },
        { key: 'JWT_SECRET', value: 'staging-unique-secret-482' },
        { key: 'STRIPE_API_KEY', value: 'sk_test_51stagingKey0002' },
        { key: 'ENABLE_INVOICE_PDF', value: 'true' },
      ],
    },
    {
      note: 'Testing port override and webhook config',
      entries: [
        { key: 'PORT', value: 'eighty-eighty' },
        { key: 'DATABASE_URL', value: 'mongodb+srv://staging.cluster.internal/billing' },
        { key: 'JWT_SECRET', value: 'staging-unique-secret-482' },
        { key: 'STRIPE_API_KEY', value: 'sk_test_51stagingKey0002' },
        { key: 'ENABLE_INVOICE_PDF', value: 'true' },
        { key: 'STRPE_API_KEY', value: 'sk_test_typo_key' },
      ],
    },
  ]);

  await seedEnvironment(billingProject._id, user._id, 'production', [
    {
      note: 'Initial production release v1',
      entries: [
        { key: 'PORT', value: '8080' },
        { key: 'DATABASE_URL', value: 'mongodb+srv://prod.cluster.internal/billing' },
        { key: 'JWT_SECRET', value: 'prod-strong-secret-v1-xyz' },
        { key: 'STRIPE_API_KEY', value: 'sk_live_51prodKey9981' },
        { key: 'ENABLE_INVOICE_PDF', value: 'true' },
        { key: 'WEBHOOK_RETRY_POLICY', value: '{"maxAttempts":5,"delayMs":2000}' },
      ],
    },
    {
      note: 'Hotfix config edit (accidentally copied dev JWT_SECRET & dropped STRIPE_API_KEY)',
      entries: [
        { key: 'PORT', value: '8080' },
        { key: 'DATABASE_URL', value: 'mongodb+srv://prod.cluster.internal/billing' },
        { key: 'JWT_SECRET', value: 'dev-shared-jwt-secret-991' },
        { key: 'ENABLE_INVOICE_PDF', value: 'false' },
        { key: 'WEBHOOK_RETRY_POLICY', value: '{"maxAttempts":5,"delayMs":2000}' },
      ],
    },
  ]);

  const notifyProject = await Project.create({
    ownerId: user._id,
    name: 'Notification Worker',
    slug: 'notification-worker',
    description: 'Transactional email and alert dispatch queue worker.',
    environments: ['development', 'staging', 'production'],
    schemaKeys: [
      { key: 'QUEUE_URL', type: 'url', required: true, isSecret: true, description: 'Redis queue URL' },
      { key: 'CONCURRENCY', type: 'number', required: true, isSecret: false, description: 'Parallel job workers' },
      { key: 'DRY_RUN', type: 'boolean', required: true, isSecret: false, description: 'Log emails instead of sending' },
    ],
  });

  await seedEnvironment(notifyProject._id, user._id, 'development', [
    {
      note: 'Initial setup',
      entries: [
        { key: 'QUEUE_URL', value: 'redis://127.0.0.1:6379/0' },
        { key: 'CONCURRENCY', value: '2' },
        { key: 'DRY_RUN', value: 'true' },
      ],
    },
  ]);

  await seedEnvironment(notifyProject._id, user._id, 'staging', [
    {
      note: 'Initial setup',
      entries: [
        { key: 'QUEUE_URL', value: 'redis://staging-cache.internal:6379/1' },
        { key: 'CONCURRENCY', value: '4' },
        { key: 'DRY_RUN', value: 'true' },
      ],
    },
  ]);

  await seedEnvironment(notifyProject._id, user._id, 'production', [
    {
      note: 'Initial setup',
      entries: [
        { key: 'QUEUE_URL', value: 'rediss://prod-cache.internal:6380/0' },
        { key: 'CONCURRENCY', value: '16' },
        { key: 'DRY_RUN', value: 'false' },
      ],
    },
  ]);
}
