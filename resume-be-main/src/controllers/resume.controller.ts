import { Request, Response } from 'express';
import { randomUUID } from 'crypto';
import '../middleware/auth.middleware'; // augments Request with user
import { AppDataSource } from '../data-source';
import { Resume } from '../entities/Resume';
import { generateAnswerWithOpenAI, generateResumeWithOpenAI, generateResume1WithOpenAI } from '../services/openai.service';
import { generateDocxBuffer } from '../services/docx.service';
import { deleteResumeDocxFiles, loadResumeDocx, saveResumeDocx } from '../services/storage.service';
import { ILike } from 'typeorm';
import { User } from '../entities/User';
import { formatMonthYear } from '../utils/dateFormat';
import { educationHasCompleteDates, resolveEducationEntries } from '../utils/education';
import mammoth from 'mammoth';

function sanitizeDocName(name: string): string {
  return (name || 'Resume')
    .trim()
    .replace(/[<>:"/\\|?*\x00-\x1F]/g, '')
    .replace(/\s+/g, ' ')
    .trim() || 'Resume';
}

function isOpenAiQuotaError(err: any): boolean {
  const code = err?.code || err?.error?.code;
  const type = err?.type || err?.error?.type;
  const message = String(err?.message || err?.error?.message || '');
  return (
    code === 'insufficient_quota' ||
    code === 'credit_balance_exhausted' ||
    type === 'insufficient_quota' ||
    /credits? (are )?exhausted|insufficient_quota|billing/i.test(message)
  );
}

async function buildResumeData(jobDescription: string, user: User) {
  const resumeData = await generateResumeWithOpenAI(jobDescription, user);
  resumeData.name = `${user.firstName} ${user.lastName}`;
  resumeData.phone = `${user.phone ?? ''}`;
  resumeData.email = `${user.email}`;
  resumeData.address = user.address;

  if (user.languages?.length) {
    resumeData.languages = user.languages;
  }

  return resumeData;
}

async function buildResume1Data(jobDescription: string, user: User) {
  const resumeData = await generateResume1WithOpenAI(jobDescription, user);
  resumeData.name = `${user.firstName} ${user.lastName}`;
  resumeData.phone = `${user.phone ?? ''}`;
  resumeData.email = `${user.email}`;
  resumeData.address = user.address;

  if (user.languages?.length) {
    resumeData.languages = user.languages;
  }

  return resumeData;
}

function buildFallbackResumeData(jobDescription: string, user: User) {
  const normalizedExperiences = (Array.isArray(user.workExperiences) ? user.workExperiences : []).map((experience) => ({
    JobTitle: 'Professional Experience',
    Company: experience.companyName,
    Dates: `${experience.workStartDate} - ${experience.workEndDate}`,
    Responsibilities: [
      `Contributed to business-critical initiatives at ${experience.companyName}.`,
      ...(experience.workLocation ? [`Worked effectively with teams based in ${experience.workLocation}.`] : []),
      'Delivered results across cross-functional projects and operational priorities.'
    ],
    Location: experience.workLocation || ''
  }));

  const normalizedEducation = resolveEducationEntries(user).map((entry) => ({
    Degree: 'Degree Information',
    Institution: entry.institution,
    Location: '',
    GraduationDate: educationHasCompleteDates(entry)
      ? `${formatMonthYear(entry.educationStartDate)} – ${formatMonthYear(entry.educationEndDate)}`
      : '',
    RelevantCoursework: []
  }));

  const firstJobLine = jobDescription
    .split('\n')
    .map((line) => line.trim())
    .find((line) => line.length > 0);

  return {
    name: `${user.firstName} ${user.lastName}`.trim(),
    phone: `${user.phone ?? ''}`,
    email: `${user.email}`,
    address: user.address,
    summary: firstJobLine
      ? `Professional resume regenerated from saved application data for ${firstJobLine}.`
      : 'Professional resume regenerated from saved application data.',
    skills: ['Core Strengths: Communication, Collaboration, Problem Solving, Adaptability'],
    experience: normalizedExperiences,
    education: normalizedEducation,
    languages: user.languages ?? [],
    certifications: []
  };
}

async function isStubDocx(buffer: Buffer): Promise<boolean> {
  try {
    const result = await mammoth.extractRawText({ buffer });
    return result.value.includes('Professional resume regenerated from saved application data');
  } catch {
    return false;
  }
}

/** Returns the stored DOCX, rebuilding (and storing) it if it is missing or a stub. */
async function getOrRebuildDocx(resume: Resume): Promise<Buffer> {
  const stored = await loadResumeDocx(resume);
  if (stored && !(await isStubDocx(stored))) {
    return stored;
  }

  const user = resume.user;
  if (!user) {
    throw new Error('User is required to rebuild missing resume file');
  }

  let buffer: Buffer;
  try {
    // Regenerate from stored job description + user profile via OpenAI.
    const resumeData = await buildResumeData(resume.jobDescription, user);
    buffer = await generateDocxBuffer(resumeData);
  } catch (error) {
    console.error('Failed to regenerate missing/stub docx with OpenAI', error);

    // Last resort: profile-only stub so download does not hard-fail.
    try {
      const fallbackResumeData = buildFallbackResumeData(resume.jobDescription, user);
      buffer = await generateDocxBuffer(fallbackResumeData);
    } catch (fallbackError) {
      console.error('Failed to rebuild missing docx from fallback data', fallbackError);
      throw new Error('Resume file is missing and could not be regenerated');
    }
  }

  await saveResumeDocx(resume, buffer);
  return buffer;
}

/** Saves a new resume row and its DOCX; removes the row again if the file can't be stored. */
async function createResumeWithDocx(fields: { jobLink: string; jobDescription: string; user: User }, buffer: Buffer): Promise<Resume> {
  const fileUuid = randomUUID();
  const safeBaseName = sanitizeDocName(`${fields.user.firstName} ${fields.user.lastName}`);

  const repo = AppDataSource.getRepository(Resume);
  const resume = repo.create({
    ...fields,
    docxFileName: `${safeBaseName}_${fileUuid}.docx`,
    descriptionFileName: `${safeBaseName}_${fileUuid}_job-description.txt`
  });
  await repo.save(resume);

  try {
    await saveResumeDocx(resume, buffer);
  } catch (err) {
    await repo.remove(resume);
    throw err;
  }
  return resume;
}

export const generateResume = async (req: Request, res: Response) => {

  try {
    const { jobLink, jobDescription } = req.body;
    if (!jobLink || !jobDescription) {
      return res.status(400).json({ error: 'Missing required fields' });
    }

    const resumeRepo = AppDataSource.getRepository(Resume);
    const existJob = await resumeRepo.findOne({
      where: { jobLink, user: { id: req.user?.id } },
    });
    if (existJob) {
      return res.status(400).json({ error: 'You already applied this job' });
    }

    const userRepo = AppDataSource.getRepository(User);

    const user = await userRepo.findOne({ where: { id: req.user?.id } });
    if (!user) {
      return res.status(400).json({ error: 'User is not exsit' });
    }

    const resumeData = await buildResumeData(jobDescription, user);
    console.log(resumeData);

    const buffer = await generateDocxBuffer(resumeData);
    const resume = await createResumeWithDocx({ jobLink, jobDescription, user }, buffer);

    res.json({
      id: resume.id,
      jobLink: resume.jobLink,
      docxPath: resume.docxFileName,
      descriptionPath: resume.descriptionFileName
    });
  } catch (err: any) {
    const message = isOpenAiQuotaError(err)
      ? 'OpenAI API credits are exhausted. Update OPENAI_API_KEY or add billing credits.'
      : 'Failed to generate resume';
    console.error('generateResume failed:', err?.message || err);
    res.status(500).json({ error: message, details: err instanceof Error ? err.message : err });
  }
};

export const generateResume1 = async (req: Request, res: Response) => {
  try {
    const { jobLink, jobDescription } = req.body;
    if (!jobLink || !jobDescription) {
      return res.status(400).json({ error: 'Missing required fields' });
    }

    const resumeRepo = AppDataSource.getRepository(Resume);
    const existJob = await resumeRepo.findOne({
      where: { jobLink, user: { id: req.user?.id } },
    });
    if (existJob) {
      return res.status(400).json({ error: 'You already applied this job' });
    }

    const userRepo = AppDataSource.getRepository(User);

    const user = await userRepo.findOne({ where: { id: req.user?.id } });
    if (!user) {
      return res.status(400).json({ error: 'User is not exsit' });
    }

    const resumeData = await buildResume1Data(jobDescription, user);

    const buffer = await generateDocxBuffer(resumeData);
    const resume = await createResumeWithDocx({ jobLink, jobDescription, user }, buffer);

    res.json({
      id: resume.id,
      jobLink: resume.jobLink,
      docxPath: resume.docxFileName,
      descriptionPath: resume.descriptionFileName
    });
  } catch (err: any) {
    const message = isOpenAiQuotaError(err)
      ? 'OpenAI API credits are exhausted. Update OPENAI_API_KEY or add billing credits.'
      : 'Failed to generate resume';
    console.error('generateResume1 failed:', err?.message || err);
    res.status(500).json({ error: message, details: err instanceof Error ? err.message : err });
  }
};

export const getResumeDocx = async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const repo = AppDataSource.getRepository(Resume);
    const resume = await repo.findOne({ where: { id, user: { id: req.user?.id } } });
    if (!resume) return res.status(404).json({ error: 'Resume not found' });

    // const filePath = await saveDocxFile(resume);
    res.json({
      message: 'Resume generated successfully',
      filePath: resume.docxFileName
    });
  } catch (err) {
    res.status(500).json({ error: 'Failed to generate docx', details: err });
  }
};

