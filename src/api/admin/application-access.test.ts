import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { adminApplicationsApi } from './applications';
import { unlockApplicationAccess } from './application-access';
import { getAccessToken, setAuth } from '../../utils/auth/auth';
import {
  getApplicationAccess,
  setApplicationAccess,
} from '../../utils/auth/application-access';

const grant = { token: 'signed-grant', expiresAt: '2099-01-01T00:00:00Z' };

function response(status: number, data: unknown) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

beforeEach(() => {
  sessionStorage.clear();
  setAuth({ accessToken: 'admin-token' });
});
afterEach(() => vi.unstubAllGlobals());

it('잠금 해제 요청만 비밀번호를 보내며 오입력은 관리자 로그인을 해제하지 않는다', async () => {
  const fetchMock = vi
    .fn()
    .mockResolvedValue(
      response(403, { message: '지원서 비밀번호가 올바르지 않습니다.' }),
    );
  vi.stubGlobal('fetch', fetchMock);
  await expect(unlockApplicationAccess('073951')).rejects.toMatchObject({
    status: 403,
  });
  expect(fetchMock).toHaveBeenCalledWith(
    expect.stringContaining('/admin/application-access'),
    expect.objectContaining({
      method: 'POST',
      body: JSON.stringify({ pin: '073951' }),
      headers: expect.objectContaining({ Authorization: 'Bearer admin-token' }),
    }),
  );
  expect(getAccessToken()).toBe('admin-token');
  expect(getApplicationAccess()).toBeNull();
});

it('잠긴 상태에서는 지원서 API를 호출하지 않는다', async () => {
  const fetchMock = vi.fn();
  vi.stubGlobal('fetch', fetchMock);
  await expect(adminApplicationsApi.list('1')).rejects.toMatchObject({
    status: 403,
  });
  expect(fetchMock).not.toHaveBeenCalled();
});

it('목록·상세·결과 수정·삭제 모두 열람 토큰을 전달한다', async () => {
  setApplicationAccess(grant);
  const fetchMock = vi
    .fn()
    .mockImplementation(() => Promise.resolve(response(200, [])));
  vi.stubGlobal('fetch', fetchMock);
  await adminApplicationsApi.list('1');
  await adminApplicationsApi.getById('1', '2');
  await adminApplicationsApi.updateResult('2', { resultStatus: 'PASS' });
  await adminApplicationsApi.delete('2');
  expect(fetchMock).toHaveBeenCalledTimes(4);
  for (const [, options] of fetchMock.mock.calls) {
    expect(options.headers).toMatchObject({
      Authorization: 'Bearer admin-token',
      'X-Application-Access': grant.token,
    });
  }
  expect(fetchMock.mock.calls.map(([, options]) => options.method)).toEqual([
    'GET',
    'GET',
    'PUT',
    'DELETE',
  ]);
});

it('서버가 열람 권한을 거부하면 다시 잠그고 로그인은 유지한다', async () => {
  setApplicationAccess(grant);
  vi.stubGlobal(
    'fetch',
    vi
      .fn()
      .mockResolvedValue(response(403, { message: '다시 인증해 주세요.' })),
  );
  await expect(adminApplicationsApi.getById('1', '2')).rejects.toMatchObject({
    status: 403,
  });
  expect(getApplicationAccess()).toBeNull();
  expect(getAccessToken()).toBe('admin-token');
});

it('일시적 서버 오류는 열람 권한과 로그인을 지우지 않는다', async () => {
  setApplicationAccess(grant);
  vi.stubGlobal(
    'fetch',
    vi
      .fn()
      .mockResolvedValue(response(500, { message: '다시 시도해 주세요.' })),
  );
  await expect(adminApplicationsApi.list('1')).rejects.toMatchObject({
    status: 500,
  });
  expect(getApplicationAccess()).toEqual(grant);
  expect(getAccessToken()).toBe('admin-token');
});
