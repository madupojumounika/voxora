import { createApp } from './app.js';
import { connectDB } from './config/db.js';
import { env } from './config/env.js';
import { ensureSeedIfEmpty } from './seed/seedData.js';
import { startRetentionScheduler } from './services/retentionService.js';

async function start() {
  try {
    await connectDB();
    console.log(`MongoDB connected: ${env.mongodbUri}`);
    await ensureSeedIfEmpty();
    startRetentionScheduler();
  } catch (err) {
    console.error('MongoDB connection warning:', err instanceof Error ? err.message : 'unknown');
    console.error('Ensure MongoDB is running locally or update MONGODB_URI in backend/.env');
  }

  const app = createApp();
  app.listen(env.port, () => {
    console.log(`K-12 Studio API listening on http://localhost:${env.port}`);
  });
}

start();
