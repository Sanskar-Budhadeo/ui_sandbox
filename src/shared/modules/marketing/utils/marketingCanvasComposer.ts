/**
 * Professional Canvas Composer for Medical Marketing Posts
 * Generates high-resolution, uncompressed before/after transformation graphics
 * adhering to clinical aesthetic standards across 4 customizable layout templates.
 */

export interface ComposeOptions {
  beforeImageUrl: string;
  afterImageUrl: string;
  clinicName?: string;
  logoUrl?: string | null;
  layoutTemplate?: 'classic' | 'stacked' | 'diagonal' | 'minimal' | string;
  outputFormat?: 'post' | 'story';
}

export interface ComposeResult {
  blob: Blob;
  dataUrl: string;
  width: number;
  height: number;
}

/**
 * Robust image loader that avoids canvas tainting by fetching as Blob when possible.
 */
export async function loadSafeImage(url: string): Promise<HTMLImageElement> {
  return new Promise(async (resolve, reject) => {
    if (!url) {
      return reject(new Error('Empty image URL provided'));
    }

    // 1. Data URLs and Blob URLs can be directly loaded without CORS issues
    if (url.startsWith('data:') || url.startsWith('blob:')) {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = () => reject(new Error('Failed to load image from data/blob URL'));
      img.src = url;
      return;
    }

    // 2. Fetch as blob to generate a local same-origin object URL (prevents canvas tainting)
    try {
      const response = await fetch(url, { mode: 'cors' });
      if (response.ok) {
        const blob = await response.blob();
        const objectUrl = URL.createObjectURL(blob);
        const img = new Image();
        img.onload = () => {
          resolve(img);
        };
        img.onerror = () => {
          URL.revokeObjectURL(objectUrl);
          fallbackDirectLoad();
        };
        img.src = objectUrl;
        return;
      }
    } catch {
      // Fetch failed or blocked by strict CORS, fallback to direct <img> loading
    }

    // 3. Direct image loading with crossOrigin
    fallbackDirectLoad();

    function fallbackDirectLoad() {
      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.onload = () => resolve(img);
      img.onerror = () => {
        // 4. Last-ditch attempt without crossOrigin
        const lastImg = new Image();
        lastImg.onload = () => resolve(lastImg);
        lastImg.onerror = () => reject(new Error(`Failed to load image from URL: ${url}`));
        lastImg.src = url;
      };
      img.src = url;
    }
  });
}

/**
 * Draws an image with 'cover' aspect-ratio sizing (centered, non-distorting crop).
 */
export function drawImageCover(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  x: number,
  y: number,
  w: number,
  h: number,
  radius = 0
) {
  ctx.save();
  if (radius > 0) {
    ctx.beginPath();
    if (typeof (ctx as any).roundRect === 'function') {
      (ctx as any).roundRect(x, y, w, h, radius);
    } else {
      ctx.rect(x, y, w, h);
    }
    ctx.clip();
  }

  const nw = img.naturalWidth || img.width || 1;
  const nh = img.naturalHeight || img.height || 1;
  const imgRatio = nw / nh;
  const targetRatio = w / h;

  let sWidth = nw;
  let sHeight = nh;
  let sx = 0;
  let sy = 0;

  if (imgRatio > targetRatio) {
    sWidth = nh * targetRatio;
    sx = (nw - sWidth) / 2;
  } else {
    sHeight = nw / targetRatio;
    sy = (nh - sHeight) / 2;
  }

  ctx.drawImage(img, sx, sy, sWidth, sHeight, x, y, w, h);
  ctx.restore();
}

/**
 * Renders a high-contrast pill badge with drop shadow and border.
 */
