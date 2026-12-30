import type {
  IslamicCurriculumLesson,
  StudyLevel,
  StudyTerm,
} from '../types/islamicLibrary';

export const PDF_BRAND_HEADER = 'إعداد وإشراف: الأستاذ شارف زكرياء';

const LEVEL_ARABIC_NAMES: Record<StudyLevel, string> = {
  3: 'السنة الثالثة ثانوي (بكالوريا)',
  2: 'السنة الثانية ثانوي',
  1: 'السنة الأولى ثانوي',
};

const TERM_ARABIC_NAMES: Record<StudyTerm, string> = {
  1: 'الفصل الأول',
  2: 'الفصل الثاني',
  3: 'الفصل الثالث',
};

export function sanitizePdfFilename(base: string): string {
  const cleaned = String(base || 'ملخص_العلوم_الإسلامية')
    .trim()
    .replace(/[\\/:*?"<>|]+/g, '-')
    .replace(/\s+/g, '_')
    .slice(0, 95);
  const safe = cleaned || 'ملخص_العلوم_الإسلامية';
  return safe.toLowerCase().endsWith('.pdf') ? safe : `${safe}.pdf`;
}

function escapeHtml(raw: string): string {
  return String(raw || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function formatTextHtml(raw: string): string {
  const cleaned = String(raw || '')
    .replace(/^#{1,4}\s*/gm, '')
    .replace(/\*\*([^*]+)\*\*/g, '«$1»');
  return escapeHtml(cleaned)
    .replace(
      /(﴿[^﴾]+﴾)/g,
      '<span style="color:#065f46;font-weight:700;font-family:\'Amiri\',\'Cairo\',serif;">$1</span>',
    )
    .replace(/\n/g, '<br/>');
}

export interface PrintableHtmlBlock {
  html: string;
}

/**
 * Converts one Islamic Sciences lesson into self-contained HTML print blocks.
 * Each block stays intact (never split mid-verse or mid-table across PDF pages).
 */
export function buildLessonPrintBlocks(lesson: IslamicCurriculumLesson): PrintableHtmlBlock[] {
  const blocks: PrintableHtmlBlock[] = [];
  const fullTitle = lesson.lesson.fullTitle || lesson.lesson.title || lesson.display;
  const termName = TERM_ARABIC_NAMES[lesson.term] || 'الفصل الأول';

  // 1) Unit Title Banner
  blocks.push({
    html: `
      <div style="background:linear-gradient(135deg,#ecfdf5 0%,#fffbeb 100%);border:2px solid #059669;border-radius:14px;padding:14px 18px;margin-bottom:10px;page-break-inside:avoid;">
        <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:6px;font-size:11px;font-weight:700;color:#047857;">
          <span>${escapeHtml(LEVEL_ARABIC_NAMES[lesson.level])} • ${escapeHtml(termName)}</span>
          ${lesson.lesson.field ? `<span style="background:#fef3c7;color:#92400e;padding:2px 10px;border-radius:999px;border:1px solid #f59e0b;">${escapeHtml(lesson.lesson.field)}</span>` : ''}
        </div>
        <h2 style="margin:0;font-size:18px;font-weight:800;color:#064e3b;line-height:1.45;">${escapeHtml(fullTitle)}</h2>
        ${lesson.lesson.subtitle ? `<p style="margin:6px 0 0;font-size:12px;color:#475569;line-height:1.6;">${escapeHtml(lesson.lesson.subtitle)}</p>` : ''}
      </div>
    `,
  });

  // 2) Structured Content Blocks (Level 3 / blocks format: { title, lines })
  if (lesson.lesson.kind === 'blocks' && Array.isArray(lesson.lesson.blocks)) {
    for (const blk of lesson.lesson.blocks) {
      const lines = Array.isArray(blk.lines) ? blk.lines : [];
      const linesHtml = lines
        .map((line) => {
          const trimmed = String(line || '').trim();
          if (!trimmed) return '';
          if (trimmed.startsWith('### ')) {
            return `<div style="margin:7px 0 3px;font-size:12.5px;font-weight:800;color:#92400e;">${formatTextHtml(trimmed.slice(4))}</div>`;
          }
          if (trimmed.startsWith('## ')) {
            return `<div style="margin:9px 0 4px;font-size:13px;font-weight:800;color:#065f46;border-bottom:1px solid #d1fae5;padding-bottom:2px;">${formatTextHtml(trimmed.slice(3))}</div>`;
          }
          const isQuran = trimmed.includes('﴿') && trimmed.includes('﴾');
          const isHadith = trimmed.includes('«') && trimmed.includes('»');
          if (isQuran || isHadith) {
            return `
              <div style="background:${isQuran ? '#ecfdf5' : '#fffbeb'};border:1px solid ${isQuran ? '#10b981' : '#f59e0b'};border-right:4px solid ${isQuran ? '#059669' : '#b45309'};border-radius:9px;padding:9px 12px;margin:6px 0;font-size:13px;line-height:1.9;color:#0f172a;font-family:'Amiri','Cairo',serif;">
                ${formatTextHtml(trimmed)}
              </div>
            `;
          }
          return `<div style="margin-bottom:4px;font-size:12.5px;line-height:1.8;color:#1e293b;">${formatTextHtml(trimmed)}</div>`;
        })
        .join('');

      blocks.push({
        html: `
          <div style="background:#ffffff;border:1px solid #cbd5e1;border-right:4px solid #059669;border-radius:10px;padding:11px 14px;margin-bottom:9px;page-break-inside:avoid;">
            ${blk.title ? `<div style="font-size:13.5px;font-weight:800;color:#065f46;margin-bottom:6px;">${escapeHtml(blk.title)}</div>` : ''}
            ${linesHtml}
          </div>
        `,
      });
    }
  }

  // 3) Structured Sections (Level 2 & Level 1 format: { title, subtitle?, content })
  if (lesson.lesson.kind === 'sections' && Array.isArray(lesson.lesson.sections)) {
    for (const sec of lesson.lesson.sections) {
      blocks.push({
        html: `
          <div style="background:#ffffff;border:1px solid #cbd5e1;border-right:4px solid #059669;border-radius:10px;padding:11px 14px;margin-bottom:9px;page-break-inside:avoid;">
            <div style="font-size:13.5px;font-weight:800;color:#065f46;margin-bottom:${sec.subtitle ? '2px' : '6px'};">
              ${escapeHtml(sec.title)}
            </div>
            ${sec.subtitle ? `<div style="font-size:11.5px;font-weight:700;color:#b45309;margin-bottom:6px;">${escapeHtml(sec.subtitle)}</div>` : ''}
            ${sec.content ? `<div style="font-size:12.5px;line-height:1.85;color:#1e293b;">${formatTextHtml(sec.content)}</div>` : ''}
          </div>
        `,
      });
    }
  }

  // 3.5) Rulings & Benefits (الأحكام والفوائد)
  if (Array.isArray(lesson.rulings) && lesson.rulings.length > 0) {
    for (const grp of lesson.rulings) {
      if (!grp.points || grp.points.length === 0) continue;
      const ptsHtml = grp.points
        .map((pt) => `<li style="margin-bottom:3px;line-height:1.7;">${formatTextHtml(pt)}</li>`)
        .join('');
      blocks.push({
        html: `
          <div style="background:#f0fdf4;border:1px solid #86efac;border-right:4px solid #059669;border-radius:10px;padding:10px 14px;margin-bottom:8px;page-break-inside:avoid;">
            <div style="font-size:13px;font-weight:800;color:#065f46;margin-bottom:5px;">${escapeHtml(grp.title)}</div>
            <ul style="margin:0;padding-right:18px;font-size:12px;color:#1e293b;">${ptsHtml}</ul>
          </div>
        `,
      });
    }
  }

  // 4) Comparison Tables (never cut across pages)
  if (Array.isArray(lesson.comparisonTables)) {
    for (const tbl of lesson.comparisonTables) {
      const headCells = tbl.headers
        .map(
          (h) =>
            `<th style="background:#065f46;color:#ffffff;padding:7px 9px;border:1px solid #047857;font-size:12px;font-weight:800;text-align:right;">${escapeHtml(h)}</th>`,
        )
        .join('');
      const bodyRows = tbl.rows
        .map(
          (row, rIdx) =>
            `<tr style="background:${rIdx % 2 === 0 ? '#ffffff' : '#f8fafc'};">${row
              .map(
                (cell) =>
                  `<td style="padding:7px 9px;border:1px solid #cbd5e1;font-size:11.5px;line-height:1.65;color:#0f172a;vertical-align:top;">${formatTextHtml(cell)}</td>`,
              )
              .join('')}</tr>`,
        )
        .join('');

      blocks.push({
        html: `
          <div style="margin:10px 0;page-break-inside:avoid;">
            <div style="font-size:13px;font-weight:800;color:#92400e;margin-bottom:5px;">${escapeHtml(tbl.title)}</div>
            <table style="width:100%;border-collapse:collapse;direction:rtl;">
              <thead><tr>${headCells}</tr></thead>
              <tbody>${bodyRows}</tbody>
            </table>
          </div>
        `,
      });
    }
  }

  // 5) Mind Map Key Points Recap
  if (Array.isArray(lesson.mindMapTree) && lesson.mindMapTree.length > 0) {
    const branchesHtml = lesson.mindMapTree
      .map(
        (br, idx) => `
          <div style="margin-bottom:6px;padding:7px 10px;background:#f8fafc;border:1px solid #e2e8f0;border-right:3px solid #d97706;border-radius:8px;">
            <div style="font-size:12px;font-weight:800;color:#0f172a;margin-bottom:3px;">${idx + 1}. ${escapeHtml(br.title)}</div>
            ${
              br.subItems && br.subItems.length > 0
                ? `<div style="font-size:11.5px;color:#334155;line-height:1.65;">${br.subItems
                    .map((s) => `• ${formatTextHtml(s)}`)
                    .join('<br/>')}</div>`
                : ''
            }
          </div>
        `,
      )
      .join('');

    blocks.push({
      html: `
        <div style="margin-top:10px;padding:11px 14px;background:#fffbeb;border:1.5px solid #f59e0b;border-radius:12px;page-break-inside:avoid;">
          <div style="font-size:13px;font-weight:800;color:#92400e;margin-bottom:7px;">
            خلاصة المخطط الذهني للوحدة
          </div>
          ${branchesHtml}
        </div>
      `,
    });
  }

  return blocks;
}

/**
 * Packs measured blocks into A4 pages without cutting any block across page boundaries.
 */
export function packBlockHeightsIntoPages(
  heights: number[],
  maxPageContentHeight: number,
): number[][] {
  const pages: number[][] = [];
  let current: number[] = [];
  let used = 0;

  for (let i = 0; i < heights.length; i += 1) {
    const h = Math.max(1, heights[i]);
    if (current.length > 0 && used + h > maxPageContentHeight) {
      pages.push(current);
      current = [i];
      used = h;
    } else {
      current.push(i);
      used += h;
    }
  }
  if (current.length > 0) pages.push(current);
  return pages;
}

async function waitForFontsSafe(timeoutMs = 1200): Promise<void> {
  if (typeof document === 'undefined' || !('fonts' in document)) return;
  try {
    await Promise.race([
      document.fonts.ready,
      new Promise<void>((resolve) => window.setTimeout(resolve, timeoutMs)),
    ]);
  } catch {
    // Continue gracefully
  }
}

async function renderBlocksToArabicPdf(params: {
  docTitle: string;
  docSubtitle: string;
  blocks: PrintableHtmlBlock[];
  filename: string;
  onProgress?: (current: number, total: number) => void;
}): Promise<void> {
  await waitForFontsSafe();

  const [{ default: html2canvas }, { jsPDF }] = await Promise.all([
    import('html2canvas'),
    import('jspdf'),
  ]);

  // A4 at 96dpi ~ 794x1123px; leave clean vertical budget for header (64px) + footer (46px) + padding
  const PAGE_W = 794;
  const PAGE_H = 1123;
  const CONTENT_MAX_H = 950;

  // Off-screen sandbox for accurate block height measurement
  const host = document.createElement('div');
  host.dir = 'rtl';
  host.style.cssText = `
    position: fixed;
    left: -99999px;
    top: 0;
    width: ${PAGE_W}px;
    background: #ffffff;
    color: #0f172a;
    font-family: 'Cairo', 'IBM Plex Sans Arabic', 'Tajawal', sans-serif;
    box-sizing: border-box;
    pointer-events: none;
    z-index: -1;
  `;
  document.body.appendChild(host);

  try {
    const measureBox = document.createElement('div');
    measureBox.style.cssText = `width:${PAGE_W}px;padding:0 34px;box-sizing:border-box;`;
    host.appendChild(measureBox);

    const heights: number[] = [];
    for (const blk of params.blocks) {
      const wrapper = document.createElement('div');
      wrapper.innerHTML = blk.html;
      measureBox.appendChild(wrapper);
      heights.push(wrapper.getBoundingClientRect().height + 4);
    }

    const pageGroups = packBlockHeightsIntoPages(heights, CONTENT_MAX_H);
    const totalPages = Math.max(1, pageGroups.length);

    host.innerHTML = '';
    const pdf = new jsPDF({
      orientation: 'portrait',
      unit: 'mm',
      format: 'a4',
      compress: true,
    });

    for (let pIdx = 0; pIdx < totalPages; pIdx += 1) {
      params.onProgress?.(pIdx + 1, totalPages);
      const blockIndices = pageGroups[pIdx] || [];
      const pageBodyHtml = blockIndices.map((bi) => params.blocks[bi].html).join('');

      const pageEl = document.createElement('div');
      pageEl.dir = 'rtl';
      pageEl.style.cssText = `
        width: ${PAGE_W}px;
        min-height: ${PAGE_H}px;
        background: #ffffff;
        color: #0f172a;
        font-family: 'Cairo', 'IBM Plex Sans Arabic', 'Tajawal', sans-serif;
        display: flex;
        flex-direction: column;
        justify-content: space-between;
        box-sizing: border-box;
        padding: 22px 34px 18px;
      `;

      pageEl.innerHTML = `
        <div>
          <div style="display:flex;justify-content:space-between;align-items:center;border-bottom:2px solid #059669;padding-bottom:8px;margin-bottom:14px;">
            <div style="font-size:12px;font-weight:800;color:#065f46;">${escapeHtml(PDF_BRAND_HEADER)}</div>
            <div style="font-size:11px;font-weight:700;color:#92400e;">${escapeHtml(params.docSubtitle)}</div>
          </div>
          ${pIdx === 0 ? `<h1 style="margin:0 0 12px;font-size:19px;font-weight:900;color:#0f172a;text-align:center;">${escapeHtml(params.docTitle)}</h1>` : ''}
          <div>${pageBodyHtml}</div>
        </div>
        <div style="display:flex;justify-content:space-between;align-items:center;border-top:1.5px solid #cbd5e1;padding-top:8px;margin-top:12px;font-size:11px;color:#475569;font-weight:700;">
          <span>${escapeHtml(PDF_BRAND_HEADER)}</span>
          <span>صفحة ${pIdx + 1} من ${totalPages}</span>
        </div>
      `;

      host.innerHTML = '';
      host.appendChild(pageEl);

      const canvas = await html2canvas(pageEl, {
        scale: 2,
        useCORS: true,
        backgroundColor: '#ffffff',
        logging: false,
        width: PAGE_W,
        windowWidth: PAGE_W,
      });

      const imgData = canvas.toDataURL('image/jpeg', 0.92);
      if (pIdx > 0) pdf.addPage();
      const imgHeightMm = Math.min(297, (canvas.height * 210) / canvas.width);
      pdf.addImage(imgData, 'JPEG', 0, 0, 210, imgHeightMm, undefined, 'FAST');
    }

    pdf.save(sanitizePdfFilename(params.filename));
  } finally {
    if (host.parentNode) host.parentNode.removeChild(host);
  }
}

export async function exportLessonSummaryPdf(
  lesson: IslamicCurriculumLesson,
  onProgress?: (current: number, total: number) => void,
): Promise<void> {
  const blocks = buildLessonPrintBlocks(lesson);
  await renderBlocksToArabicPdf({
    docTitle: lesson.lesson.fullTitle || lesson.lesson.title || lesson.display,
    docSubtitle: `${LEVEL_ARABIC_NAMES[lesson.level]} • ${TERM_ARABIC_NAMES[lesson.term]}`,
    blocks,
    filename: `ملخص_${lesson.level}ثانوي_${lesson.display}_الأستاذ_شارف_زكرياء`,
    onProgress,
  });
}

export async function exportFullLevelSummaryPdf(
  level: StudyLevel,
  lessons: IslamicCurriculumLesson[],
  options?: {
    term?: 0 | StudyTerm;
    onProgress?: (current: number, total: number) => void;
  },
): Promise<void> {
  const term = options?.term ?? 0;
  const filtered = term === 0 ? lessons : lessons.filter((l) => l.term === term);
  const allBlocks: PrintableHtmlBlock[] = [];

  for (const lesson of filtered) {
    allBlocks.push(...buildLessonPrintBlocks(lesson));
  }

  const scopeLabel =
    term === 0 ? `الملخص الشامل لجميع الدروس (${filtered.length} وحدة)` : `ملخص ${TERM_ARABIC_NAMES[term]} (${filtered.length} وحدة)`;

  await renderBlocksToArabicPdf({
    docTitle: `${scopeLabel} — ${LEVEL_ARABIC_NAMES[level]}`,
    docSubtitle: LEVEL_ARABIC_NAMES[level],
    blocks: allBlocks,
    filename: `ملخص_شامل_${level}ثانوي_${term === 0 ? 'جميع_الدروس' : TERM_ARABIC_NAMES[term]}_الأستاذ_شارف_زكرياء`,
    onProgress: options?.onProgress,
  });
}
