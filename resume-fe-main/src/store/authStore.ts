import { create } from 'zustand';
import { persist } from 'zustand/middleware';

interface WorkExperience {
  companyName: string;
  workLocation?: string;
  workStartDate: string;
  workEndDate: string;
}

interface EducationEntry {
  institution: string;
  educationStartDate: string;
  educationEndDate: string;
}

interface User {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  phone?: string;
  address?: string;
  birthday?: string;
  workExperiences?: WorkExperience[];
  universityNames?: string[];
  educationEntries?: EducationEntry[];
  languages?: string[];
  role: 'user' | 'admin';
  allowed?: boolean;
}

interface AuthState {
  token: string | null;
  user: User | null;
  isAuthenticated: boolean;
  setAuth: (token: string, user: User) => void;
  logout: () => void;
}

export const useAuthStore = create<AuthState>()(
  persist(
    (set) => ({
      token: null,
      user: null,
      isAuthenticated: false,
      setAuth: (token, user) =>
        set({
          token,
          user,
          isAuthenticated: true,
        }),
      logout: () =>
        set({
          token: null,
          user: null,
          isAuthenticated: false,
        }),
    }),
    {
      name: 'auth-storage',
    }
  )
); 