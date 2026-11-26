import { Request, Response } from 'express';
import * as bcrypt from 'bcryptjs';
import { AppDataSource } from '../data-source';
import { EducationEntry, User, WorkExperience } from '../entities/User';
import { Resume } from '../entities/Resume';
import { ILike } from 'typeorm';
import { deleteResumeDocxFiles } from '../services/storage.service';

const normalizeEmail = (value: unknown): string =>
  typeof value === 'string' ? value.trim().toLowerCase() : '';

const normalizeDateString = (value: unknown): string | null => {
  if (!value || typeof value !== 'string') return null;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  return date.toISOString().split('T')[0];
};

const isPresentValue = (value: unknown): boolean =>
  typeof value === 'string' && value.trim().toLowerCase() === 'present';

const sanitizeWorkExperiences = (raw: unknown): WorkExperience[] => {
  if (!Array.isArray(raw)) return [];
  return raw
    .slice(0, 3)
    .map((item) => {
      const companyName = typeof item?.companyName === 'string' ? item.companyName.trim() : '';
      const workLocation = typeof item?.workLocation === 'string' ? item.workLocation.trim() : '';
      const workStartDate = normalizeDateString(item?.workStartDate);
      const currentlyWorking = Boolean(item?.currentlyWorking) || isPresentValue(item?.workEndDate);
      const workEndDate = currentlyWorking ? 'Present' : normalizeDateString(item?.workEndDate);
      if (!companyName || !workStartDate || !workEndDate) return null;
      if (workEndDate !== 'Present' && new Date(workStartDate) > new Date(workEndDate)) return null;
      return {
        companyName,
        workLocation: workLocation || undefined,
        workStartDate,
        workEndDate,
      } as WorkExperience;
    })
    .filter((experience): experience is WorkExperience => Boolean(experience));
};

const sanitizeEducationEntries = (raw: unknown): EducationEntry[] => {
  if (!Array.isArray(raw)) return [];
  return raw
    .slice(0, 3)
    .map((item) => {
      const institution = typeof item?.institution === 'string' ? item.institution.trim() : '';
      const educationStartDate = normalizeDateString(item?.educationStartDate);
      const currentlyEnrolled = Boolean(item?.currentlyEnrolled) || isPresentValue(item?.educationEndDate);
      const educationEndDate = currentlyEnrolled ? 'Present' : normalizeDateString(item?.educationEndDate);
      if (!institution || !educationStartDate || !educationEndDate) return null;
      if (educationEndDate !== 'Present' && new Date(educationStartDate) > new Date(educationEndDate)) return null;
      return { institution, educationStartDate, educationEndDate } as EducationEntry;
    })
    .filter((entry): entry is EducationEntry => Boolean(entry));
};

const sanitizeLanguages = (raw: unknown): string[] => {
  if (!Array.isArray(raw)) return [];
  return raw
    .slice(0, 10)
    .map((item) => (typeof item === 'string' ? item.trim() : ''))
    .filter((name) => name.length > 0);
};

const toAdminUserResponse = (user: User) => ({
  id: user.id,
  email: user.email,
  firstName: user.firstName,
  lastName: user.lastName,
  phone: user.phone,
  address: user.address,
  birthday: user.birthday,
  workExperiences: user.workExperiences,
  universityNames: user.universityNames,
  educationEntries: user.educationEntries,
  languages: user.languages,
  role: user.role,
  allowed: user.allowed,
  createdAt: user.createdAt,
  updatedAt: user.updatedAt,
});

export const listUsers = async (_req: Request, res: Response) => {
  try {
    const userRepository = AppDataSource.getRepository(User);
    const users = await userRepository.find({
      order: { createdAt: 'DESC' },
    });
    return res.json({ users: users.map(toAdminUserResponse) });
  } catch (error) {
    return res.status(500).json({ error: 'Failed to list users' });
  }
};

export const getUser = async (req: Request, res: Response) => {
  try {
    const userRepository = AppDataSource.getRepository(User);
    const user = await userRepository.findOneBy({ id: req.params.id });
    if (!user) return res.status(404).json({ error: 'User not found' });
    return res.json({ user: toAdminUserResponse(user) });
  } catch (error) {
    return res.status(500).json({ error: 'Failed to get user' });
  }
};

