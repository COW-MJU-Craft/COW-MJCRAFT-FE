import { beforeEach, afterEach, expect, it, vi } from 'vitest';
import {
  getApplicationAccess,
  setApplicationAccess,
} from './application-access';
import { clearAuth, getAccessToken, setAuth, updateTokens } from './auth';

beforeEach(() => sessionStorage.clear());
afterEach(() => vi.useRealTimers());

it('열람 토큰만 보관하고 만료 시 더 이상 반환하지 않는다', () => {
  vi.useFakeTimers();
  const grant = {
    token: 'signed-grant',
    expiresAt: new Date(Date.now() + 600_000).toISOString(),
  };
  setApplicationAccess(grant);
  expect(getApplicationAccess()).toEqual(grant);
  vi.advanceTimersByTime(600_000);
  expect(getApplicationAccess()).toBeNull();
});

it('손상되거나 만료시간이 잘못된 저장값은 거부한다', () => {
  for (const raw of [
    '{',
    'null',
    '[]',
    '{"token":"grant","expiresAt":"invalid"}',
    '{"expiresAt":"2099-01-01"}',
  ]) {
    sessionStorage.setItem('applicationAccess', raw);
    expect(getApplicationAccess()).toBeNull();
  }
});

it('로그아웃과 새 로그인은 이전 지원서 열람 권한을 지운다', () => {
  const grant = {
    token: 'signed-grant',
    expiresAt: new Date(Date.now() + 600_000).toISOString(),
  };
  setAuth({ accessToken: 'admin-token' });
  setApplicationAccess(grant);
  clearAuth();
  expect(getApplicationAccess()).toBeNull();
  setApplicationAccess(grant);
  setAuth({ accessToken: 'another-login' });
  expect(getApplicationAccess()).toBeNull();
});

it('로그인 토큰 갱신 시 기존 지원서 열람 권한을 지운다', () => {
  setAuth({ accessToken: 'old-admin-token' });
  setApplicationAccess({
    token: 'old-grant',
    expiresAt: new Date(Date.now() + 600_000).toISOString(),
  });
  updateTokens({ accessToken: 'refreshed-admin-token' });
  expect(getAccessToken()).toBe('refreshed-admin-token');
  expect(getApplicationAccess()).toBeNull();
});
