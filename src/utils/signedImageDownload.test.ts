import { describe, expect, it, vi } from 'vitest';
import {
  PLATFORM_SIGNATURE_TEXT,
  appendSignatureBarToCanvas,
  computeSignatureBarHeight,
  sanitizeDownloadFilename,
} from './signedImageDownload';

describe('signedImageDownload utility', () => {
  it('uses the exact supervisor signature string', () => {
    expect(PLATFORM_SIGNATURE_TEXT).toBe(
      'منصة العلوم الإسلامية للتعليم الثانوي | إشراف الأستاذ شارف زكرياء',
    );
  });

  it('computes proportional non-overlapping bar heights', () => {
    expect(computeSignatureBarHeight(800, 1200)).toBeGreaterThanOrEqual(64);
    expect(computeSignatureBarHeight(1600, 2200)).toBeLessThanOrEqual(124);
  });

  it('sanitizes Arabic and special filenames into clean .jpg names', () => {
    expect(sanitizeDownloadFilename('بكالوريا 2026: الموضوع الأول')).toBe(
      'بكالوريا_2026-_الموضوع_الأول.jpg',
    );
    expect(sanitizeDownloadFilename('sheet.jpg')).toBe('sheet.jpg');
  });

  it('expands canvas height below the source image without overlapping content', () => {
    const drawImage = vi.fn();
    const fillRect = vi.fn();
    const fillText = vi.fn();
    const addColorStop = vi.fn();
    const createLinearGradient = vi.fn(() => ({ addColorStop }));
    const measureText = vi.fn(() => ({ width: 220 }));

    const mockCtx = {
      drawImage,
      fillRect,
      fillText,
      createLinearGradient,
      measureText,
      fillStyle: '',
      font: '',
      textAlign: '',
      textBaseline: '',
    };

    const mockOutCanvas = {
      width: 0,
      height: 0,
      getContext: vi.fn(() => mockCtx),
    };

    vi.stubGlobal('document', {
      createElement: vi.fn(() => mockOutCanvas),
    });

    try {
      const srcCanvas = {
        width: 1000,
        height: 1400,
      } as unknown as HTMLCanvasElement;

      const out = appendSignatureBarToCanvas(srcCanvas);
      const expectedBar = computeSignatureBarHeight(1000, 1400);

      expect(out.width).toBe(1000);
      expect(out.height).toBe(1400 + expectedBar);

      // Original content drawn untouched at (0, 0)
      expect(drawImage).toHaveBeenCalledWith(srcCanvas, 0, 0, 1000, 1400);

      // Signature text rendered strictly below y = 1400 (never overlapping the paper)
      expect(fillText).toHaveBeenCalledTimes(1);
      const [renderedText, xPos, yPos] = fillText.mock.calls[0];
      expect(renderedText).toBe(PLATFORM_SIGNATURE_TEXT);
      expect(xPos).toBe(500);
      expect(yPos).toBeGreaterThan(1400);
      expect(yPos).toBeLessThan(1400 + expectedBar);
    } finally {
      vi.unstubAllGlobals();
    }
  });
});
