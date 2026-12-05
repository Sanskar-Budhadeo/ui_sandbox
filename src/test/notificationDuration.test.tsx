import React from 'react';
import { render } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

const settings = vi.hoisted(() => ({ sonner: vi.fn(), provider: vi.fn() }));
vi.mock('next-themes', () => ({ useTheme: () => ({ theme: 'light' }) }));
vi.mock('sonner', () => ({ Toaster: (props: unknown) => { settings.sonner(props); return null; } }));
vi.mock('@/hooks/use-toast', () => ({ useToast: () => ({ toasts: [] }) }));
vi.mock('@/components/ui/toast', () => ({
  ToastProvider: (props: { children: React.ReactNode }) => { settings.provider(props); return <>{props.children}</>; },
  Toast: () => null, ToastClose: () => null, ToastDescription: () => null,
  ToastTitle: () => null, ToastViewport: () => null,
}));
import { Toaster as SonnerToaster } from '@/components/ui/sonner';
import { Toaster } from '@/components/ui/toaster';

describe('notification dismissal timing', () => {
  it('uses 1.5 seconds for both notification systems', () => {
    render(<><SonnerToaster /><Toaster /></>);
    expect(settings.sonner.mock.lastCall?.[0].duration).toBe(1500);
    expect(settings.sonner.mock.lastCall?.[0].toastOptions.duration).toBe(1500);
    expect(settings.provider.mock.lastCall?.[0].duration).toBe(1500);
  });
});