// Pages skipped from render smoke (hardware/native/three.js/heavy deps).
// Pattern matched as substring on absolute file path.
export const RENDER_SKIP_PATTERNS: RegExp[] = [
  /dermatoscope\/pages\/DermatoscopeScanPage/,
  /pages\/DoctorScan(?:Selection|Session)?\.tsx$/,
  /pages\/DoctorSessionScan/,
  /VoiceCaseSheet/i,
  /ThreeD|three-d|3d-/i,
  /digital-twin/i,
  /KioskRoutes|kiosk\/pages/,
  /gp\/pages\/GPScanPage/,
];

export function shouldSkip(file: string): boolean {
  return RENDER_SKIP_PATTERNS.some((re) => re.test(file));
}
