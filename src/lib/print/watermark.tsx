/**
 * Watermark Print & PDF Engine (Phase 7)
 * Single reusable utility for browser print, print preview, and PDF export.
 *
 * Rules:
 * - Scope gating across all 8 document types:
 *   'invoices', 'prescriptions', 'consents', 'patient_intake_forms',
 *   'diagnostic_reports', 'dermatoscope_reports', 'hair_trichoscopy_reports', 'case_sheets'.
 * - Subtle 45-degree diagonal repeating pattern.
 * - Opacity strictly clamped between 4% and 12% (default 7%).
 * - Monochrome/grayscale filter for logos preserving aspect ratio (object-fit: contain, never stretched).
 * - Safe z-index and pointer-events: none to prevent blocking interactions.
 * - Single-layer rendering to prevent duplicate watermark layers.
 */
import React from 'react';
import type { DocumentWatermarkSettings, DocumentWatermarkTypes } from '@/hooks/useClinicWatermarkSettings';

export type WatermarkDocScope = keyof DocumentWatermarkTypes;

export interface WatermarkRenderOptions {
  clinicLogoUrl?: string | null;
  clinicName?: string | null;
  customText?: string | null;
  customImageUrl?: string | null;
  className?: string;
}

/** Check whether watermark should be rendered for the specified document scope */
export function isWatermarkActiveForScope(
  settings: DocumentWatermarkSettings | null | undefined,
  scope: WatermarkDocScope
): boolean {
  if (!settings || settings.enabled !== true) return false;
  return settings.document_types?.[scope] === true;
}

/** Clamp opacity to required 4%–12% range and return as 0.04–0.12 decimal */
export function resolveWatermarkOpacity(opacity?: number | null): number {
  const op = typeof opacity === 'number' && Number.isFinite(opacity) ? opacity : 7;
  const clamped = Math.max(4, Math.min(12, Math.round(op)));
  return Math.round((clamped / 100) * 1000) / 1000;
}

/** Resolve the effective image URL (custom image or clinic logo) based on watermark source */
export function resolveWatermarkImage(
  settings: DocumentWatermarkSettings | null | undefined,
  options: WatermarkRenderOptions = {}
): string | null {
  if (settings?.source === 'custom_image') {
    return settings.custom_image_url || options.customImageUrl || null;
  }
  if (settings?.source === 'logo') {
    return options.clinicLogoUrl || settings.custom_image_url || null;
  }
  return null;
}

/** Generate an SVG data URI for repeating diagonal text watermark */
export function buildTextWatermarkSvgUri(text: string, opacity: number, angle = 45): string {
  const safeText = (text || 'CONFIDENTIAL')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .toUpperCase();

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="300" height="200" viewBox="0 0 300 200">
    <text x="50%" y="50%" text-anchor="middle" dominant-baseline="middle"
          transform="rotate(${angle}, 150, 100)"
          fill="#000000" fill-opacity="${opacity}"
          font-family="Inter, -apple-system, sans-serif" font-weight="700" font-size="20" letter-spacing="3">
      ${safeText}
    </text>
  </svg>`;

  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}

/** Generate an SVG data URI for repeating diagonal image (logo or custom image) watermark */
export function buildLogoWatermarkSvgUri(logoUrl: string, opacity: number, angle = 45): string {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="300" height="200" viewBox="0 0 300 200">
    <g transform="rotate(${angle}, 150, 100)" opacity="${opacity}">
      <image href="${logoUrl}" x="100" y="50" width="100" height="100" preserveAspectRatio="xMidYMid meet"
             style="filter: grayscale(100%);" />
    </g>
  </svg>`;

  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}

export const buildImageWatermarkSvgUri = buildLogoWatermarkSvgUri;