export function drawPillBadge(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  bgColor: string,
  textColor = '#ffffff'
) {
  ctx.save();
  ctx.font = 'bold 22px Inter, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
  const paddingX = 22;
  const textMetrics = ctx.measureText(text);
  const width = textMetrics.width + paddingX * 2;
  const height = 44;
  const radius = 22;

  // Soft badge shadow
  ctx.shadowColor = 'rgba(0, 0, 0, 0.35)';
  ctx.shadowBlur = 10;
  ctx.shadowOffsetY = 4;

  ctx.fillStyle = bgColor;
  ctx.beginPath();
  if (typeof (ctx as any).roundRect === 'function') {
    (ctx as any).roundRect(x, y, width, height, radius);
  } else {
    ctx.rect(x, y, width, height);
  }
  ctx.fill();

  // Reset shadow for crisp border and text
  ctx.shadowColor = 'transparent';
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.4)';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  ctx.fillStyle = textColor;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, x + width / 2, y + height / 2 + 1);
  ctx.restore();
}

/**
 * Renders clinic branding footer bar with logo, clinic name, and clinical tagline.
 */
export function drawBrandingFooter(
  ctx: CanvasRenderingContext2D,
  clinicName: string,
  logoImg: HTMLImageElement | null,
  width: number,
  height: number,
  footerHeight: number
) {
  const footerY = height - footerHeight;

  ctx.save();
  // Clean white footer card
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, footerY, width, footerHeight);

  // Subtle separator line
  ctx.strokeStyle = '#e2e8f0';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(0, footerY);
  ctx.lineTo(width, footerY);
  ctx.stroke();

  const displayName = (clinicName || 'MEDICAL AESTHETICS CLINIC').toUpperCase();

  if (logoImg) {
    const maxLogoH = footerHeight - 36;
    const maxLogoW = 160;
    const nw = logoImg.naturalWidth || logoImg.width || 1;
    const nh = logoImg.naturalHeight || logoImg.height || 1;
    const logoRatio = nw / nh;

    let logoW = maxLogoH * logoRatio;
    let logoH = maxLogoH;
    if (logoW > maxLogoW) {
      logoW = maxLogoW;
      logoH = maxLogoW / logoRatio;
    }

    ctx.font = 'bold 26px Inter, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
    const textWidth = ctx.measureText(displayName).width;
    const gap = 24;
    const totalContentWidth = logoW + gap + textWidth;
    const startX = Math.max(40, (width - totalContentWidth) / 2);

    const logoY = footerY + (footerHeight - logoH) / 2;
    ctx.drawImage(logoImg, startX, logoY, logoW, logoH);

    ctx.fillStyle = '#0f172a';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(displayName, startX + logoW + gap, footerY + footerHeight / 2 - 12);

    ctx.font = '600 14px Inter, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
    ctx.fillStyle = '#64748b';
    ctx.fillText('VERIFIED CLINICAL RESULTS', startX + logoW + gap, footerY + footerHeight / 2 + 16);
  } else {
    ctx.fillStyle = '#0f172a';
    ctx.font = 'bold 28px Inter, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(displayName, width / 2, footerY + footerHeight / 2 - 12);

    ctx.font = '600 15px Inter, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
    ctx.fillStyle = '#64748b';
    ctx.fillText('VERIFIED CLINICAL TRANSFORMATION • BEFORE & AFTER', width / 2, footerY + footerHeight / 2 + 16);
  }

  ctx.restore();
}

/**
 * Main composer: generates high-definition image on canvas according to chosen template & format.
 */
