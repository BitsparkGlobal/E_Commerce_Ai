import axios, { type AxiosError, type InternalAxiosRequestConfig } from 'axios';

export const apiClient = axios.create({
  baseURL:
    typeof window !== 'undefined'
      ? '/api/v1'
      : process.env.NEXT_PUBLIC_API_URL || 'http://127.0.0.1:4000/api/v1',
  withCredentials: true,
  timeout: 15000,
  headers: {
    'Content-Type': 'application/json',
    Accept: 'application/json',
  },
});

let refreshPromise: Promise<void> | null = null;
let redirectingToLogin = false;

apiClient.interceptors.response.use(
  (response) => response,
  async (error: AxiosError) => {
    const original = error.config as (InternalAxiosRequestConfig & { _retry?: boolean }) | undefined;
    const url = original?.url ?? '';
    const isAuthRoute = url.includes('/auth/login') || url.includes('/auth/refresh');

    if (
      typeof window !== 'undefined' &&
      error.response?.status === 401 &&
      original &&
      !original._retry &&
      !isAuthRoute
    ) {
      original._retry = true;
      try {
        if (!refreshPromise) {
          refreshPromise = axios
            .post('/api/v1/auth/refresh', {}, { withCredentials: true, timeout: 10_000 })
            .then(() => undefined)
            .finally(() => {
              refreshPromise = null;
            });
        }
        await refreshPromise;
        return apiClient.request(original);
      } catch {
        // Refresh token is also expired/missing — redirect cleanly to login once for protected areas
        const path = window.location.pathname;
        const isProtectedArea = path.startsWith('/admin') || path.startsWith('/account');
        if (!redirectingToLogin && isProtectedArea) {
          redirectingToLogin = true;
          const loginUrl = new URL('/login', window.location.origin);
          if (path.startsWith('/') && !path.startsWith('//')) {
            loginUrl.searchParams.set('next', path);
          }
          window.location.replace(loginUrl.toString());
        }
        return Promise.reject(error);
      }
    }

    return Promise.reject(error);
  },
);
