/**
 * One-off: regenerate a missing/stub resume DOCX via OpenAI (same path as getOrRebuildDocx)
 * and store it (Supabase Storage if configured, otherwise ./output).
 * Usage: npx ts-node scripts/regen-docx.ts <resumeId>
 */
import 'dotenv/config';
import { AppDataSource } from '../src/data-source';
import { Resume } from '../src/entities/Resume';
import { generateResumeWithOpenAI } from '../src/services/openai.service';
import { generateDocxBuffer } from '../src/services/docx.service';
import { saveResumeDocx } from '../src/services/storage.service';
import mammoth from 'mammoth';

async function main() {
  const resumeId = process.argv[2];
  if (!resumeId) {
    console.error('Usage: npx ts-node scripts/regen-docx.ts <resumeId>');
    process.exit(1);
  }

  await AppDataSource.initialize();
  const resume = await AppDataSource.getRepository(Resume).findOne({
    where: { id: resumeId },
    relations: ['user'],
  });
  if (!resume?.user) {
    throw new Error('Resume or user not found');
  }

  console.log(`Regenerating ${resume.docxFileName} for ${resume.user.email}...`);
  const resumeData = await generateResumeWithOpenAI(resume.jobDescription, resume.user);
  resumeData.name = `${resume.user.firstName} ${resume.user.lastName}`;
  resumeData.phone = `${resume.user.phone ?? ''}`;
  resumeData.email = `${resume.user.email}`;
  resumeData.address = resume.user.address;
  if (resume.user.languages?.length) resumeData.languages = resume.user.languages;

  const buffer = await generateDocxBuffer(resumeData);
  await saveResumeDocx(resume, buffer);
  console.log(`Stored ${resume.docxFileName} (${buffer.length} bytes)`);

  const text = (await mammoth.extractRawText({ buffer })).value;
  console.log('--- preview ---');
  console.log(text.slice(0, 900));
  console.log('---');
  console.log(
    'isStub=',
    text.includes('Professional resume regenerated from saved application data')
  );

  await AppDataSource.destroy();
}

main().catch(async (err) => {
  console.error(err);
  try {
    await AppDataSource.destroy();
  } catch {}
  process.exit(1);
});
