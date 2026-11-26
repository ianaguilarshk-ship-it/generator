import * as fs from 'fs';
import * as path from 'path';
import { AppDataSource } from '../data-source';
import { Resume } from '../entities/Resume';

/**
 * Where generated resume DOCX files live.
 *
 * - "database" (default): table resume_file in the app's Postgres database, one row per resume,
 *   deleted automatically with its resume (ON DELETE CASCADE). resume.docxFileName is only the
 *   download name. Works on hosts whose disk is wiped on restart (Render, Vercel).
 * - "local" (STORAGE_DRIVER=local, dev only): files in ./output named resume.docxFileName.
 *
 * Job descriptions are not stored as files: the text is in the resume row.
 * The table is managed with plain SQL (not a TypeORM entity) so schema sync never touches it.
 */
type Driver = 'database' | 'local';

export function getStorageDriver(): Driver {
  return process.env.STORAGE_DRIVER === 'local' ? 'local' : 'database';
}

type ResumeRef = Pick<Resume, 'id' | 'docxFileName'>;

function localDocxPath(resume: Pick<Resume, 'docxFileName'>): string {
  return path.join(process.cwd(), 'output', resume.docxFileName || '');
}

/** Creates the resume_file table if it doesn't exist yet. Call after the DB is connected. */
export async function ensureStorageReady(): Promise<void> {
  if (getStorageDriver() === 'local') {
    fs.mkdirSync(path.join(process.cwd(), 'output'), { recursive: true });
    return;
  }
  await AppDataSource.query(`
    CREATE TABLE IF NOT EXISTS resume_file (
      "resumeId" uuid PRIMARY KEY REFERENCES resume(id) ON DELETE CASCADE,
      data bytea NOT NULL,
      "updatedAt" timestamptz NOT NULL DEFAULT now()
    )`);
}

export async function saveResumeDocx(resume: ResumeRef, buffer: Buffer): Promise<void> {
  if (getStorageDriver() === 'local') {
    fs.mkdirSync(path.dirname(localDocxPath(resume)), { recursive: true });
    fs.writeFileSync(localDocxPath(resume), buffer);
    return;
  }
  await AppDataSource.query(
    `INSERT INTO resume_file ("resumeId", data) VALUES ($1, $2)
     ON CONFLICT ("resumeId") DO UPDATE SET data = EXCLUDED.data, "updatedAt" = now()`,
    [resume.id, buffer]
  );
}

/** Returns the DOCX bytes, or null if no file is stored for this resume. */
export async function loadResumeDocx(resume: ResumeRef): Promise<Buffer | null> {
  const localPath = localDocxPath(resume);
  const localFile = resume.docxFileName && fs.existsSync(localPath) ? localPath : null;

  if (getStorageDriver() === 'local') {
    return localFile ? fs.readFileSync(localFile) : null;
  }

  const rows: Array<{ data: Buffer }> = await AppDataSource.query(
    'SELECT data FROM resume_file WHERE "resumeId" = $1',
    [resume.id]
  );
  if (rows.length) return rows[0].data;

  // Not in the database yet but still in a local ./output folder (dev machine): move it in.
  if (localFile) {
    const buffer = fs.readFileSync(localFile);
    await saveResumeDocx(resume, buffer);
    return buffer;
  }
  return null;
}

/** Best effort: removes stored files; never throws. (Database rows also cascade with the resume.) */
export async function deleteResumeDocxFiles(resumes: Array<Pick<Resume, 'id' | 'docxFileName' | 'descriptionFileName'>>): Promise<void> {
  if (!resumes.length) return;
  if (getStorageDriver() === 'database') {
    try {
      await AppDataSource.query('DELETE FROM resume_file WHERE "resumeId" = ANY($1::uuid[])', [resumes.map((r) => r.id)]);
    } catch (err) {
      console.error('Failed to delete stored resume files', err);
    }
  }
  // Also drop any local copies so a dev machine can't re-import a deleted resume's file.
  const outputDir = path.join(process.cwd(), 'output');
  for (const resume of resumes) {
    for (const name of [resume.docxFileName, resume.descriptionFileName]) {
      const filePath = path.join(outputDir, name || '');
      try {
        if (name && fs.existsSync(filePath)) fs.unlinkSync(filePath);
      } catch (err) {
        console.error('Failed to delete local file', filePath, err);
      }
    }
  }
}

/** Ids of all resumes that already have a DOCX in the database (used by the migration script). */
export async function listStoredDocxIds(): Promise<Set<string>> {
  const rows: Array<{ resumeId: string }> = await AppDataSource.query('SELECT "resumeId" FROM resume_file');
  return new Set(rows.map((row) => row.resumeId));
}
