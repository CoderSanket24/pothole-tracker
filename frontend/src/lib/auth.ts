import type { AuthUserResponse, LoginResponse } from '../types/api';

const TOKEN_KEY = 'pothole_tracker_admin_token';
const EXPIRES_KEY = 'pothole_tracker_admin_expires_at';
const USER_KEY = 'pothole_tracker_admin_user';

export function saveAuthSession(login: LoginResponse): void {
  try {
    window.localStorage.setItem(TOKEN_KEY, login.accessToken);
    window.localStorage.setItem(EXPIRES_KEY, login.expiresAt);
    window.localStorage.setItem(USER_KEY, JSON.stringify(login.user));
  } catch {
    // Ignore storage quota / privacy mode issues.
  }
}

export function clearAuthSession(): void {
  try {
    window.localStorage.removeItem(TOKEN_KEY);
    window.localStorage.removeItem(EXPIRES_KEY);
    window.localStorage.removeItem(USER_KEY);
  } catch {
    // Ignore storage errors.
  }
}

export function getAuthToken(): string | null {
  try {
    const token = window.localStorage.getItem(TOKEN_KEY);
    const expiresAt = window.localStorage.getItem(EXPIRES_KEY);
    if (!token || !expiresAt) return null;
    if (Date.now() >= new Date(expiresAt).getTime()) {
      clearAuthSession();
      return null;
    }
    return token;
  } catch {
    return null;
  }
}

export function getStoredUser(): AuthUserResponse | null {
  try {
    if (!getAuthToken()) return null;
    const raw = window.localStorage.getItem(USER_KEY);
    if (!raw) return null;
    return JSON.parse(raw) as AuthUserResponse;
  } catch {
    return null;
  }
}
