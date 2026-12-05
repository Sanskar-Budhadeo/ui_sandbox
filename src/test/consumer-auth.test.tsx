import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import React from 'react';
import { OTPAuthFlow } from '@/consumer/components/OTPAuthFlow';
import { MobileLoginLayout } from '@/consumer/components/MobileLoginLayout';
import { MemoryRouter } from 'react-router-dom';

// Mock framer-motion to render children synchronously in tests
vi.mock('framer-motion', () => ({
  motion: {
    div: React.forwardRef(({ children, className, style, ...props }: any, ref: any) => (
      <div ref={ref} className={className} style={style} {...props}>{children}</div>
    )),
    form: React.forwardRef(({ children, className, onSubmit, ...props }: any, ref: any) => (
      <form ref={ref} className={className} onSubmit={onSubmit} {...props}>{children}</form>
    )),
  },
  AnimatePresence: ({ children }: any) => <>{children}</>,
}));

// Mocks
const mockInvoke = vi.fn();
const mockRpc = vi.fn();
const mockSignUp = vi.fn();
const mockSignInWithPassword = vi.fn();
const mockResetPasswordForEmail = vi.fn();
const mockSetSession = vi.fn();

vi.mock('@/integrations/supabase/client', () => ({
  supabase: {
    rpc: (...args: any[]) => mockRpc(...args),
    functions: {
      invoke: (...args: any[]) => mockInvoke(...args),
    },
    auth: {
      signUp: (...args: any[]) => mockSignUp(...args),
      signInWithPassword: (...args: any[]) => mockSignInWithPassword(...args),
      resetPasswordForEmail: (...args: any[]) => mockResetPasswordForEmail(...args),
      setSession: (...args: any[]) => mockSetSession(...args),
    },
  },
}));

const mockSendFirebaseOTP = vi.fn();
const mockVerifyFirebaseOTP = vi.fn();
let mockHasPendingVerification = false;
let mockIsFirebaseConfigured = true;

vi.mock('@/hooks/useFirebasePhoneAuth', () => ({
  useFirebasePhoneAuth: () => ({
    sendFirebaseOTP: mockSendFirebaseOTP,
    verifyFirebaseOTP: mockVerifyFirebaseOTP,
    hasPendingVerification: mockHasPendingVerification,
    isConfigured: mockIsFirebaseConfigured,
  }),
}));

const mockSignInWithGoogle = vi.fn();
vi.mock('@/components/auth/useGoogleAuth', () => ({
  useGoogleAuth: () => ({
    signInWithGoogle: mockSignInWithGoogle,
    loading: false,
  }),
}));

const mockToast = vi.fn();
vi.mock('@/hooks/use-toast', () => ({
  useToast: () => ({
    toast: mockToast,
  }),
}));

