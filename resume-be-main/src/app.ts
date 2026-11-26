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

if (isProduction && (process.env.JWT_SECRET || '').length < 32) {
  console.error('JWT_SECRET must be at least 32 characters in production.');
  process.exit(1);
}

// Hosts like Render wipe the local disk on every restart, so production keeps files in the database.
if (isProduction && getStorageDriver() === 'local') {
  console.error('STORAGE_DRIVER=local is not allowed in production (the disk is not persistent).');
  process.exit(1);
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

// Public routes
app.use('/api/auth', authRoutes);

// Protected routes
app.use('/api/resumes', authMiddleware, resumeRoutes);
app.use('/api/analytics', analyticsRoutes);
app.use('/api/admin', adminRoutes);

AppDataSource.initialize()
  .then(async () => {
    await seedAdminUser();
    await ensureStorageReady();
    // HOST=127.0.0.1 in production so only the local reverse proxy can reach the API.
    const host = process.env.HOST || '0.0.0.0';
    app.listen(Number(PORT), host, () => {
      console.log(`Server running on ${host}:${PORT}`);
    });
  })
  .catch((err) => {
    console.error('Database connection error:', err);
    // Exit so the process supervisor restarts us instead of idling without a listener.
    process.exit(1);
  });

export default app; 