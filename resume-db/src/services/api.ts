import axios from 'axios';
import { useAuthStore } from './authStore';

const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || 'http://localhost:3009/api',
  headers: { 'Content-Type': 'application/json' },
});

api.interceptors.request.use((config) => {
  const token = useAuthStore.getState().token;
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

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
    const { data } = await api.post('/auth/login', { email, password });
    return data;
  },
};

export const adminAPI = {
  listUsers: async () => {
    const { data } = await api.get('/admin/users');
    return data;
  },
  approveUser: async (id: string) => {
    const { data } = await api.post(`/admin/users/${id}/approve`);
    return data;
  },
  updateUser: async (id: string, payload: Record<string, unknown>) => {
    const { data } = await api.patch(`/admin/users/${id}`, payload);
    return data;
  },
  deleteUser: async (id: string) => {
    const { data } = await api.delete(`/admin/users/${id}`);
    return data;
  },
  listResumes: async (params?: {
    page?: number;
    limit?: number;
    user?: string;
    jobLink?: string;
  }) => {
    const { data } = await api.get('/admin/resumes', {
      params: {
        page: params?.page ?? 1,
        limit: Math.min(params?.limit ?? 25, 25),
        user: params?.user || undefined,
        jobLink: params?.jobLink || undefined,
      },
    });
    return data;
  },
  updateResume: async (id: string, payload: Record<string, unknown>) => {
    const { data } = await api.patch(`/admin/resumes/${id}`, payload);
    return data;
  },
  deleteResume: async (id: string) => {
    const { data } = await api.delete(`/admin/resumes/${id}`);
    return data;
  },
};

export default api;