describe('Consumer App - Login, OTP, New & Old Accounts Verification', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockHasPendingVerification = false;
    mockIsFirebaseConfigured = true;
    mockRpc.mockResolvedValue({ data: true, error: null });
    sessionStorage.clear();
  });

  describe('OTPAuthFlow Component', () => {
    it('renders phone input by default with provider options', () => {
      render(<OTPAuthFlow onSuccess={vi.fn()} />);

      expect(screen.getByText('Mobile Number')).toBeInTheDocument();
      expect(screen.getByPlaceholderText('98765 43210')).toBeInTheDocument();
      expect(screen.getByText('SMS')).toBeInTheDocument();
      expect(screen.getByText('WhatsApp')).toBeInTheDocument();
    });

    it('rejects sending OTP if phone number is less than 10 digits', async () => {
      render(<OTPAuthFlow onSuccess={vi.fn()} />);

      const phoneInput = screen.getByPlaceholderText('98765 43210');
      fireEvent.change(phoneInput, { target: { value: '98765' } });

      const sendBtn = screen.getByText(/Send OTP/i);
      expect(sendBtn).toBeDisabled();
    });

    it('blocks sending OTP in sign_in mode if phone is not registered and shows sign-up prompt', async () => {
      mockRpc.mockResolvedValueOnce({ data: false, error: null });
      const onSwitchModeMock = vi.fn();

      render(<OTPAuthFlow onSuccess={vi.fn()} mode="sign_in" onSwitchMode={onSwitchModeMock} />);

      const phoneInput = screen.getByPlaceholderText('98765 43210');
      fireEvent.change(phoneInput, { target: { value: '9876543210' } });

      const sendBtn = screen.getByRole('button', { name: /Send OTP/i });
      fireEvent.click(sendBtn);

      await waitFor(() => {
        // Did NOT call Firebase
        expect(mockSendFirebaseOTP).not.toHaveBeenCalled();
        // Warned user with clear actionable toast
        expect(mockToast).toHaveBeenCalledWith(
          expect.objectContaining({
            title: 'Account Not Found',
            description: expect.stringContaining('Please sign up first'),
          })
        );
        // Rendered sign up action button
        expect(screen.getByText(/Sign Up with this Number/i)).toBeInTheDocument();
      });

      // Clicking sign up switches mode
      fireEvent.click(screen.getByText(/Sign Up with this Number/i));
      expect(onSwitchModeMock).toHaveBeenCalledWith('sign_up');
    });

    it('blocks sending OTP in sign_up mode if phone already exists and prompts to sign in', async () => {
      mockRpc.mockResolvedValueOnce({ data: true, error: null });
      const onSwitchModeMock = vi.fn();

      render(<OTPAuthFlow onSuccess={vi.fn()} mode="sign_up" onSwitchMode={onSwitchModeMock} />);

      const phoneInput = screen.getByPlaceholderText('98765 43210');
      fireEvent.change(phoneInput, { target: { value: '9876543210' } });

      const sendBtn = screen.getByRole('button', { name: /Send OTP/i });
      fireEvent.click(sendBtn);

      await waitFor(() => {
        expect(mockSendFirebaseOTP).not.toHaveBeenCalled();
        expect(mockToast).toHaveBeenCalledWith(
          expect.objectContaining({
            title: 'Account Already Exists',
            description: expect.stringContaining('already exists'),
          })
        );
        expect(screen.getByText(/Switch to Sign In/i)).toBeInTheDocument();
      });

      fireEvent.click(screen.getByText(/Switch to Sign In/i));
      expect(onSwitchModeMock).toHaveBeenCalledWith('sign_in');
    });

    it('sends OTP via Firebase provider when configured', async () => {
      mockSendFirebaseOTP.mockResolvedValueOnce(undefined);

      render(<OTPAuthFlow onSuccess={vi.fn()} />);

      const phoneInput = screen.getByPlaceholderText('98765 43210');
      fireEvent.change(phoneInput, { target: { value: '9876543210' } });

      const sendBtn = screen.getByRole('button', { name: /Send OTP/i });
      expect(sendBtn).not.toBeDisabled();
      fireEvent.click(sendBtn);

      await waitFor(() => {
        expect(mockSendFirebaseOTP).toHaveBeenCalledWith('9876543210');
        expect(screen.getByText(/Enter OTP sent to \+91 9876543210/i)).toBeInTheDocument();
      });
    });

    it('falls back to WhatsApp/SMS edge function if Firebase fails', async () => {
      mockSendFirebaseOTP.mockRejectedValueOnce(new Error('Firebase quota exceeded'));
      mockInvoke.mockResolvedValueOnce({
        data: { delivered: true, channel: 'whatsapp', message: 'OTP sent via WhatsApp' },
        error: null,
      });

      render(<OTPAuthFlow onSuccess={vi.fn()} />);

      const phoneInput = screen.getByPlaceholderText('98765 43210');
      fireEvent.change(phoneInput, { target: { value: '9876543210' } });

      const sendBtn = screen.getByRole('button', { name: /Send OTP/i });
      fireEvent.click(sendBtn);

      await waitFor(() => {
        expect(mockToast).toHaveBeenCalledWith(
          expect.objectContaining({
            title: 'OTP Sent via Fallback',
            description: 'OTP sent via WhatsApp',
          })
        );
      });
    });

    it('sends OTP directly via Edge Function gateway when selected', async () => {
      mockInvoke.mockResolvedValueOnce({
        data: { delivered: true, channel: 'sms', message: 'SMS OTP dispatched' },
        error: null,
      });

      render(<OTPAuthFlow onSuccess={vi.fn()} />);

      // Switch to WhatsApp/SMS
      fireEvent.click(screen.getByText('WhatsApp'));

      const phoneInput = screen.getByPlaceholderText('98765 43210');
      fireEvent.change(phoneInput, { target: { value: '9876543210' } });

      const sendBtn = screen.getByRole('button', { name: /Send OTP/i });
      fireEvent.click(sendBtn);

      await waitFor(() => {
        expect(mockInvoke).toHaveBeenCalledWith('consumer-send-otp', {
          body: { phone: '9876543210' },
        });
        expect(screen.getByText(/Enter OTP sent to \+91 9876543210/i)).toBeInTheDocument();
      });
    });

    it('verifies 6-digit OTP successfully via Edge Function and creates Supabase session', async () => {
      mockInvoke.mockImplementation(async (funcName: string, opts: any) => {
        if (funcName === 'consumer-send-otp') {
          return { data: { delivered: true, channel: 'sms' }, error: null };
        }
        if (funcName === 'consumer-verify-otp') {
          return { data: { access_token: 'fake-access-token', refresh_token: 'fake-refresh-token' }, error: null };
        }
        return { data: null, error: null };
      });

      mockSetSession.mockResolvedValueOnce({ error: null });

      const onSuccessMock = vi.fn();
      const { container } = render(<OTPAuthFlow onSuccess={onSuccessMock} />);

      // Switch to Gateway
      fireEvent.click(screen.getByText('WhatsApp'));
      fireEvent.change(screen.getByPlaceholderText('98765 43210'), { target: { value: '9876543210' } });
      fireEvent.click(screen.getByText(/Send OTP/i));

      await waitFor(() => {
        expect(screen.getByText(/Verify OTP/i)).toBeInTheDocument();
      });

      // Enter 6 digit OTP into the OTP input slot
      const otpInput = container.querySelector('input[data-input-otp="true"]') || container.querySelector('input');
      if (otpInput) {
        fireEvent.change(otpInput, { target: { value: '123456' } });
      }

      const verifyBtn = screen.getByText(/Verify OTP/i);
      expect(verifyBtn).not.toBeDisabled();
      fireEvent.click(verifyBtn);

      await waitFor(() => {
        expect(mockInvoke).toHaveBeenLastCalledWith('consumer-verify-otp', {
          body: { phone: '9876543210', otp: '123456' },
        });
        expect(mockSetSession).toHaveBeenCalledWith({
          access_token: 'fake-access-token',
          refresh_token: 'fake-refresh-token',
        });
        expect(onSuccessMock).toHaveBeenCalled();
      });
    });

    it('allows user to change phone number from OTP step', async () => {
      mockSendFirebaseOTP.mockResolvedValueOnce(undefined);

      render(<OTPAuthFlow onSuccess={vi.fn()} />);
      fireEvent.change(screen.getByPlaceholderText('98765 43210'), { target: { value: '9876543210' } });
      fireEvent.click(screen.getByText(/Send OTP/i));

      await waitFor(() => {
        expect(screen.getByText('Change Number')).toBeInTheDocument();
      });

      fireEvent.click(screen.getByText('Change Number'));

      expect(screen.getByPlaceholderText('98765 43210')).toBeInTheDocument();
    });
  });

  describe('MobileLoginLayout Component - Email, New & Old Accounts', () => {
    it('renders hero and options correctly in phone mode', () => {
      render(
        <MemoryRouter>
          <MobileLoginLayout />
        </MemoryRouter>
      );

      expect(screen.getByText(/Your skin, decoded by/i)).toBeInTheDocument();
      expect(screen.getByText('Continue with Google')).toBeInTheDocument();
      expect(screen.getByText('Use email')).toBeInTheDocument();
    });

    it('switches to email mode for Old Account sign in', () => {
      render(
        <MemoryRouter>
          <MobileLoginLayout />
        </MemoryRouter>
      );

      fireEvent.click(screen.getByText('Use email'));

      expect(screen.getByText('Sign in with email')).toBeInTheDocument();
      expect(screen.getByPlaceholderText('you@example.com')).toBeInTheDocument();
      expect(screen.getByPlaceholderText('••••••••')).toBeInTheDocument();
      expect(screen.getByRole('button', { name: /^Sign in$/i })).toBeInTheDocument();
      expect(screen.getByText('New to Medikno? Create an account')).toBeInTheDocument();
    });

    it('handles Old Account sign in with valid credentials', async () => {
      mockSignInWithPassword.mockResolvedValueOnce({ data: { user: { id: 'old-user-123' } }, error: null });

      render(
        <MemoryRouter>
          <MobileLoginLayout />
        </MemoryRouter>
      );

      fireEvent.click(screen.getByText('Use email'));

      fireEvent.change(screen.getByPlaceholderText('you@example.com'), { target: { value: 'existing.patient@example.com' } });
      fireEvent.change(screen.getByPlaceholderText('••••••••'), { target: { value: 'Secret123!' } });

      fireEvent.click(screen.getByRole('button', { name: /^Sign in$/i }));

      await waitFor(() => {
        expect(mockSignInWithPassword).toHaveBeenCalledWith({
          email: 'existing.patient@example.com',
          password: 'Secret123!',
        });
        expect(mockToast).toHaveBeenCalledWith(
          expect.objectContaining({
            title: 'Welcome back!',
          })
        );
      });
    });

    it('switches to New Account registration mode and shows Full Name field', async () => {
      render(
        <MemoryRouter>
          <MobileLoginLayout />
        </MemoryRouter>
      );

      fireEvent.click(screen.getByText('Use email'));
      fireEvent.click(screen.getByText('New to Medikno? Create an account'));

      expect(screen.getByText('Create your account')).toBeInTheDocument();
      expect(screen.getByPlaceholderText('Your name')).toBeInTheDocument();
      expect(screen.getByPlaceholderText('you@example.com')).toBeInTheDocument();
      expect(screen.getByPlaceholderText('••••••••')).toBeInTheDocument();
    });

    it('handles New Account sign up with metadata', async () => {
      mockSignUp.mockResolvedValueOnce({ data: { user: { id: 'new-user-456' } }, error: null });

      render(
        <MemoryRouter>
          <MobileLoginLayout />
        </MemoryRouter>
      );

      fireEvent.click(screen.getByText('Use email'));
      fireEvent.click(screen.getByText('New to Medikno? Create an account'));

      fireEvent.change(screen.getByPlaceholderText('Your name'), { target: { value: 'Sarah Jenkins' } });
      fireEvent.change(screen.getByPlaceholderText('you@example.com'), { target: { value: 'sarah.jenkins@example.com' } });
      fireEvent.change(screen.getByPlaceholderText('••••••••'), { target: { value: 'NewPassword123!' } });

      fireEvent.click(screen.getByRole('button', { name: /^Create account$/i }));

      await waitFor(() => {
        expect(mockSignUp).toHaveBeenCalledWith({
          email: 'sarah.jenkins@example.com',
          password: 'NewPassword123!',
          options: expect.objectContaining({
            data: { full_name: 'Sarah Jenkins' },
          }),
        });
        expect(mockToast).toHaveBeenCalledWith(
          expect.objectContaining({
            title: 'Account created!',
            description: 'Check your email to verify.',
          })
        );
      });
    });

    it('handles Forgot Password request for existing users', async () => {
      mockResetPasswordForEmail.mockResolvedValueOnce({ data: {}, error: null });

      render(
        <MemoryRouter>
          <MobileLoginLayout />
        </MemoryRouter>
      );

      fireEvent.click(screen.getByText('Use email'));

      fireEvent.change(screen.getByPlaceholderText('you@example.com'), { target: { value: 'forgot.pass@example.com' } });
      fireEvent.click(screen.getByText('Forgot password?'));

      await waitFor(() => {
        expect(mockResetPasswordForEmail).toHaveBeenCalledWith(
          'forgot.pass@example.com',
          expect.objectContaining({
            redirectTo: expect.stringContaining('/reset-password'),
          })
        );
        expect(mockToast).toHaveBeenCalledWith(
          expect.objectContaining({
            title: 'Reset link sent',
          })
        );
      });
    });

    it('triggers Google login when clicking Continue with Google button', () => {
      render(
        <MemoryRouter>
          <MobileLoginLayout />
        </MemoryRouter>
      );

      fireEvent.click(screen.getByText('Continue with Google'));
      expect(mockSignInWithGoogle).toHaveBeenCalledTimes(1);
    });
  });
});
