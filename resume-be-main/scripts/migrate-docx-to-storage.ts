/**
 * One-off: copy the existing local DOCX files (./output) into the database (resume_file table).
 * Usage: npx ts-node scripts/migrate-docx-to-storage.ts [--dry-run]
 *
 * Safe to re-run: resumes that already have a stored file are skipped.
 * Local files are never modified or deleted.
 */
import 'dotenv/config';
import * as fs from 'fs';
import * as path from 'path';
import { AppDataSource } from '../src/data-source';
import { Resume } from '../src/entities/Resume';
import {
  ensureStorageReady,
  getStorageDriver,
  listStoredDocxIds,
  saveResumeDocx,
} from '../src/services/storage.service';

const CONCURRENCY = 4;

async function main() {
  const dryRun = process.argv.includes('--dry-run');
  if (getStorageDriver() !== 'database') {
    throw new Error('STORAGE_DRIVER is "local"; unset it to migrate into the database.');
  }

  AppDataSource.setOptions({ synchronize: false, logging: false }); // never alter existing tables here
  await AppDataSource.initialize();
  if (!dryRun) await ensureStorageReady(); // creates the resume_file table if missing

  const resumes = await AppDataSource.getRepository(Resume).find({
    select: { id: true, docxFileName: true },
  });
  const [{ t: table }] = await AppDataSource.query("SELECT to_regclass('public.resume_file') AS t");
  const stored = table ? await listStoredDocxIds() : new Set<string>();
  const outputDir = path.join(process.cwd(), 'output');

  const todo: Array<{ resume: Resume; filePath: string }> = [];
  let alreadyStored = 0;
  let noLocalFile = 0;
  for (const resume of resumes) {
    if (stored.has(resume.id)) {
      alreadyStored++;
      continue;
    }
    const filePath = path.join(outputDir, resume.docxFileName || '');
    if (resume.docxFileName && fs.existsSync(filePath)) {
      todo.push({ resume, filePath });
    } else {
      noLocalFile++;
    }
  }

  console.log(`Resumes in database:        ${resumes.length}`);
  console.log(`Already in database:         ${alreadyStored}`);
  console.log(`No local file (skipped):     ${noLocalFile}`);
  console.log(`To upload:                   ${todo.length}${dryRun ? ' (dry run, nothing uploaded)' : ''}`);

  let uploaded = 0;
  const failures: string[] = [];
  if (!dryRun) {
    let next = 0;
    const worker = async () => {
      while (next < todo.length) {
        const { resume, filePath } = todo[next++];
        try {
          await saveResumeDocx(resume, fs.readFileSync(filePath));
          uploaded++;
          if (uploaded % 250 === 0) console.log(`  uploaded ${uploaded}/${todo.length}`);
        } catch (err) {
          failures.push(`${resume.id}: ${err instanceof Error ? err.message : err}`);
        }
      }
    };
    await Promise.all(Array.from({ length: CONCURRENCY }, worker));
    console.log(`Uploaded: ${uploaded}, failed: ${failures.length}`);
    failures.slice(0, 20).forEach((line) => console.log('  ' + line));
  }

  await AppDataSource.destroy();
  if (failures.length) process.exit(1);
}

main().catch(async (err) => {
  console.error(err);
  try {
    await AppDataSource.destroy();
  } catch {}
  process.exit(1);
});
