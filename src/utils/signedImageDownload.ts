export const PLATFORM_SIGNATURE_TEXT =
  'منصة العلوم الإسلامية للتعليم الثانوي | إشراف الأستاذ شارف زكرياء';

export function computeSignatureBarHeight(
  sourceWidth: number,
  sourceHeight: number,
): number {
  const refDim = Math.max(sourceWidth, sourceHeight, 400);
  return Math.max(64, Math.min(124, Math.round(refDim * 0.052)));
}

export function sanitizeDownloadFilename(baseName: string, ext = 'jpg'): string {
  const cleaned = String(baseName || 'bac-islamic-sheet')
    .trim()
    .replace(/[\\/:*?"<>|]+/g, '-')
    .replace(/\s+/g, '_')
    .slice(0, 90);
  const safeBase = cleaned || 'bac-islamic-sheet';
  return safeBase.toLowerCase().endsWith(`.${ext}`) ? safeBase : `${safeBase}.${ext}`;
}

async function waitForArabicFonts(timeoutMs = 900): Promise<void> {
  if (typeof document === 'undefined' || !('fonts' in document)) return;
  try {
    await Promise.race([
      document.fonts.ready,
      new Promise<void>((resolve) => window.setTimeout(resolve, timeoutMs)),
    ]);
  } catch {
    // Proceed even if font readiness API throws in restricted WebViews.
  }
}

export interface AppendSignatureOptions {
  signatureText?: string;
  width?: number;
  height?: number;
}

/**
 * Draws the full-resolution source image/canvas untouched at (0, 0) and
 * extends the canvas height at the bottom with a calm dark gradient signature strip.
 * Zero pixels of the original image are covered.
 */
export function appendSignatureBarToCanvas(
  source: HTMLImageElement | HTMLCanvasElement,
  options: AppendSignatureOptions = {},
): HTMLCanvasElement {
  const isImage =
    typeof HTMLImageElement !== 'undefined' && source instanceof HTMLImageElement;
  const srcWidth =
    options.width ??
    (isImage ? source.naturalWidth || source.width : source.width);
  const srcHeight =
    options.height ??
    (isImage ? source.naturalHeight || source.height : source.height);

  if (!srcWidth || !srcHeight) {
    throw new Error('لا يمكن تجهيز الصورة للتحميل بسبب عدم اكتمال أبعادها.');
  }

  const barHeight = computeSignatureBarHeight(srcWidth, srcHeight);
  const canvas = document.createElement('canvas');
  canvas.width = srcWidth;
  canvas.height = srcHeight + barHeight;

  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('تعذّر تهيئة محرك الرسم (Canvas) في هذا المتصفح.');
  }

  // White base guarantees clean JPEG output for images with alpha transparency.
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, srcWidth, srcHeight + barHeight);

  // Draw the original paper/mindmap at 100% full resolution without any overlap.
  ctx.drawImage(source, 0, 0, srcWidth, srcHeight);

  // Calm dark slate gradient bar strictly BELOW the original image.
  const gradient = ctx.createLinearGradient(0, srcHeight, srcWidth, srcHeight + barHeight);
  gradient.addColorStop(0, '#0B1120');
  gradient.addColorStop(0.5, '#162235');
  gradient.addColorStop(1, '#0F172A');
  ctx.fillStyle = gradient;
  ctx.fillRect(0, srcHeight, srcWidth, barHeight);

  // Thin elegant gold accent divider between the paper and the signature bar.
  const borderThickness = Math.max(3, Math.round(barHeight * 0.055));
  ctx.fillStyle = '#D4AF37';
  ctx.fillRect(0, srcHeight, srcWidth, borderThickness);

  // Crisp RTL Arabic signature text scaled cleanly to fit within 90% of image width.
  const text = options.signatureText || PLATFORM_SIGNATURE_TEXT;
  let fontSize = Math.max(16, Math.round(barHeight * 0.38));
  const maxTextWidth = srcWidth * 0.9;

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  try {
    (ctx as CanvasRenderingContext2D & { direction?: CanvasDirection }).direction = 'rtl';
  } catch {
    // Ignore in environments where canvas direction property is read-only.
  }

  while (fontSize > 11) {
    ctx.font = `700 ${fontSize}px "Cairo", "Tajawal", system-ui, sans-serif`;
    if (ctx.measureText(text).width <= maxTextWidth) break;
    fontSize -= 1;
  }

  ctx.fillStyle = '#F8FAFC';
  const textY = srcHeight + borderThickness + (barHeight - borderThickness) / 2;
  ctx.fillText(text, srcWidth / 2, textY);

  return canvas;
}

function loadImageElement(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('تعذّر تحميل الصورة لتوقيعها وتنزيلها.'));
    img.src = src;
  });
}

export async function downloadCanvasAsJpeg(
  canvas: HTMLCanvasElement,
  filenameBase: string,
  quality = 0.94,
): Promise<void> {
  const filename = sanitizeDownloadFilename(filenameBase, 'jpg');

  const blob = await new Promise<Blob | null>((resolve) => {
    if (typeof canvas.toBlob === 'function') {
      canvas.toBlob((b) => resolve(b), 'image/jpeg', quality);
    } else {
      resolve(null);
    }
  });

  const link = document.createElement('a');
  link.download = filename;

  if (blob) {
    const objectUrl = URL.createObjectURL(blob);
    link.href = objectUrl;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    window.setTimeout(() => URL.revokeObjectURL(objectUrl), 1500);
    return;
  }

  link.href = canvas.toDataURL('image/jpeg', quality);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}

/**
 * Loads an image at full resolution, appends the bottom signature bar via HTML5 Canvas,
 * and exports it as a high-quality JPEG download.
 */
export async function downloadSignedImage(
  imageSrc: string,
  filenameBase: string,
  signatureText = PLATFORM_SIGNATURE_TEXT,
): Promise<void> {
  await waitForArabicFonts();
  const img = await loadImageElement(imageSrc);
  const signedCanvas = appendSignatureBarToCanvas(img, { signatureText });
  await downloadCanvasAsJpeg(signedCanvas, filenameBase, 0.94);
}

async function renderElementToCanvas(element: HTMLElement): Promise<HTMLCanvasElement> {
  await waitForArabicFonts();
  const html2canvasMod = await import('html2canvas');
  const html2canvas = html2canvasMod.default;
  const computedBg =
    window.getComputedStyle(document.body).backgroundColor || '#0B1120';

  return html2canvas(element, {
    scale: Math.min(2, window.devicePixelRatio || 2),
    useCORS: true,
    backgroundColor: computedBg,
    logging: false,
    windowWidth: Math.max(element.scrollWidth, 420),
  });
}

/**
 * Captures an exam sheet DOM container as a raw image Data URL for clean previewing
 * inside the Lightbox (which displays the independent signature bar underneath).
 */
export async function captureElementPreviewDataUrl(
  element: HTMLElement,
): Promise<string> {
  const canvas = await renderElementToCanvas(element);
  return canvas.toDataURL('image/jpeg', 0.92);
}

/**
 * Captures an exam sheet DOM container, appends the independent bottom signature bar
 * via HTML5 Canvas, and downloads it as a high-quality JPEG image.
 */
export async function downloadSignedElementAsJpeg(
  element: HTMLElement,
  filenameBase: string,
  signatureText = PLATFORM_SIGNATURE_TEXT,
): Promise<void> {
  const captured = await renderElementToCanvas(element);
  const signedCanvas = appendSignatureBarToCanvas(captured, { signatureText });
  await downloadCanvasAsJpeg(signedCanvas, filenameBase, 0.94);
}
