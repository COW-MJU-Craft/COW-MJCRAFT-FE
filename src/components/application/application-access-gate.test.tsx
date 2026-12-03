import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import ApplicationAccessGate from './application-access-gate';
import { unlockApplicationAccess } from '../../api/admin/application-access';
import {
  clearApplicationAccess,
  setApplicationAccess,
} from '../../utils/auth/application-access';

vi.mock('../../api/admin/application-access', () => ({
  unlockApplicationAccess: vi.fn(),
}));

function renderGate() {
  return render(
    <MemoryRouter initialEntries={['/admin/applications/1/2']}>
      <Routes>
        <Route element={<ApplicationAccessGate />}>
          <Route
            path="/admin/applications/:formId/:applicationId"
            element={<p>비공개 지원서 내용</p>}
          />
        </Route>
      </Routes>
    </MemoryRouter>,
  );
}

beforeEach(() => {
  sessionStorage.clear();
  vi.resetAllMocks();
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

it('상세 주소로 직접 들어와도 비밀번호 확인 전에는 지원서를 렌더하지 않는다', async () => {
  renderGate();
  expect(screen.queryByText('비공개 지원서 내용')).not.toBeInTheDocument();
  const input = screen.getByLabelText('지원서 비밀번호');
  expect(input).toHaveAttribute('type', 'password');
  fireEvent.change(input, { target: { value: '12345' } });
  expect(screen.getByRole('button', { name: '잠금 해제' })).toBeDisabled();
  fireEvent.change(input, { target: { value: '073951' } });
  vi.mocked(unlockApplicationAccess).mockResolvedValue({
    token: 'signed-grant',
    expiresAt: new Date(Date.now() + 600_000).toISOString(),
  });
  fireEvent.click(screen.getByRole('button', { name: '잠금 해제' }));
  await screen.findByText('비공개 지원서 내용');
  expect(unlockApplicationAccess).toHaveBeenCalledWith('073951');
  expect(JSON.stringify(sessionStorage)).not.toContain('073951');
  fireEvent.click(screen.getByRole('button', { name: '다시 잠그기' }));
  expect(screen.queryByText('비공개 지원서 내용')).not.toBeInTheDocument();
});

it('비밀번호 오류와 요청 제한은 안내하고 입력값은 지운다', async () => {
  renderGate();
  vi.mocked(unlockApplicationAccess).mockRejectedValue(
    new Error('10분 뒤 다시 시도해 주세요.'),
  );
  fireEvent.change(screen.getByLabelText('지원서 비밀번호'), {
    target: { value: '073951' },
  });
  fireEvent.click(screen.getByRole('button', { name: '잠금 해제' }));
  expect(await screen.findByRole('alert')).toHaveTextContent(
    '10분 뒤 다시 시도',
  );
  expect(screen.getByLabelText('지원서 비밀번호')).toHaveValue('');
  expect(screen.queryByText('비공개 지원서 내용')).not.toBeInTheDocument();
});

it('열람 시간 만료 시 이미 표시된 지원서 내용도 제거한다', () => {
  vi.useFakeTimers();
  setApplicationAccess({
    token: 'grant',
    expiresAt: new Date(Date.now() + 600_000).toISOString(),
  });
  renderGate();
  expect(screen.getByText('비공개 지원서 내용')).toBeInTheDocument();
  act(() => vi.advanceTimersByTime(600_000));
  expect(screen.queryByText('비공개 지원서 내용')).not.toBeInTheDocument();
  expect(screen.getByLabelText('지원서 비밀번호')).toBeInTheDocument();
});

it('서버 권한 거부나 로그아웃으로 잠기면 이미 표시된 내용도 제거한다', async () => {
  setApplicationAccess({
    token: 'grant',
    expiresAt: new Date(Date.now() + 600_000).toISOString(),
  });
  renderGate();
  act(clearApplicationAccess);
  await waitFor(() =>
    expect(screen.queryByText('비공개 지원서 내용')).not.toBeInTheDocument(),
  );
});
