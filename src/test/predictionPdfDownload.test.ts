import { beforeEach, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({ save: vi.fn(), share: vi.fn(), blob: new Blob(['pdf'], { type: 'application/pdf' }) }));
vi.mock('@/lib/reports/savePdfFile', () => ({
  savePdfBlob: mocks.save,
  sharePdfBlob: mocks.share,
  describePdfSave: () => 'Prediction report downloaded',
}));
vi.mock('@/lib/reports/pdf/bilingual', () => ({ withBilingual: async () => ({ blob: () => mocks.blob }) }));
vi.mock('@/lib/reportLanguage', () => ({ getReportLanguage: () => 'en' }));
vi.mock('@/utils/pdfGenerator', () => ({ generateFilename: () => 'Patient_Prediction.pdf' }));
import { generatePredictionReportPdf } from '@/lib/reports/generatePredictionReportPdf';

beforeEach(() => vi.clearAllMocks());
const args = { scan: { id: 'scan' }, images: [], patient: { full_name: 'Patient' }, clinic: {} };

it('downloads the generated PDF instead of opening the share sheet', async () => {
  mocks.save.mockResolvedValue({ ok: true, where: 'browser' });
  await generatePredictionReportPdf(args);
  expect(mocks.save).toHaveBeenCalledWith(mocks.blob, 'Patient_Prediction.pdf');
  expect(mocks.share).not.toHaveBeenCalled();
});

it('rejects a failed device save instead of reporting success', async () => {
  mocks.save.mockResolvedValue({ ok: false, error: 'Device storage unavailable' });
  await expect(generatePredictionReportPdf(args)).rejects.toThrow('Device storage unavailable');
});