export async function composeMarketingPost(options: ComposeOptions): Promise<ComposeResult> {
  const {
    beforeImageUrl,
    afterImageUrl,
    clinicName = 'Medical Aesthetics',
    logoUrl = null,
    layoutTemplate = 'classic',
    outputFormat = 'post'
  } = options;

  const width = 1080;
  const height = outputFormat === 'story' ? 1920 : 1080;
  const footerHeight = outputFormat === 'story' ? 170 : 130;
  const topPadding = outputFormat === 'story' ? 80 : 36;
  const sidePadding = 36;

  // Load all images in parallel
  const [beforeImg, afterImg, logoImg] = await Promise.all([
    loadSafeImage(beforeImageUrl),
    loadSafeImage(afterImageUrl),
    logoUrl ? loadSafeImage(logoUrl).catch(() => null) : Promise.resolve(null)
  ]);

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Canvas 2D context is not supported in this environment');
  }

  // Base canvas background
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, width, height);

  const availableHeight = height - topPadding - footerHeight;

  switch (layoutTemplate) {
    case 'stacked': {
      // Template 2: Stacked Vertical (BEFORE on top, AFTER on bottom)
      const gap = 16;
      const cardWidth = width - sidePadding * 2;
      const cardHeight = Math.floor((availableHeight - gap) / 2);

      const topY = topPadding;
      const bottomY = topPadding + cardHeight + gap;

      // Top image (BEFORE)
      drawImageCover(ctx, beforeImg, sidePadding, topY, cardWidth, cardHeight, 16);
      drawPillBadge(ctx, 'BEFORE', sidePadding + 24, topY + 24, '#0f172a');

      // Horizontal separator line
      ctx.strokeStyle = '#e2e8f0';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(sidePadding + 16, topY + cardHeight + gap / 2);
      ctx.lineTo(width - sidePadding - 16, topY + cardHeight + gap / 2);
      ctx.stroke();

      // Bottom image (AFTER)
      drawImageCover(ctx, afterImg, sidePadding, bottomY, cardWidth, cardHeight, 16);
      drawPillBadge(ctx, 'AFTER', sidePadding + 24, bottomY + 24, '#059669');

      break;
    }

    case 'diagonal': {
      // Template 3: Diagonal Split
      const cardWidth = width - sidePadding * 2;
      const cardHeight = availableHeight;
      const cx = sidePadding;
      const cy = topPadding;

      ctx.save();
      // Outer rounded clipping container
      ctx.beginPath();
      if (typeof (ctx as any).roundRect === 'function') {
        (ctx as any).roundRect(cx, cy, cardWidth, cardHeight, 20);
      } else {
        ctx.rect(cx, cy, cardWidth, cardHeight);
      }
      ctx.clip();

      // Region 1: Top-left triangle (BEFORE)
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.lineTo(cx + cardWidth, cy);
      ctx.lineTo(cx, cy + cardHeight);
      ctx.closePath();
      ctx.clip();
      drawImageCover(ctx, beforeImg, cx, cy, cardWidth, cardHeight, 0);
      ctx.restore();

      // Region 2: Bottom-right triangle (AFTER)
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(cx + cardWidth, cy);
      ctx.lineTo(cx + cardWidth, cy + cardHeight);
      ctx.lineTo(cx, cy + cardHeight);
      ctx.closePath();
      ctx.clip();
      drawImageCover(ctx, afterImg, cx, cy, cardWidth, cardHeight, 0);
      ctx.restore();

      // Dividing diagonal line with subtle shadow
      ctx.save();
      ctx.shadowColor = 'rgba(0, 0, 0, 0.4)';
      ctx.shadowBlur = 12;
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.moveTo(cx + cardWidth, cy);
      ctx.lineTo(cx, cy + cardHeight);
      ctx.stroke();
      ctx.restore();

      ctx.restore(); // restore outer clip

      // Badges
      drawPillBadge(ctx, 'BEFORE', cx + 24, cy + 24, '#0f172a');
      drawPillBadge(ctx, 'AFTER', cx + cardWidth - 175, cy + cardHeight - 68, '#059669');

      break;
    }

    case 'minimal': {
      // Template 4: Minimal with Border (Luxury framed gallery aesthetic)
      ctx.fillStyle = '#f8fafc';
      ctx.fillRect(0, 0, width, height);

      if (outputFormat === 'story') {
        // Stacked framed cards for story format
        const gap = 24;
        const cardWidth = width - sidePadding * 2;
        const cardHeight = Math.floor((availableHeight - gap) / 2);

        const topY = topPadding;
        const bottomY = topPadding + cardHeight + gap;

        // Card 1: Before
        renderMinimalCard(ctx, beforeImg, 'BEFORE', sidePadding, topY, cardWidth, cardHeight);
        // Card 2: After
        renderMinimalCard(ctx, afterImg, 'AFTER', sidePadding, bottomY, cardWidth, cardHeight);
      } else {
        // Side-by-side framed cards for square post
        const gap = 20;
        const cardWidth = Math.floor((width - sidePadding * 2 - gap) / 2);
        const cardHeight = availableHeight;

        // Left card: Before
        renderMinimalCard(ctx, beforeImg, 'BEFORE', sidePadding, topPadding, cardWidth, cardHeight);
        // Right card: After
        renderMinimalCard(ctx, afterImg, 'AFTER', sidePadding + cardWidth + gap, topPadding, cardWidth, cardHeight);
      }

      break;
    }

    case 'classic':
    default: {
      // Template 1: Classic Side-by-Side (Default)
      const gap = 16;
      const cardWidth = Math.floor((width - sidePadding * 2 - gap) / 2);
      const cardHeight = availableHeight;

      const leftX = sidePadding;
      const rightX = sidePadding + cardWidth + gap;

      // Left column: BEFORE
      drawImageCover(ctx, beforeImg, leftX, topPadding, cardWidth, cardHeight, 16);
      drawPillBadge(ctx, 'BEFORE', leftX + 24, topPadding + 24, '#0f172a');

      // Center divider line
      const dividerX = leftX + cardWidth + gap / 2;
      ctx.strokeStyle = '#e2e8f0';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(dividerX, topPadding + 16);
      ctx.lineTo(dividerX, topPadding + cardHeight - 16);
      ctx.stroke();

      // Right column: AFTER
      drawImageCover(ctx, afterImg, rightX, topPadding, cardWidth, cardHeight, 16);
      drawPillBadge(ctx, 'AFTER', rightX + 24, topPadding + 24, '#059669');

      break;
    }
  }

  // Draw branding footer
  drawBrandingFooter(ctx, clinicName, logoImg, width, height, footerHeight);

  // Export to Blob and Data URL
  return new Promise((resolve, reject) => {
    try {
      const dataUrl = canvas.toDataURL('image/jpeg', 0.95);
      canvas.toBlob(
        (blob) => {
          if (!blob) {
            return reject(new Error('Canvas export to blob failed'));
          }
          resolve({
            blob,
            dataUrl,
            width,
            height
          });
        },
        'image/jpeg',
        0.95
      );
    } catch (exportErr) {
      reject(exportErr);
    }
  });
}

