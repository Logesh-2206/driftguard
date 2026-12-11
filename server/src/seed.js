import { connectDB, disconnectDB } from './config/db.js';
import { env } from './config/env.js';
import { seedDemoData } from './seedData.js';

async function run() {
  await connectDB(env.mongoUri);
  await seedDemoData();
  console.log('Seeded DriftGuard demo data successfully.');
  console.log('Demo login: demo@driftguard.dev / DemoPass123!');
  await disconnectDB();
}

run().catch(async (err) => {
  console.error('Seed failed:', err.message);
  await disconnectDB();
  process.exit(1);
});
