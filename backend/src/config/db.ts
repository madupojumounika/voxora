import mongoose from 'mongoose';
import { env } from './env.js';

let connectPromise: Promise<void> | null = null;
let memoryServer: { stop: () => Promise<boolean> } | null = null;

export async function connectDB(): Promise<void> {
  if (mongoose.connection.readyState === 1) return;

  if (!connectPromise) {
    mongoose.set('strictQuery', true);
    connectPromise = (async () => {
      let uri = env.mongodbUri;

      // For public/company-handover demos without a personal MongoDB Atlas account,
      // omit MONGODB_URI or set USE_IN_MEMORY_DB=true to launch an ephemeral MongoDB instance.
      if (env.useInMemoryDb || !uri) {
        if (!memoryServer) {
          const { MongoMemoryServer } = await import('mongodb-memory-server');
          const mongod = await MongoMemoryServer.create();
          memoryServer = mongod;
          uri = mongod.getUri();
          console.log('Started ephemeral in-memory MongoDB for demo deployment.');
        }
      }

      await mongoose.connect(uri, {
        serverSelectionTimeoutMS: 5000,
      });
    })()
      .then(() => {
        connectPromise = null;
      })
      .catch((err) => {
        connectPromise = null;
        throw err;
      });
  }

  await connectPromise;
}

export function getDbStatus(): 'connected' | 'disconnected' {
  return mongoose.connection.readyState === 1 ? 'connected' : 'disconnected';
}
