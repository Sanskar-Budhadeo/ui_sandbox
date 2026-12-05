import { describe, expect, it, vi, beforeEach } from 'vitest';
import { sendBookingConfirmation } from '@/lib/booking/sendBookingConfirmation';
import { supabase } from '@/integrations/supabase/client';

vi.mock('@/integrations/supabase/client', () => {
  return {
    supabase: {
      from: vi.fn(),
      functions: {
        invoke: vi.fn().mockResolvedValue({ data: { success: true }, error: null }),
      },
    },
  };
});

describe('past appointment notifications & WhatsApp suppression', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('skips WhatsApp confirmation and questionnaires when all appointments are in the past', async () => {
    const pastDate = new Date(Date.now() - 3600_000).toISOString(); // 1 hour ago
    (supabase.from as any).mockReturnValue({
      select: vi.fn().mockReturnValue({
        in: vi.fn().mockResolvedValue({
          data: [{ id: 'appt-1', appointment_date: pastDate }],
          error: null,
        }),
      }),
    });

    await sendBookingConfirmation(['appt-1']);

    expect(supabase.functions.invoke).not.toHaveBeenCalled();
  });

  it('sends WhatsApp confirmation when appointments are in the future', async () => {
    const futureDate = new Date(Date.now() + 86400_000).toISOString(); // tomorrow
    (supabase.from as any).mockReturnValue({
      select: vi.fn().mockReturnValue({
        in: vi.fn().mockResolvedValue({
          data: [{ id: 'appt-2', appointment_date: futureDate }],
          error: null,
        }),
      }),
    });

    await sendBookingConfirmation(['appt-2']);

    expect(supabase.functions.invoke).toHaveBeenCalledWith('send-appointment-confirmation', {
      body: { appointment_ids: ['appt-2'] },
    });
  });

  it('filters out past appointments from a mixed list and only sends for future ones', async () => {
    const pastDate = new Date(Date.now() - 3600_000).toISOString();
    const futureDate = new Date(Date.now() + 86400_000).toISOString();
    (supabase.from as any).mockReturnValue({
      select: vi.fn().mockReturnValue({
        in: vi.fn().mockResolvedValue({
          data: [
            { id: 'appt-past', appointment_date: pastDate },
            { id: 'appt-future', appointment_date: futureDate },
          ],
          error: null,
        }),
      }),
    });

    await sendBookingConfirmation(['appt-past', 'appt-future']);

    expect(supabase.functions.invoke).toHaveBeenCalledWith('send-appointment-confirmation', {
      body: { appointment_ids: ['appt-future'] },
    });
    expect(supabase.functions.invoke).toHaveBeenCalledWith('send-questionnaire-whatsapp', {
      body: { appointment_id: 'appt-future' },
    });
  });
});

