import * as bcrypt from 'bcryptjs';
import { AppDataSource } from '../data-source';
import { User } from '../entities/User';

// Admin credentials come from the environment. Nothing is seeded (and an
// existing admin's password is never touched) unless ADMIN_PASSWORD is set,
// so a dev machine sharing the same database can't reset the prod password.
const ADMIN_EMAIL = (process.env.ADMIN_EMAIL || 'admin@gmail.com').trim().toLowerCase();
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD;

export async function seedAdminUser(): Promise<void> {
  if (!ADMIN_PASSWORD) {
    console.log('ADMIN_PASSWORD not set; skipping admin seeding.');
    return;
  }

  const userRepository = AppDataSource.getRepository(User);
  const existing = await userRepository.findOne({
    where: { email: ADMIN_EMAIL },
  });

  if (existing) {
    let changed = false;
    if (existing.role !== 'admin') {
      existing.role = 'admin';
      changed = true;
    }
    if (!existing.allowed) {
      existing.allowed = true;
      changed = true;
    }
    const passwordMatches = await existing.validatePassword(ADMIN_PASSWORD);
    if (!passwordMatches) {
      existing.password = await bcrypt.hash(ADMIN_PASSWORD, 10);
      changed = true;
    }
    if (changed) {
      await userRepository.save(existing);
      console.log('Admin user updated:', ADMIN_EMAIL);
    }
    return;
  }

  const admin = userRepository.create({
    email: ADMIN_EMAIL,
    password: ADMIN_PASSWORD,
    firstName: 'Admin',
    lastName: 'User',
    role: 'admin',
    allowed: true,
  });
  await userRepository.save(admin);
  console.log('Admin user created:', ADMIN_EMAIL);
}