/** Generate an SVG data URI for single centered watermark (large emblem / centered text) */
export function buildCenteredWatermarkSvgUri(
  content: { isImage: boolean; value: string },
  opacity: number,
  angle = 45
): string {
  const safeText = (content.value || 'CONFIDENTIAL')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .toUpperCase();

  const inner = content.isImage
    ? `<image href="${content.value}" x="-150" y="-150" width="300" height="300" preserveAspectRatio="xMidYMid meet" style="filter: grayscale(100%);" />`
    : `<text x="0" y="0" text-anchor="middle" dominant-baseline="middle" fill="#000000" fill-opacity="${opacity}" font-family="Inter, -apple-system, sans-serif" font-weight="700" font-size="40" letter-spacing="4">${safeText}</text>`;

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="800" height="1100" viewBox="0 0 800 1100">
    <g transform="translate(400, 550) rotate(${angle})" opacity="${opacity}">
      ${inner}
    </g>
  </svg>`;

  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}

/** CSS snippet to inject watermark background into printable HTML / document styles */
export function getWatermarkCss(
  settings: DocumentWatermarkSettings | null | undefined,
  scope: WatermarkDocScope,
  options: WatermarkRenderOptions = {}
): string {
  if (!isWatermarkActiveForScope(settings, scope)) return '';

  const opacity = resolveWatermarkOpacity(settings?.opacity);
  const imageUrl = resolveWatermarkImage(settings, options);
  const isImage = !!imageUrl;
  const watermarkText = (settings?.custom_text?.trim() || options.customText?.trim() || options.clinicName?.trim() || 'CONFIDENTIAL');
  const angle = typeof settings?.angle === 'number' ? settings.angle : 45;
  const isCentered = settings?.layout_mode === 'centered';

  const bgUri = isCentered
    ? buildCenteredWatermarkSvgUri({ isImage, value: imageUrl || watermarkText }, opacity, angle)
    : isImage
    ? buildImageWatermarkSvgUri(imageUrl!, opacity, angle)
    : buildTextWatermarkSvgUri(watermarkText, opacity, angle);

  const repeatStyle = isCentered ? 'no-repeat' : 'repeat';
  const sizeStyle = isCentered ? 'background-size: contain !important;' : '';

  return `
    .doc-watermark-overlay {
      position: absolute !important;
      top: 0 !important;
      left: 0 !important;
      right: 0 !important;
      bottom: 0 !important;
      width: 100% !important;
      height: 100% !important;
      pointer-events: none !important;
      user-select: none !important;
      z-index: 10 !important;
      background-image: url("${bgUri}") !important;
      background-repeat: ${repeatStyle} !important;
      background-position: center !important;
      ${sizeStyle}
    }
    @media print {
      .doc-watermark-overlay {
        position: fixed !important;
        top: 0 !important;
        left: 0 !important;
        width: 100% !important;
        height: 100% !important;
        z-index: 10 !important;
        pointer-events: none !important;
        -webkit-print-color-adjust: exact !important;
        print-color-adjust: exact !important;
      }
    }
  `;
}

/** Build standalone HTML string for watermark overlay (used in server / offscreen PDF / raw HTML templates) */
export function buildWatermarkHtml(
  settings: DocumentWatermarkSettings | null | undefined,
  scope: WatermarkDocScope,
  options: WatermarkRenderOptions = {}
): string {
  if (!isWatermarkActiveForScope(settings, scope)) return '';

  const opacity = resolveWatermarkOpacity(settings?.opacity);
  const imageUrl = resolveWatermarkImage(settings, options);
  const isImage = !!imageUrl;
  const watermarkText = (settings?.custom_text?.trim() || options.customText?.trim() || options.clinicName?.trim() || 'CONFIDENTIAL');
  const angle = typeof settings?.angle === 'number' ? settings.angle : 45;
  const isCentered = settings?.layout_mode === 'centered';

  const bgUri = isCentered
    ? buildCenteredWatermarkSvgUri({ isImage, value: imageUrl || watermarkText }, opacity, angle)
    : isImage
    ? buildImageWatermarkSvgUri(imageUrl!, opacity, angle)
    : buildTextWatermarkSvgUri(watermarkText, opacity, angle);

  const safeText = watermarkText
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .toUpperCase();

  const repeatStyle = isCentered ? 'no-repeat' : 'repeat';
  const sizeStyle = isCentered ? 'background-size:contain;' : '';

  if (isCentered) {
    const centeredContent = isImage
      ? `<image href="${imageUrl}" x="-150" y="-150" width="300" height="300" preserveAspectRatio="xMidYMid meet" style="filter: grayscale(100%);" />`
      : `<text x="0" y="0" text-anchor="middle" dominant-baseline="middle" fill="#000000" fill-opacity="${opacity}" font-family="Inter, -apple-system, sans-serif" font-weight="700" font-size="36" letter-spacing="4">${safeText}</text>`;

    return `<div class="doc-watermark-overlay" data-watermark-layer="true" style="position:absolute;inset:0;width:100%;height:100%;pointer-events:none;user-select:none;z-index:10;overflow:hidden;-webkit-print-color-adjust:exact;print-color-adjust:exact;background-image:url('${bgUri}');background-repeat:${repeatStyle};background-position:center;${sizeStyle}">
      <svg width="100%" height="100%" viewBox="0 0 800 1100" preserveAspectRatio="xMidYMid meet" xmlns="http://www.w3.org/2000/svg" style="position:absolute;top:0;left:0;width:100%;height:100%;pointer-events:none;display:block;">
        <g transform="translate(400, 550) rotate(${angle})" opacity="${opacity}">
          ${centeredContent}
        </g>
      </svg>
    </div>`;
  }

  const patternContent = isImage
    ? `<g transform="rotate(${angle}, 150, 100)" opacity="${opacity}">
        <image href="${imageUrl}" x="100" y="50" width="100" height="100" preserveAspectRatio="xMidYMid meet" style="filter: grayscale(100%);" />
      </g>`
    : `<text x="50%" y="50%" text-anchor="middle" dominant-baseline="middle"
        transform="rotate(${angle}, 150, 100)"
        fill="#000000" fill-opacity="${opacity}"
        font-family="Inter, -apple-system, sans-serif" font-weight="700" font-size="20" letter-spacing="3">
        ${safeText}
      </text>`;

  return `<div class="doc-watermark-overlay" data-watermark-layer="true" style="position:absolute;inset:0;width:100%;height:100%;pointer-events:none;user-select:none;z-index:10;overflow:hidden;-webkit-print-color-adjust:exact;print-color-adjust:exact;background-image:url('${bgUri}');background-repeat:repeat;background-position:center;">
    <svg width="100%" height="100%" xmlns="http://www.w3.org/2000/svg" style="position:absolute;top:0;left:0;width:100%;height:100%;pointer-events:none;display:block;">
      <defs>
        <pattern id="wm-pattern-${scope}" width="300" height="200" patternUnits="userSpaceOnUse">
          ${patternContent}
        </pattern>
      </defs>
      <rect width="100%" height="100%" fill="url(#wm-pattern-${scope})" />
    </svg>
  </div>`;
}

/** React Component: Renders a single-layer watermark inside any container */
export const WatermarkLayer: React.FC<{
  settings?: DocumentWatermarkSettings | null;
  scope: WatermarkDocScope;
  clinicLogoUrl?: string | null;
  clinicName?: string | null;
  customText?: string | null;
  customImageUrl?: string | null;
  className?: string;
}> = ({ settings, scope, clinicLogoUrl, clinicName, customText, customImageUrl, className }) => {
  if (!isWatermarkActiveForScope(settings, scope)) return null;

  const opacity = resolveWatermarkOpacity(settings?.opacity);
  const imageUrl = resolveWatermarkImage(settings, { clinicLogoUrl, customImageUrl });
  const isImage = !!imageUrl;
  const watermarkText = (settings?.custom_text?.trim() || customText?.trim() || clinicName?.trim() || 'CONFIDENTIAL');
  const angle = typeof settings?.angle === 'number' ? settings.angle : 45;
  const isCentered = settings?.layout_mode === 'centered';

  const bgUri = isCentered
    ? buildCenteredWatermarkSvgUri({ isImage, value: imageUrl || watermarkText }, opacity, angle)
    : isImage
    ? buildImageWatermarkSvgUri(imageUrl!, opacity, angle)
    : buildTextWatermarkSvgUri(watermarkText, opacity, angle);

  const patternId = `wm-layer-${scope}`;
  const repeatStyle = isCentered ? 'no-repeat' : 'repeat';

  return (
    <div
      data-watermark-layer="true"
      className={`doc-watermark-overlay pointer-events-none select-none absolute inset-0 z-10 overflow-hidden ${className || ''}`}
      style={{
        backgroundImage: `url("${bgUri}")`,
        backgroundRepeat: repeatStyle,
        backgroundPosition: 'center',
        backgroundSize: isCentered ? 'contain' : undefined,
        WebkitPrintColorAdjust: 'exact',
        printColorAdjust: 'exact',
      }}
      aria-hidden="true"
    >
      {isCentered ? (
        <svg
          width="100%"
          height="100%"
          viewBox="0 0 800 1100"
          preserveAspectRatio="xMidYMid meet"
          xmlns="http://www.w3.org/2000/svg"
          className="absolute inset-0 w-full h-full pointer-events-none block"
        >
          <g transform={`translate(400, 550) rotate(${angle})`} opacity={opacity}>
            {isImage ? (
              <image
                href={imageUrl!}
                x="-150"
                y="-150"
                width="300"
                height="300"
                preserveAspectRatio="xMidYMid meet"
                style={{ filter: 'grayscale(100%)' }}
              />
            ) : (
              <text
                x="0"
                y="0"
                textAnchor="middle"
                dominantBaseline="middle"
                fill="#000000"
                fillOpacity={opacity}
                fontFamily="Inter, -apple-system, sans-serif"
                fontWeight="700"
                fontSize="36"
                letterSpacing="4"
              >
                {watermarkText.toUpperCase()}
              </text>
            )}
          </g>
        </svg>
      ) : (
        <svg width="100%" height="100%" xmlns="http://www.w3.org/2000/svg" className="absolute inset-0 w-full h-full pointer-events-none block">
          <defs>
            <pattern id={patternId} width="300" height="200" patternUnits="userSpaceOnUse">
              {isImage ? (
                <g transform={`rotate(${angle}, 150, 100)`} opacity={opacity}>
                  <image
                    href={imageUrl!}
                    x="100"
                    y="50"
                    width="100"
                    height="100"
                    preserveAspectRatio="xMidYMid meet"
                    style={{ filter: 'grayscale(100%)' }}
                  />
                </g>
              ) : (
                <text
                  x="50%"
                  y="50%"
                  textAnchor="middle"
                  dominantBaseline="middle"
                  transform={`rotate(${angle}, 150, 100)`}
                  fill="#000000"
                  fillOpacity={opacity}
                  fontFamily="Inter, -apple-system, sans-serif"
                  fontWeight="700"
                  fontSize="20"
                  letterSpacing="3"
                >
                  {watermarkText.toUpperCase()}
                </text>
              )}
            </pattern>
          </defs>
          <rect width="100%" height="100%" fill={`url(#${patternId})`} />
        </svg>
      )}
    </div>
  );
};
