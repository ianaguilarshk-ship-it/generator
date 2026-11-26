import { Request, Response } from 'express';
import * as jwt from 'jsonwebtoken';
import { AppDataSource } from '../data-source';
import { EducationEntry, User, WorkExperience } from '../entities/User';
import { ILike } from 'typeorm';

const normalizeDateString = (value: unknown): string | null => {
  if (!value || typeof value !== 'string') return null;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  return date.toISOString().split('T')[0];
};

const isPresentValue = (value: unknown): boolean =>
  typeof value === 'string' && value.trim().toLowerCase() === 'present';

const sanitizeUniversityNames = (raw: unknown): string[] => {
  if (!Array.isArray(raw)) return [];
  return raw
    .slice(0, 5)
    .map((item) => (typeof item === 'string' ? item.trim() : ''))
    .filter((name) => name.length > 0);
};

const sanitizeLanguages = (raw: unknown): string[] => {
  if (!Array.isArray(raw)) return [];
  return raw
    .slice(0, 10)
    .map((item) => (typeof item === 'string' ? item.trim() : ''))
    .filter((name) => name.length > 0);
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

const normalizeEmail = (value: unknown): string =>
  typeof value === 'string' ? value.trim().toLowerCase() : '';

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
        workEndDate
      } as WorkExperience;
    })
    .filter((experience): experience is WorkExperience => Boolean(experience));
};

export const register = async (req: Request, res: Response) => {
  try {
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
      universityNames,
      languages
    } = req.body;

    // Validate input
    if (!email || !password || !firstName || !lastName) {
      return res.status(400).json({ error: 'All fields are required' });
    }

    const normalizedEmail = normalizeEmail(email);
    if (!normalizedEmail) {
      return res.status(400).json({ error: 'A valid email is required' });
    }

    const userRepository = AppDataSource.getRepository(User);

    // Check if user already exists
    const existingUser = await userRepository.findOne({
      where: { email: ILike(normalizedEmail) }
    });
    if (existingUser) {
      return res.status(400).json({ error: 'Email already registered' });
    }

    const parsedWorkExperiences = sanitizeWorkExperiences(workExperiences);
    const parsedEducationEntries = sanitizeEducationEntries(educationEntries);
    const parsedUniversityNames = sanitizeUniversityNames(universityNames);
    const parsedLanguages = sanitizeLanguages(languages);

    const storedEducation = parsedEducationEntries.length ? parsedEducationEntries : undefined;
    const storedLegacyUniversities =
      !storedEducation && parsedUniversityNames.length ? parsedUniversityNames : undefined;

    // Create new user — must wait for admin approval before login
    const user = userRepository.create({
      email: normalizedEmail,
      password,
      firstName,
      lastName,
      phone,
      address,
      birthday: birthday ? new Date(birthday) : undefined,
      workExperiences: parsedWorkExperiences.length ? parsedWorkExperiences : undefined,
      educationEntries: storedEducation,
      universityNames: storedLegacyUniversities,
      languages: parsedLanguages.length ? parsedLanguages : undefined,
      allowed: false,
      role: 'user',
    });

    await userRepository.save(user);

    res.status(201).json({
      message: 'Registration submitted. Please wait for admin approval before signing in.',
      pendingApproval: true,
      user: {
        id: user.id,
        email: user.email,
        firstName: user.firstName,
        lastName: user.lastName,
        phone: user.phone,
        address: user.address,
        role: user.role,
        allowed: user.allowed,
        birthday: user.birthday,
        workExperiences: user.workExperiences,
        universityNames: user.universityNames,
        educationEntries: user.educationEntries,
        languages: user.languages
      }
    });
  } catch (error) {
    res.status(500).json({ error: 'Failed to register user' });
  }
};

export const login = async (req: Request, res: Response) => {
  try {
    const { email, password } = req.body;

    // Validate input
    if (!email || !password) {
      return res.status(400).json({ error: 'Email and password are required' });
    }

    const normalizedEmail = normalizeEmail(email);
    if (!normalizedEmail) {
      return res.status(400).json({ error: 'Email and password are required' });
    }

    const userRepository = AppDataSource.getRepository(User);
    const user = await userRepository.findOne({
      where: { email: ILike(normalizedEmail) }
    });

    if (!user) {
      return res.status(401).json({ error: 'Invalid credentials' });
    }

    // Validate password
    const isValidPassword = await user.validatePassword(password);
    if (!isValidPassword) {
      return res.status(401).json({ error: 'Invalid credentials' });
    }

    if (!user.allowed) {
      return res.status(403).json({
        error: 'Your account is pending admin approval. Please wait until an admin accepts your registration.',
        pendingApproval: true,
      });
    }

    if (user.email !== normalizedEmail) {
      user.email = normalizedEmail;
      await userRepository.save(user);
    }

    // Generate JWT token
    const token = jwt.sign(
      { userId: user.id },
      process.env.JWT_SECRET!,
      { expiresIn: '24h' }
    );

    res.json({
      message: 'Login successful',
      token,
      user: {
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
      }
    });
  } catch (error) {
    res.status(500).json({ error: 'Failed to login' });
  }
};

const toUserResponse = (user: User) => ({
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
});

export const getProfile = async (req: Request, res: Response) => {
  try {
    const user = req.user;
    if (!user) return res.status(401).json({ error: 'Not authenticated' });
    return res.json({ user: toUserResponse(user) });
  } catch (error) {
    res.status(500).json({ error: 'Failed to get profile' });
  }
};

export const updateProfile = async (req: Request, res: Response) => {
  try {
    const user = req.user;
    if (!user) return res.status(401).json({ error: 'Not authenticated' });

    const {
      firstName,
      lastName,
      phone,
      address,
      birthday,
      workExperiences,
      educationEntries,
      universityNames,
      languages
    } = req.body;

    const userRepository = AppDataSource.getRepository(User);
    const existing = await userRepository.findOneBy({ id: user.id });
    if (!existing) return res.status(404).json({ error: 'User not found' });

    if (firstName !== undefined) existing.firstName = String(firstName).trim();
    if (lastName !== undefined) existing.lastName = String(lastName).trim();
    if (phone !== undefined) existing.phone = phone == null ? undefined : String(phone).trim();
    if (address !== undefined) existing.address = address == null ? undefined : String(address).trim();
    if (birthday !== undefined) existing.birthday = birthday ? new Date(birthday) : undefined;

    const parsedWork = sanitizeWorkExperiences(workExperiences);
    if (workExperiences !== undefined) existing.workExperiences = parsedWork.length ? parsedWork : undefined;

    if (educationEntries !== undefined) {
      const parsedEd = sanitizeEducationEntries(educationEntries);
      existing.educationEntries = parsedEd.length ? parsedEd : undefined;
      existing.universityNames = undefined;
    } else if (universityNames !== undefined) {
      const parsedUni = sanitizeUniversityNames(universityNames);
      existing.universityNames = parsedUni.length ? parsedUni : undefined;
      existing.educationEntries = undefined;
    }

    const parsedLang = sanitizeLanguages(languages);
    if (languages !== undefined) existing.languages = parsedLang.length ? parsedLang : undefined;

    await userRepository.save(existing);
    return res.json({ message: 'Profile updated', user: toUserResponse(existing) });
  } catch (error) {
    res.status(500).json({ error: 'Failed to update profile' });
  }
}; 