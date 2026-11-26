import { EducationEntry, User } from '../entities/User';

export function resolveEducationEntries(user: User): EducationEntry[] {
  if (user.educationEntries?.length) {
    return user.educationEntries;
  }
  return (user.universityNames ?? []).map((institution) => ({
    institution,
    educationStartDate: '',
    educationEndDate: ''
  }));
}

export function educationHasCompleteDates(entry: EducationEntry): boolean {
  const institution = entry.institution?.trim();
  const start = entry.educationStartDate;
  const end = entry.educationEndDate;
  if (!institution || !start || !end) return false;
  if (end === 'Present') return true;
  return !Number.isNaN(new Date(end).getTime());
}
