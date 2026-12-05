interface ReferralTextParams {
  gpName: string;
  gpLicense: string;
  gpPhone: string;
  patientName: string;
  referralDate: string;
  specialty: string;
  notes: string;
  externalDoctorName: string;
}

export const ReferralDocumentGenerator = {
  generateText: (params: ReferralTextParams): string => {
    const lines = [
      `📋 MEDIKNO REFERRAL`,
      `━━━━━━━━━━━━━━━━━━`,
      ``,
      `From: Dr. ${params.gpName}`,
      params.gpLicense ? `License: ${params.gpLicense}` : '',
      params.gpPhone ? `Contact: ${params.gpPhone}` : '',
      ``,
      `To: Dr. ${params.externalDoctorName}`,
      params.specialty ? `Specialty: ${params.specialty}` : '',
      ``,
      `Patient: ${params.patientName}`,
      `Date: ${params.referralDate}`,
      ``,
      `━━━━━━━━━━━━━━━━━━`,
      `CLINICAL NOTES:`,
      params.notes || 'No additional notes.',
      ``,
      `━━━━━━━━━━━━━━━━━━`,
      `This referral was generated via Medikno - AI-powered dermatology platform.`,
      `example.com`,
    ];

    return lines.filter(l => l !== undefined).join('\n');
  },
};
