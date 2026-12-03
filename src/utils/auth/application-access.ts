export const APPLICATION_ACCESS_CHANGED_EVENT = 'application-access-changed';
const STORAGE_KEY = 'applicationAccess';

export type ApplicationAccess = {
  token: string;
  expiresAt: string;
};

export function getApplicationAccess(): ApplicationAccess | null {
  try {
    const value: unknown = JSON.parse(
      sessionStorage.getItem(STORAGE_KEY) ?? 'null',
    );
    if (!value || typeof value !== 'object') return null;
    const grant = value as Partial<ApplicationAccess>;
    if (
      typeof grant.token !== 'string' ||
      !grant.token ||
      typeof grant.expiresAt !== 'string' ||
      !(Date.parse(grant.expiresAt) > Date.now())
    )
      return null;
    return { token: grant.token, expiresAt: grant.expiresAt };
  } catch {
    return null;
  }
}

export function setApplicationAccess(grant: ApplicationAccess) {
  sessionStorage.setItem(STORAGE_KEY, JSON.stringify(grant));
  window.dispatchEvent(new Event(APPLICATION_ACCESS_CHANGED_EVENT));
}

export function clearApplicationAccess() {
  try {
    sessionStorage.removeItem(STORAGE_KEY);
  } catch {
    // 저장소 접근이 막혀도 현재 화면과 로그인 세션을 잠글 수 있게 이벤트는 보낸다.
  } finally {
    window.dispatchEvent(new Event(APPLICATION_ACCESS_CHANGED_EVENT));
  }
}