export const approveUser = async (req: Request, res: Response) => {
  try {
    const userRepository = AppDataSource.getRepository(User);
    const user = await userRepository.findOneBy({ id: req.params.id });
    if (!user) return res.status(404).json({ error: 'User not found' });

    user.allowed = true;
    await userRepository.save(user);
    return res.json({ message: 'User approved', user: toAdminUserResponse(user) });
  } catch (error) {
    return res.status(500).json({ error: 'Failed to approve user' });
  }
};

export const updateUser = async (req: Request, res: Response) => {
  try {
    const admin = req.user;
    const userRepository = AppDataSource.getRepository(User);
    const user = await userRepository.findOneBy({ id: req.params.id });
    if (!user) return res.status(404).json({ error: 'User not found' });

    const {
      email,
      password,
      firstName,
      lastName,
      phone,
      address,
      birthday,
      workExperiences,
      educationEntries,
      languages,
      role,
      allowed,
    } = req.body;

    if (email !== undefined) {
      const normalizedEmail = normalizeEmail(email);
      if (!normalizedEmail) {
        return res.status(400).json({ error: 'A valid email is required' });
      }
      const duplicate = await userRepository.findOne({
        where: { email: ILike(normalizedEmail) },
      });
      if (duplicate && duplicate.id !== user.id) {
        return res.status(400).json({ error: 'Email already registered' });
      }
      user.email = normalizedEmail;
    }

    if (firstName !== undefined) user.firstName = String(firstName).trim();
    if (lastName !== undefined) user.lastName = String(lastName).trim();
    if (phone !== undefined) user.phone = phone == null ? undefined : String(phone).trim();
    if (address !== undefined) user.address = address == null ? undefined : String(address).trim();
    if (birthday !== undefined) user.birthday = birthday ? new Date(birthday) : undefined;

    if (workExperiences !== undefined) {
      const parsed = sanitizeWorkExperiences(workExperiences);
      user.workExperiences = parsed.length ? parsed : undefined;
    }
    if (educationEntries !== undefined) {
      const parsed = sanitizeEducationEntries(educationEntries);
      user.educationEntries = parsed.length ? parsed : undefined;
      user.universityNames = undefined;
    }
    if (languages !== undefined) {
      const parsed = sanitizeLanguages(languages);
      user.languages = parsed.length ? parsed : undefined;
    }

    if (role !== undefined) {
      if (role !== 'user' && role !== 'admin') {
        return res.status(400).json({ error: 'Role must be user or admin' });
      }
      if (admin?.id === user.id && role !== 'admin') {
        return res.status(400).json({ error: 'Cannot remove your own admin role' });
      }
      user.role = role;
    }

    if (allowed !== undefined) {
      if (admin?.id === user.id && allowed === false) {
        return res.status(400).json({ error: 'Cannot disable your own account' });
      }
      user.allowed = Boolean(allowed);
    }

    if (password !== undefined && String(password).length > 0) {
      user.password = await bcrypt.hash(String(password), 10);
    }

    await userRepository.save(user);
    return res.json({ message: 'User updated', user: toAdminUserResponse(user) });
  } catch (error) {
    return res.status(500).json({ error: 'Failed to update user' });
  }
};

export const deleteUser = async (req: Request, res: Response) => {
  try {
    const admin = req.user;
    const userRepository = AppDataSource.getRepository(User);
    const resumeRepository = AppDataSource.getRepository(Resume);
    const user = await userRepository.findOneBy({ id: req.params.id });
    if (!user) return res.status(404).json({ error: 'User not found' });

    if (admin?.id === user.id) {
      return res.status(400).json({ error: 'Cannot delete your own account' });
    }

    const userResumes = await resumeRepository.find({
      where: { user: { id: user.id } },
      select: { id: true, docxFileName: true, descriptionFileName: true },
    });
    await resumeRepository
      .createQueryBuilder()
      .delete()
      .from(Resume)
      .where('"userId" = :userId', { userId: user.id })
      .execute();
    await userRepository.remove(user);
    await deleteResumeDocxFiles(userResumes);
    return res.json({ message: 'User deleted' });
  } catch (error) {
    return res.status(500).json({ error: 'Failed to delete user' });
  }
};

const toAdminResumeResponse = (resume: Resume) => ({
  id: resume.id,
  jobLink: resume.jobLink,
  jobDescription: resume.jobDescription,
  docxFileName: resume.docxFileName,
  descriptionFileName: resume.descriptionFileName,
  createdAt: resume.createdAt,
  userId: resume.user?.id,
  userEmail: resume.user?.email,
  userName: resume.user
    ? `${resume.user.firstName || ''} ${resume.user.lastName || ''}`.trim()
    : undefined,
});

