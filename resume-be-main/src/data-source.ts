import 'dotenv/config';
import { DataSource } from 'typeorm';
import { Resume } from './entities/Resume';
import { User } from './entities/User';

const databaseUrl = process.env.DATABASE_URL || '';
const needsSsl =
  process.env.NODE_ENV === 'production' ||
  /supabase\.com|amazonaws\.com|sslmode=require/i.test(databaseUrl);

export const AppDataSource = new DataSource({
  type: 'postgres',
  url: databaseUrl,
  // Auto-sync schema in dev only, unless DB_SYNCHRONIZE=true|false overrides it.
  synchronize: process.env.DB_SYNCHRONIZE
    ? process.env.DB_SYNCHRONIZE === 'true'
    : process.env.NODE_ENV !== 'production',
  logging: process.env.NODE_ENV === 'development',
  // Listed explicitly (not a folder glob) so Vercel's bundler includes them.
  entities: [User, Resume],
  migrations: [],
  subscribers: [],
  ssl: needsSsl ? { rejectUnauthorized: false } : false,
  // Each Vercel instance keeps its own small pool; the Supabase pooler does the real pooling.
  extra: { max: Number(process.env.DB_POOL_MAX) || (process.env.VERCEL ? 3 : 10) },
}); 