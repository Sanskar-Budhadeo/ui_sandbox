import { supabase } from '@/integrations/supabase/client';

interface SendSMSOptions {
  to: string;
  message: string;
  templateId?: string;
}

interface SMSResult {
  success: boolean;
  provider?: string;
  result?: any;
  error?: string;
}

/**
 * Send SMS using the configured SMS provider (Twilio, MSG91, etc.)
 */
export async function sendSMS({ to, message, templateId }: SendSMSOptions): Promise<SMSResult> {
  try {
    const { data, error } = await supabase.functions.invoke('send-sms', {
      body: {
        to,
        message,
        template_id: templateId,
      },
    });

    if (error) {
      console.error('SMS sending error:', error);
      return { success: false, error: error.message };
    }

    return data as SMSResult;
  } catch (error) {
    console.error('SMS sending exception:', error);
    return { 
      success: false, 
      error: error instanceof Error ? error.message : 'Failed to send SMS'
    };
  }
}

/**
 * Send OTP via SMS
 */
export async function sendOTP(phone: string, otp: string): Promise<SMSResult> {
  return sendSMS({
    to: phone,
    message: `Your Medikno verification code is: ${otp}. Valid for 10 minutes.`,
  });
}

/**
 * Send appointment reminder via SMS
 */
export async function sendAppointmentReminder(
  phone: string,
  patientName: string,
  appointmentDate: string,
  doctorName: string,
  clinicName: string
): Promise<SMSResult> {
  return sendSMS({
    to: phone,
    message: `Dear ${patientName}, this is a reminder for your appointment with Dr. ${doctorName} at ${clinicName} on ${appointmentDate}. Please arrive 15 minutes early.`,
  });
}

/**
 * Send token notification via SMS
 */
export async function sendTokenNotification(
  phone: string,
  tokenNumber: string | number,
  clinicName: string
): Promise<SMSResult> {
  return sendSMS({
    to: phone,
    message: `Your token number ${tokenNumber} is now being called at ${clinicName}. Please proceed to the consultation room.`,
  });
}
