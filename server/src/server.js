import { createApp } from './app.js';
import { connectDB } from './config/db.js';
import { env } from './config/env.js';

async function startServer() {
  try {
    await connectDB(env.mongoUri);
    const app = createApp();

    app.listen(env.port, () => {
      console.log(`DriftGuard API listening on http://localhost:${env.port}`);
    });
  } catch (err) {
    console.error('Failed to start DriftGuard API:', err.message);
    process.exit(1);
  }
}

startServer();
