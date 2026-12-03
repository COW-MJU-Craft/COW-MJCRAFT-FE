import { api, ApiError, withApiBase } from '../core/client';
import {
  clearApplicationAccess,
  getApplicationAccess,
  type ApplicationAccess,
} from '../../utils/auth/application-access';

export function unlockApplicationAccess(pin: string) {
  return api<ApplicationAccess>(withApiBase('/admin/application-access'), {
    method: 'POST',
    body: { pin },
  });
}

export async function applicationRequest<T>(
  path: string,
  options: Parameters<typeof api>[1] = {},
): Promise<T> {
  const grant = getApplicationAccess();
  if (!grant) {
    clearApplicationAccess();
    throw new ApiError(403, null, '지원서 비밀번호를 입력해 주세요.');
  }
  try {
    return await api<T>(path, {
      ...options,
      headers: { ...options.headers, 'X-Application-Access': grant.token },
    });
  } catch (error) {
    if (error instanceof ApiError && error.status === 403) {
      clearApplicationAccess();
    }
    throw error;
  }
}
