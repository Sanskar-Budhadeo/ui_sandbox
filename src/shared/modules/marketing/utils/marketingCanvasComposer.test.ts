import { describe, it, expect, vi, beforeEach } from 'vitest';
import {
  drawImageCover,
  drawPillBadge,
  drawBrandingFooter,
  composeMarketingPost,
} from './marketingCanvasComposer';

describe('marketingCanvasComposer unit tests', () => {
  let mockCtx: any;

  beforeEach(() => {
    mockCtx = {
      save: vi.fn(),
      restore: vi.fn(),
      beginPath: vi.fn(),
      closePath: vi.fn(),
      clip: vi.fn(),
      rect: vi.fn(),
      roundRect: vi.fn(),
      fill: vi.fn(),
      stroke: vi.fn(),
      moveTo: vi.fn(),
      lineTo: vi.fn(),
      fillRect: vi.fn(),
      drawImage: vi.fn(),
      fillText: vi.fn(),
      measureText: vi.fn(() => ({ width: 80 })),
      fillStyle: '',
      strokeStyle: '',
      lineWidth: 1,
      font: '',
      textAlign: '',
      textBaseline: '',
      shadowColor: '',
      shadowBlur: 0,
      shadowOffsetY: 0,
    };
  });

  it('drawImageCover correctly computes crop coordinates without distortion', () => {
    const mockImg = {
      naturalWidth: 800,
      naturalHeight: 600,
      width: 800,
      height: 600,
    } as HTMLImageElement;

    drawImageCover(mockCtx, mockImg, 40, 40, 400, 400, 16);

    expect(mockCtx.save).toHaveBeenCalled();
    expect(mockCtx.drawImage).toHaveBeenCalled();
    expect(mockCtx.restore).toHaveBeenCalled();

    // Verify drawImage was called with centered crop values
    const [img, sx, sy, sWidth, sHeight, dx, dy, dWidth, dHeight] = mockCtx.drawImage.mock.calls[0];
    expect(img).toBe(mockImg);
    expect(dx).toBe(40);
    expect(dy).toBe(40);
    expect(dWidth).toBe(400);
    expect(dHeight).toBe(400);
    expect(sWidth).toBe(600); // 1:1 square crop from 800x600 -> sWidth=600, sx=100
    expect(sHeight).toBe(600);
    expect(sx).toBe(100);
    expect(sy).toBe(0);
  });

  it('drawPillBadge renders badges with contrast and shadow', () => {
    drawPillBadge(mockCtx, 'BEFORE', 50, 50, '#0f172a', '#ffffff');

    expect(mockCtx.save).toHaveBeenCalled();
    expect(mockCtx.fillStyle).toBe('#ffffff'); // final text color
    expect(mockCtx.fillText).toHaveBeenCalledWith('BEFORE', expect.any(Number), expect.any(Number));
    expect(mockCtx.restore).toHaveBeenCalled();
  });

  it('drawBrandingFooter renders clinic name and verified clinical banner', () => {
    drawBrandingFooter(mockCtx, 'Apex Aesthetics Clinic', null, 1080, 1080, 130);

    expect(mockCtx.save).toHaveBeenCalled();
    expect(mockCtx.fillRect).toHaveBeenCalledWith(0, 950, 1080, 130);
    expect(mockCtx.fillText).toHaveBeenCalledWith('APEX AESTHETICS CLINIC', 540, expect.any(Number));
    expect(mockCtx.fillText).toHaveBeenCalledWith(
      expect.stringContaining('VERIFIED CLINICAL TRANSFORMATION'),
      540,
      expect.any(Number)
    );
    expect(mockCtx.restore).toHaveBeenCalled();
  });

  it('composeMarketingPost supports all 4 templates with mocked canvas', async () => {
    // Mock HTMLCanvasElement
    const originalGetContext = HTMLCanvasElement.prototype.getContext;
    const originalToDataURL = HTMLCanvasElement.prototype.toDataURL;
    const originalToBlob = HTMLCanvasElement.prototype.toBlob;
    const originalImage = window.Image;

    HTMLCanvasElement.prototype.getContext = vi.fn(() => mockCtx) as any;
    HTMLCanvasElement.prototype.toDataURL = vi.fn(() => 'data:image/jpeg;base64,mockPostData');
    HTMLCanvasElement.prototype.toBlob = vi.fn((cb: any) => {
      cb(new Blob(['mock-image-bytes'], { type: 'image/jpeg' }));
    }) as any;

    // Mock Image so onload is called synchronously in jsdom
    class MockImage {
      naturalWidth = 800;
      naturalHeight = 600;
      width = 800;
      height = 600;
      crossOrigin = '';
      onload: (() => void) | null = null;
      onerror: (() => void) | null = null;
      private _src = '';
      set src(val: string) {
        this._src = val;
        setTimeout(() => {
          if (this.onload) this.onload();
        }, 10);
      }
      get src() {
        return this._src;
      }
    }
    (window as any).Image = MockImage;

    const templates = ['classic', 'stacked', 'diagonal', 'minimal'];

    for (const template of templates) {
      const result = await composeMarketingPost({
        beforeImageUrl: 'data:image/jpeg;base64,beforeData',
        afterImageUrl: 'data:image/jpeg;base64,afterData',
        clinicName: 'Medikno Test Clinic',
        layoutTemplate: template,
        outputFormat: 'post',
      });

      expect(result).toBeDefined();
      expect(result.width).toBe(1080);
      expect(result.height).toBe(1080);
      expect(result.dataUrl).toContain('data:image/jpeg');
      expect(result.blob).toBeInstanceOf(Blob);
    }

    // Also verify Story format (1080x1920)
    const storyResult = await composeMarketingPost({
      beforeImageUrl: 'data:image/jpeg;base64,beforeData',
      afterImageUrl: 'data:image/jpeg;base64,afterData',
      clinicName: 'Medikno Test Clinic',
      layoutTemplate: 'stacked',
      outputFormat: 'story',
    });

    expect(storyResult.height).toBe(1920);

    // Restore prototypes
    HTMLCanvasElement.prototype.getContext = originalGetContext;
    HTMLCanvasElement.prototype.toDataURL = originalToDataURL;
    HTMLCanvasElement.prototype.toBlob = originalToBlob;
    window.Image = originalImage;
  });
});