export const listResumes = async (req: Request, res: Response) => {
  try {
    const page = Math.max(1, parseInt(String(req.query.page || '1'), 10) || 1);
    let limit = parseInt(String(req.query.limit || '25'), 10) || 25;
    limit = Math.min(Math.max(1, limit), 25);

    const userSearch = typeof req.query.user === 'string' ? req.query.user.trim() : '';
    const jobLinkSearch = typeof req.query.jobLink === 'string' ? req.query.jobLink.trim() : '';

    const resumeRepository = AppDataSource.getRepository(Resume);
    const qb = resumeRepository
      .createQueryBuilder('resume')
      .leftJoinAndSelect('resume.user', 'user')
      .orderBy('resume.createdAt', 'DESC')
      .skip((page - 1) * limit)
      .take(limit);

    if (jobLinkSearch) {
      qb.andWhere('resume.jobLink ILIKE :jobLink', { jobLink: `%${jobLinkSearch}%` });
    }

    if (userSearch) {
      qb.andWhere(
        `(user.email ILIKE :user
          OR user.firstName ILIKE :user
          OR user.lastName ILIKE :user
          OR CONCAT(user.firstName, ' ', user.lastName) ILIKE :user)`,
        { user: `%${userSearch}%` }
      );
    }

    const [resumes, total] = await qb.getManyAndCount();
    const totalPages = Math.max(1, Math.ceil(total / limit));

    return res.json({
      resumes: resumes.map(toAdminResumeResponse),
      pagination: {
        total,
        totalPages,
        currentPage: page,
        limit,
        hasNextPage: page < totalPages,
        hasPreviousPage: page > 1,
      },
    });
  } catch (error) {
    return res.status(500).json({ error: 'Failed to list resumes' });
  }
};

export const getResume = async (req: Request, res: Response) => {
  try {
    const resumeRepository = AppDataSource.getRepository(Resume);
    const resume = await resumeRepository.findOne({
      where: { id: req.params.id },
      relations: ['user'],
    });
    if (!resume) return res.status(404).json({ error: 'Resume not found' });
    return res.json({ resume: toAdminResumeResponse(resume) });
  } catch (error) {
    return res.status(500).json({ error: 'Failed to get resume' });
  }
};

export const updateResume = async (req: Request, res: Response) => {
  try {
    const resumeRepository = AppDataSource.getRepository(Resume);
    const userRepository = AppDataSource.getRepository(User);
    const resume = await resumeRepository.findOne({
      where: { id: req.params.id },
      relations: ['user'],
    });
    if (!resume) return res.status(404).json({ error: 'Resume not found' });

    const { jobLink, jobDescription, docxFileName, descriptionFileName, userId } = req.body;

    if (jobLink !== undefined) resume.jobLink = String(jobLink).trim();
    if (jobDescription !== undefined) resume.jobDescription = String(jobDescription);
    if (docxFileName !== undefined) resume.docxFileName = String(docxFileName).trim();
    if (descriptionFileName !== undefined) {
      resume.descriptionFileName = String(descriptionFileName).trim();
    }

    if (userId !== undefined) {
      const user = await userRepository.findOneBy({ id: String(userId) });
      if (!user) return res.status(400).json({ error: 'User not found for userId' });
      resume.user = user;
    }

    await resumeRepository.save(resume);
    const refreshed = await resumeRepository.findOne({
      where: { id: resume.id },
      relations: ['user'],
    });
    return res.json({
      message: 'Resume updated',
      resume: toAdminResumeResponse(refreshed!),
    });
  } catch (error) {
    return res.status(500).json({ error: 'Failed to update resume' });
  }
};

export const deleteResume = async (req: Request, res: Response) => {
  try {
    const resumeRepository = AppDataSource.getRepository(Resume);
    const resume = await resumeRepository.findOneBy({ id: req.params.id });
    if (!resume) return res.status(404).json({ error: 'Resume not found' });
    const { id, docxFileName, descriptionFileName } = resume;
    await resumeRepository.remove(resume);
    await deleteResumeDocxFiles([{ id, docxFileName, descriptionFileName }]);
    return res.json({ message: 'Resume deleted' });
  } catch (error) {
    return res.status(500).json({ error: 'Failed to delete resume' });
  }
};
