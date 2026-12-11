import { MongoMemoryServer } from 'mongodb-memory-server';
import { createApp } from './app.js';
import { connectDB, disconnectDB } from './config/db.js';
import { env } from './config/env.js';
import { seedDemoData } from './seedData.js';

async function startWithMemoryMongo() {
  const mongod = await MongoMemoryServer.create();
  const uri = mongod.getUri();
  await connectDB(uri);
  await seedDemoData();

  const app = createApp();
  const server = app.listen(env.port, () => {
    console.log(`DriftGuard API (embedded MongoDB) listening on http://localhost:${env.port}`);
    console.log('Demo login: demo@driftguard.dev / DemoPass123!');
  });

  const shutdown = async () => {
    server.close();
    await disconnectDB();
    await mongod.stop();
    process.exit(0);
  };

  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}

startWithMemoryMongo().catch((err) => {
  console.error('Failed to start DriftGuard with embedded MongoDB:', err.message);
  process.exit(1);
});
