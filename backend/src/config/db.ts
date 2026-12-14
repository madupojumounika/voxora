import mongoose from 'mongoose';
import { env } from './env.js';

let connectPromise: Promise<void> | null = null;
let memoryServer: { stop: () => Promise<boolean> } | null = null;

export async function connectDB(forceInMemory = false): Promise<void> {
  if (mongoose.connection.readyState === 1) return;

  if (!connectPromise) {
    mongoose.set('strictQuery', true);
    connectPromise = (async () => {
      let uri = env.mongodbUri;

      // For public/company-handover demos or tests without local MongoDB running,
      // omit MONGODB_URI or set USE_IN_MEMORY_DB=true to launch an ephemeral MongoDB instance.
      if (forceInMemory || env.useInMemoryDb || !uri) {
        if (!memoryServer) {
          const { MongoMemoryServer } = await import('mongodb-memory-server');
          const mongod = await MongoMemoryServer.create();
          memoryServer = mongod;
          uri = mongod.getUri();
          console.log('Started ephemeral in-memory MongoDB.');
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

export async function disconnectDB(): Promise<void> {
  await mongoose.disconnect().catch(() => {});
  if (memoryServer) {
    await memoryServer.stop().catch(() => {});
    memoryServer = null;
  }
}
