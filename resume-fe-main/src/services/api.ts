import axios from 'axios';
import { useAuthStore } from '../store/authStore';

const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || '/api',
  headers: {
    'Content-Type': 'application/json',
    'ngrok-skip-browser-warning': 'true'
  },
});

// Add token to requests
api.interceptors.request.use((config) => {
  const token = useAuthStore.getState().token;
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

// Handle 401 responses
api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401) {
      useAuthStore.getState().logout();
    }
    return Promise.reject(error);
  }
);

export const authAPI = {
  login: async (email: string, password: string) => {
    const response = await api.post('/auth/login', { email, password });
    return response.data;
  },
  register: async (userData: {
    email: string;
    password: string;
    firstName: string;
    lastName: string;
    phone?: string;
    address?: string;
    birthday?: string;
    workExperiences?: {
      companyName: string;
      workLocation?: string;
      workStartDate: string;
      workEndDate: string;
      currentlyWorking?: boolean;
    }[];
    universityNames?: string[];
    educationEntries?: {
      institution: string;
      educationStartDate: string;
      educationEndDate: string;
      currentlyEnrolled?: boolean;
    }[];
    languages?: string[];
    body?: string;
  }) => {
    const response = await api.post('/auth/register', userData);
    return response.data;
  },
  getProfile: async () => {
    const response = await api.get('/auth/me');
    return response.data;
  },
  updateProfile: async (profile: {
    firstName?: string;
    lastName?: string;
    phone?: string;
    address?: string;
    birthday?: string;
    workExperiences?: {
      companyName: string;
      workLocation?: string;
      workStartDate: string;
      workEndDate: string;
      currentlyWorking?: boolean;
    }[];
    universityNames?: string[];
    educationEntries?: {
      institution: string;
      educationStartDate: string;
      educationEndDate: string;
      currentlyEnrolled?: boolean;
    }[];
    languages?: string[];
  }) => {
    const response = await api.patch('/auth/profile', profile);
    return response.data;
  },
};

export const resumeAPI = {
  getResumes: async (params: {
    page?: number;
    limit?: number;
    search?: string;
    sortBy?: string;
    sortOrder?: 'ASC' | 'DESC';
  }) => {
    const response = await api.get('/resumes/list', { params });
    return response.data;
  },
  generateResume: async (data: { jobLink: string; jobDescription: string }) => {
    const response = await api.post('/resumes/generate-resume', data);
    return response.data;
  },
  generateResume1: async (data: { jobLink: string; jobDescription: string }) => {
    const response = await api.post('/resumes/generate-resume-1', data);
    return response.data;
  },
  downloadResume: async (id: string, type: 'docx' | 'description') => {
    const response = await api.get(`/resumes/${id}/download/${type}`, {
      responseType: 'blob',
    });
    return response.data;
  },
  askQuestion: async (data: { resumeId: string; question: string }) => {
    const response = await api.post('/resumes/ask-question', data);
    return response.data;
  }
};

export const analyticsAPI = {
  getProposalStats: async (params: {
    startDate: string;
    endDate: string;
    groupBy: 'day' | 'week' | 'month';
    userId?: string;
  }) => {
    const response = await api.get('/analytics/proposals', { params });
    return response.data;
  },
  getAllUsersStats: async (params: {
    startDate: string;
    endDate: string;
    groupBy: 'day' | 'week' | 'month';
  }) => {
    const response = await api.get('/analytics/users', { params });
    return response.data;
  },
};

export const adminAPI = {
  listUsers: async () => {
    const response = await api.get('/admin/users');
    return response.data;
  },
  getUser: async (id: string) => {
    const response = await api.get(`/admin/users/${id}`);
    return response.data;
  },
  approveUser: async (id: string) => {
    const response = await api.post(`/admin/users/${id}/approve`);
    return response.data;
  },
  updateUser: async (
    id: string,
    data: {
      email?: string;
      password?: string;
      firstName?: string;
      lastName?: string;
      phone?: string;
      address?: string;
      birthday?: string;
      role?: 'user' | 'admin';
      allowed?: boolean;
      workExperiences?: {
        companyName: string;
        workLocation?: string;
        workStartDate: string;
        workEndDate: string;
      }[];
      educationEntries?: {
        institution: string;
        educationStartDate: string;
        educationEndDate: string;
      }[];
      languages?: string[];
    }
  ) => {
    const response = await api.patch(`/admin/users/${id}`, data);
    return response.data;
  },
  deleteUser: async (id: string) => {
    const response = await api.delete(`/admin/users/${id}`);
    return response.data;
  },
};

export default api; 