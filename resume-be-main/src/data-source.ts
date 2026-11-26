import 'dotenv/config';
import { DataSource } from 'typeorm';
import * as path from 'path';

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
  entities: [path.join(__dirname, 'entities', '*.{ts,js}')],
  migrations: [],
  subscribers: [],
  ssl: needsSsl ? { rejectUnauthorized: false } : false,
}); 