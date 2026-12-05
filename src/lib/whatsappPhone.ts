export function whatsappPhone(phone: string | null | undefined) {
  const digits = phone?.replace(/\D/g, '');
  return digits ? `+${digits}` : '';
}