export const getResumes = async (req: Request, res: Response) => {
  try {
    const {
      page = 1,
      limit = 10,
      search = '',
      sortBy = 'createdAt',
      sortOrder = 'DESC'
    } = req.query;

    const pageNumber = parseInt(page as string);
    const limitNumber = parseInt(limit as string);
    const skip = (pageNumber - 1) * limitNumber;

    const repo = AppDataSource.getRepository(Resume);

    // Build search conditions
    const searchConditions = search ? [
      { jobLink: ILike(`%${search}%`), user: { id: req.user?.id } },
      { jobDescription: ILike(`%${search}%`), user: { id: req.user?.id } }
    ] : [{ user: { id: req.user?.id } }];

    // Get total count for pagination
    const [resumes, total] = await repo.findAndCount({
      where: searchConditions,
      relations: ['user'],
      order: {
        [sortBy as string]: sortOrder
      },
      skip,
      take: limitNumber
    });

    // Calculate pagination metadata
    const totalPages = Math.ceil(total / limitNumber);
    const hasNextPage = pageNumber < totalPages;
    const hasPreviousPage = pageNumber > 1;

    res.json({
      data: resumes,
      pagination: {
        total,
        totalPages,
        currentPage: pageNumber,
        limit: limitNumber,
        hasNextPage,
        hasPreviousPage
      }
    });
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch resumes', details: err });
  }
};

