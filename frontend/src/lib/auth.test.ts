import { beforeEach, describe, expect, it } from 'vitest';
import { clearAuthSession, getAuthToken, getStoredUser, saveAuthSession } from './auth';

describe('auth session storage', () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it('persists and retrieves a non-expired admin session', () => {
    const expiresAt = new Date(Date.now() + 60 * 60 * 1000).toISOString();
    saveAuthSession({
      accessToken: 'tok-123',
      tokenType: 'Bearer',
      expiresAt,
      user: { id: 'u-1', username: 'admin', role: 'ADMIN' },
    });

    expect(getAuthToken()).toBe('tok-123');
    expect(getStoredUser()).toEqual({ id: 'u-1', username: 'admin', role: 'ADMIN' });
  });

  it('evicts expired tokens automatically', () => {
    const past = new Date(Date.now() - 10_000).toISOString();
    saveAuthSession({
      accessToken: 'expired-tok',
      tokenType: 'Bearer',
      expiresAt: past,
      user: { id: 'u-1', username: 'admin', role: 'ADMIN' },
    });

    expect(getAuthToken()).toBeNull();
    expect(getStoredUser()).toBeNull();
  });

  it('clears stored values on logout', () => {
    const expiresAt = new Date(Date.now() + 60_000).toISOString();
    saveAuthSession({
      accessToken: 'tok-clear',
      tokenType: 'Bearer',
      expiresAt,
      user: { id: 'u-1', username: 'admin', role: 'ADMIN' },
    });

    clearAuthSession();
    expect(getAuthToken()).toBeNull();
    expect(getStoredUser()).toBeNull();
  });
});
