import cookieParser from 'cookie-parser';
import cors from 'cors';
import express from 'express';
import helmet from 'helmet';
import morgan from 'morgan';
import { connectDB, getDbStatus } from './config/db.js';
import { env } from './config/env.js';
import { AppError, errorHandler } from './middleware/errorHandler.js';
import { activitiesRouter } from './routes/v1/activities.js';
import { adminRouter } from './routes/v1/admin.js';
import { adminCmsRouter } from './routes/v1/adminCms.js';
import { argumentsRouter } from './routes/v1/arguments.js';
import { authRouter } from './routes/v1/auth.js';
import { onboardingRouter } from './routes/v1/onboarding.js';
import { publicCmsRouter } from './routes/v1/publicCms.js';
import { safetyRouter } from './routes/v1/safety.js';
import { sessionsRouter } from './routes/v1/sessions.js';
import { teacherRouter } from './routes/v1/teacher.js';

export function createApp() {
  const app = express();

  const allowedOrigins = new Set([
    env.frontendOrigin,
    ...env.corsExtraOrigins,
    'http://localhost:3000',
    'http://127.0.0.1:3000',
    'http://localhost:3001',
  ]);

  app.use(helmet());
  app.use(
    cors({
      origin: (origin, callback) => {
        if (!origin || allowedOrigins.has(origin)) {
          callback(null, true);
        } else {
          callback(null, false);
        }
      },
      credentials: true,
    })
  );
  app.use(express.json({ limit: '2mb' }));
  app.use(cookieParser());
  app.use(morgan('tiny'));

  app.get('/', (_req, res) => {
    res.json({
      status: 'ok',
      service: 'k12-debate-studio-api',
      health: '/api/v1/health',
      frontend: env.frontendOrigin,
    });
  });

  app.get('/api/v1/health', async (_req, res) => {
    if (getDbStatus() !== 'connected') {
      await connectDB().catch(() => {});
    }
    res.json({
      status: 'ok',
      service: 'k12-debate-studio-api',
      milestone: 'MVP',
      db: getDbStatus(),
      timestamp: new Date().toISOString(),
    });
  });

  // Ensure MongoDB connection is active before hitting DB-backed routes
  app.use('/api/v1', async (_req, _res, next) => {
    try {
      await connectDB();
      next();
    } catch {
      next(
        new AppError(
          503,
          'SERVICE_UNAVAILABLE',
          'Database is unreachable. Start the MongoDB service or verify MONGODB_URI in backend/.env.',
          true
        )
      );
    }
  });

  app.use('/api/v1/public', publicCmsRouter);
  app.use('/api/v1/auth', authRouter);
  app.use('/api/v1/onboarding', onboardingRouter);
  app.use('/api/v1/activities', activitiesRouter);
  app.use('/api/v1/sessions', sessionsRouter);
  app.use('/api/v1/arguments', argumentsRouter);
  app.use('/api/v1', safetyRouter);
  app.use('/api/v1/teacher', teacherRouter);
  app.use('/api/v1/admin/cms', adminCmsRouter);
  app.use('/api/v1/admin', adminRouter);

  app.use(errorHandler);
  return app;
}
