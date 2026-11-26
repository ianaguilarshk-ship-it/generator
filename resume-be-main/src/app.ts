import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import { AppDataSource } from './data-source';
import resumeRoutes from './routes/resume.routes';
import authRoutes from './routes/auth.routes';
import analyticsRoutes from './routes/analytics.routes';
import adminRoutes from './routes/admin.routes';
import { authMiddleware } from './middleware/auth.middleware';
import { seedAdminUser } from './utils/seedAdmin';
import { ensureStorageReady, getStorageDriver } from './services/storage.service';

const app = express();
const PORT = process.env.PORT || 3001;
const isProduction = process.env.NODE_ENV === 'production';
// Vercel sets VERCEL=1: it runs the exported app as a function, so we must not listen on a port.
const isVercel = Boolean(process.env.VERCEL);

if (isProduction && (process.env.JWT_SECRET || '').length < 32) {
  throw new Error('JWT_SECRET must be at least 32 characters in production.');
}

// Hosts like Vercel have no persistent disk, so production keeps files in the database.
if (isProduction && getStorageDriver() === 'local') {
  throw new Error('STORAGE_DRIVER=local is not allowed in production (the disk is not persistent).');
}

// Connects to the database once per process (or Vercel instance); retried on the next request if it fails.
let ready: Promise<void> | null = null;
function initialize(): Promise<void> {
  if (!ready) {
    ready = (async () => {
      if (!AppDataSource.isInitialized) await AppDataSource.initialize();
      await seedAdminUser();
      await ensureStorageReady();
    })().catch((err) => {
      ready = null;
      throw err;
    });
  }
  return ready;
}

// CORS_ORIGINS: comma-separated list of allowed browser origins. Unset = allow all (dev).
const corsOrigins = (process.env.CORS_ORIGINS || '')
  .split(',')
  .map((origin) => origin.trim())
  .filter(Boolean);

app.disable('x-powered-by');
app.use(cors(corsOrigins.length ? { origin: corsOrigins } : undefined));
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Every API request waits for the database connection (instant after the first one).
app.use((_req, res, next) => {
  initialize().then(
    () => next(),
    (err) => {
      console.error('Database connection error:', err);
      res.status(503).json({ message: 'Service temporarily unavailable. Please try again.' });
    }
  );
});

// Public routes
app.use('/api/auth', authRoutes);

// Protected routes
app.use('/api/resumes', authMiddleware, resumeRoutes);
app.use('/api/analytics', analyticsRoutes);
app.use('/api/admin', adminRoutes);

if (!isVercel) {
  initialize()
    .then(() => {
      const host = process.env.HOST || '0.0.0.0';
      app.listen(Number(PORT), host, () => {
        console.log(`Server running on ${host}:${PORT}`);
      });
    })
    .catch((err) => {
      console.error('Database connection error:', err);
      process.exit(1);
    });
}

export default app;