export const downloadFile = async (req: Request, res: Response) => {
  try {
    const { id, type } = req.params;
    const repo = AppDataSource.getRepository(Resume);
    const resume = await repo.findOne({
      where: { id, user: { id: req.user?.id } },
      relations: ['user']
    });

    if (!resume) {
      return res.status(404).json({ error: 'Resume not found' });
    }

    if (type === 'docx') {
      const buffer = await getOrRebuildDocx(resume);
      res.attachment(resume.docxFileName);
      return res.send(buffer);
    }
    if (type === 'description') {
      res.attachment(resume.descriptionFileName);
      res.type('text/plain; charset=utf-8');
      return res.send(resume.jobDescription ?? '');
    }
    return res.status(400).json({ error: 'Invalid file type. Must be either "docx" or "description"' });
  } catch (err) {
    res.status(500).json({ error: 'Failed to download file', details: err instanceof Error ? err.message : err });
  }
};

export const deleteResume = async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const repo = AppDataSource.getRepository(Resume);

    // Find the resume and verify ownership
    const resume = await repo.findOne({
      where: { id, user: { id: req.user?.id } },
      relations: ['user']
    });

    if (!resume) {
      return res.status(404).json({ error: 'Resume not found' });
    }

    // Check if user is allowed
    if (!resume.user.allowed) {
      return res.status(403).json({ error: 'User is not allowed to perform this action' });
    }

    // Delete from database, then the stored file
    await repo.remove(resume);
    await deleteResumeDocxFiles([{ ...resume, id }]);

    res.json({ message: 'Resume deleted successfully' });
  } catch (err) {
    res.status(500).json({ error: 'Failed to delete resume', details: err });
  }
};

export const askQuestion = async (req: Request, res: Response) => {
  try {
    let { question, resumeId } = req.body;
    if (!question) {
      return res.status(400).json({ error: 'Question is required' });
    }

    const repo = AppDataSource.getRepository(Resume);
    const resume = await repo.findOne({ where: { id: resumeId, user: { id: req.user?.id } } });

    if (!resume) {
      return res.status(404).json({ error: "Resume not found" });
    }

    let context = "";

    if (resume.jobDescription) {
      context += `\n\nJob Description:\n${resume.jobDescription}`;
    }

    const docx = await loadResumeDocx(resume);
    if (docx) {
      const result = await mammoth.extractRawText({ buffer: docx });
      context += `\n\nResume Content:\n${result.value}`;
    }

    const answer = await generateAnswerWithOpenAI(question, context);
    res.json({ answer });
  } catch (err) {
    res.status(500).json({ error: 'Failed to ask question', details: err });
  }
}