/**
 * Helper to render minimal card with border, subtle shadow and spaced typography.
 */
function renderMinimalCard(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  label: string,
  x: number,
  y: number,
  w: number,
  h: number
) {
  ctx.save();

  // White card background with soft shadow
  ctx.shadowColor = 'rgba(15, 23, 42, 0.08)';
  ctx.shadowBlur = 18;
  ctx.shadowOffsetY = 6;
  ctx.fillStyle = '#ffffff';

  ctx.beginPath();
  if (typeof (ctx as any).roundRect === 'function') {
    (ctx as any).roundRect(x, y, w, h, 16);
  } else {
    ctx.rect(x, y, w, h);
  }
  ctx.fill();

  // Reset shadow for border
  ctx.shadowColor = 'transparent';
  ctx.strokeStyle = '#e2e8f0';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  // Card header label
  const headerH = 50;
  ctx.fillStyle = '#334155';
  ctx.font = 'bold 18px Inter, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, x + w / 2, y + headerH / 2);

  // Inner image inset
  const inset = 16;
  const imgY = y + headerH;
  const imgH = h - headerH - inset;
  const imgW = w - inset * 2;
  const imgX = x + inset;

  drawImageCover(ctx, img, imgX, imgY, imgW, imgH, 10);

  ctx.restore();
}
