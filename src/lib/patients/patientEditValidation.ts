import { normalizePhone, validatePhone } from '@/lib/phone';
import { patientContactEmail } from './patientContactEmail';

export function patientEditError(name: string, phone: string, email: string): string | null {
  if (!name.trim()) return 'Patient name is required';
  if (phone.trim() && !validatePhone(phone).valid) return 'Enter a valid phone number with country code';
  if (email.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) return 'Enter a valid email address';
  if (!normalizePhone(phone) && !patientContactEmail(email)) return 'Either email or phone number is required';
  return null;
}