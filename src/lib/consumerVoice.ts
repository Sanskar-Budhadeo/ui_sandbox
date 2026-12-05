export const VOICE_LANGUAGES = [
  ['en-IN', 'English'], ['hi-IN', 'Hindi'], ['mr-IN', 'Marathi'], ['gu-IN', 'Gujarati'],
  ['ta-IN', 'Tamil'], ['te-IN', 'Telugu'], ['kn-IN', 'Kannada'], ['bn-IN', 'Bengali'],
  ['ml-IN', 'Malayalam'], ['pa-IN', 'Punjabi'], ['od-IN', 'Odia'],
] as const;
export function consumerVoiceLanguage(code: string) {
  const short = code.split('-')[0];
  return VOICE_LANGUAGES.find(([value]) => value.startsWith(`${short}-`))?.[0] || 'en-IN';
}
export function reportVoiceSummary(category: 'skin' | 'hair', analysis: Record<string, any>) {
  const parts = [category === 'skin' ? 'Skin health report.' : 'Hair health report.'];
  if (typeof analysis.overall_health_score === 'number') parts.push(`Overall health score: ${analysis.overall_health_score} out of 100.`);
  const type = category === 'skin' ? analysis.skin_type : analysis.hair_type;
  if (typeof type === 'string') parts.push(`${category} type: ${type}.`);
  if (typeof analysis.summary === 'string') parts.push(analysis.summary);
  const tips = category === 'skin' ? analysis.skin_concerns?.map((c: any) => c.concern) : analysis.care_tips;
  if (Array.isArray(tips)) parts.push(...tips.filter((t: unknown) => typeof t === 'string').slice(0, 3));
  parts.push('This report is for information only. Consult your doctor for diagnosis and treatment.');
  return parts.join(' ').slice(0, 1500);
}