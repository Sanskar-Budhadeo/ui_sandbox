import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render } from '@testing-library/react';
import React from 'react';
import { PushBootstrap } from './PushBootstrap';
import * as pushLib from '@/lib/push';
import * as audioLib from '@/lib/audioNotifications';

const mockNavigate = vi.fn();
const mockToast = vi.fn();

vi.mock('react-router-dom', () => ({
  useNavigate: () => mockNavigate,
}));

vi.mock('@/hooks/use-toast', () => ({
  useToast: () => ({ toast: mockToast }),
}));

vi.mock('@/integrations/supabase/client', () => ({
  supabase: {
    auth: {
      getSession: vi.fn().mockResolvedValue({ data: { session: null } }),
      onAuthStateChange: vi.fn().mockReturnValue({ data: { subscription: { unsubscribe: vi.fn() } } }),
    },
  },
}));

vi.mock('@/lib/audioNotifications', () => ({
  playFirebaseNotificationSound: vi.fn(),
  showDesktopNotification: vi.fn(),
}));

describe('PushBootstrap', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('registers handlers that play Firebase sound and toast when foreground push arrives', () => {
    let capturedHandler: any = null;
    vi.spyOn(pushLib, 'setPushHandlers').mockImplementation((fg) => {
      capturedHandler = fg;
    });

    render(<PushBootstrap />);

    expect(capturedHandler).toBeDefined();

    capturedHandler({ title: 'Appointment Reminder', body: 'Your visit is tomorrow' });

    expect(audioLib.playFirebaseNotificationSound).toHaveBeenCalledTimes(1);
    expect(mockToast).toHaveBeenCalledWith({
      title: 'Appointment Reminder',
      description: 'Your visit is tomorrow',
    });
  });

  it('shows desktop notification when tab is hidden', () => {
    let capturedHandler: any = null;
    vi.spyOn(pushLib, 'setPushHandlers').mockImplementation((fg) => {
      capturedHandler = fg;
    });

    render(<PushBootstrap />);

    // Mock document.hidden
    Object.defineProperty(document, 'hidden', { value: true, configurable: true });

    capturedHandler({ title: 'Lab Ready', body: 'Biopsy report is ready', path: '/reports/123' });

    expect(audioLib.playFirebaseNotificationSound).toHaveBeenCalledTimes(1);
    expect(audioLib.showDesktopNotification).toHaveBeenCalledWith(expect.objectContaining({
      title: 'Lab Ready',
      body: 'Biopsy report is ready',
      tag: 'firebase-push',
    }));
  });
});
