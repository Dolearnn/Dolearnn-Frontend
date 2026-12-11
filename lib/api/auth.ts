import { apiFetch } from '@/lib/api/client';
import {
  clearAuthSession,
  saveAuthSession,
  type AuthSession,
  type AuthUser,
} from '@/lib/api/auth-storage';
import { signupSource } from '@/lib/signup-source';

interface LoginInput {
  email: string;
  password: string;
}

interface RegisterInput extends LoginInput {
  name: string;
  whatsapp?: string;
  accountType: 'STUDENT' | 'PARENT';
}

interface ChangePasswordInput {
  currentPassword: string;
  newPassword: string;
}

interface ForgotPasswordInput {
  email: string;
}

interface ResetPasswordInput {
  token: string;
  newPassword: string;
}

interface AuthResponse {
  token: string;
  user: AuthUser;
}

export function dashboardPathForRole(role: AuthUser['role']) {
  if (role === 'ADMIN') return '/admin';
  if (role === 'TEACHER') return '/teacher';
  if (role === 'STUDENT') return '/student';
  // Older parent accounts use the same learner workspace.
  return '/student';
}

function storeSession(response: AuthResponse): AuthSession {
  saveAuthSession(response);
  return response;
}

export async function login(input: LoginInput) {
  const response = await apiFetch<AuthResponse>('/auth/login', {
    method: 'POST',
    body: JSON.stringify(input),
  });
  return storeSession(response);
}

export async function register(input: RegisterInput) {
  const response = await apiFetch<AuthResponse>('/auth/register', {
    method: 'POST',
    body: JSON.stringify({ ...input, source: signupSource() }),
  });
  return storeSession(response);
}

export async function loginWithGoogle(input: {
  idToken: string;
  accountType?: 'STUDENT' | 'PARENT';
}) {
  const response = await apiFetch<AuthResponse>('/auth/google', {
    method: 'POST',
    // Only used if this Google sign-in creates the account.
    body: JSON.stringify({ ...input, source: signupSource() }),
  });
  return storeSession(response);
}

export async function getCurrentUser() {
  const response = await apiFetch<{ user: AuthUser }>('/auth/me');
  return response.user;
}

export async function changePassword(input: ChangePasswordInput) {
  const response = await apiFetch<AuthResponse>('/auth/change-password', {
    method: 'POST',
    body: JSON.stringify(input),
  });
  return storeSession(response);
}

export async function forgotPassword(input: ForgotPasswordInput) {
  await apiFetch<null>('/auth/forgot-password', {
    method: 'POST',
    body: JSON.stringify(input),
  });
}

export async function resetPassword(input: ResetPasswordInput) {
  const response = await apiFetch<AuthResponse>('/auth/reset-password', {
    method: 'POST',
    body: JSON.stringify(input),
  });
  return storeSession(response);
}

export async function logout() {
  await apiFetch<null>('/auth/logout', { method: 'POST' }).catch(() => null);
  clearAuthSession();
}
