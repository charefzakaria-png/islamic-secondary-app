import type { AdminParticipantResult } from '../types';

export function formatDurationArabic(totalSeconds: number): string {
  const sec = Math.max(0, Math.floor(totalSeconds));
  const mins = Math.floor(sec / 60);
  const remSec = sec % 60;
  if (mins === 0) return `${remSec} ثا`;
  if (remSec === 0) return `${mins} د`;
  return `${mins} د و ${remSec} ثا`;
}

export function formatTimerClock(totalSeconds: number): string {
  const sec = Math.max(0, Math.floor(totalSeconds));
  const mins = Math.floor(sec / 60);
  const remSec = sec % 60;
  return `${String(mins).padStart(2, '0')}:${String(remSec).padStart(2, '0')}`;
}

export function formatArabicDate(isoDate: string): string {
  try {
    const d = new Date(isoDate);
    return d.toLocaleDateString('ar-DZ', {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
    });
  } catch {
    return isoDate;
  }
}

export function getGradeAppreciation(score20: number): {
  label: string;
  colorClass: string;
  badgeBg: string;
  badgeStyle: { backgroundColor: string; borderColor: string; color: string };
} {
  if (score20 >= 18) {
    return {
      label: 'امتياز وتفوق باهر',
      colorClass: 'text-amber-500',
      badgeBg: 'border',
      badgeStyle: {
        backgroundColor: 'var(--accent-gold-soft)',
        borderColor: 'var(--border-gold)',
        color: 'var(--accent-gold-text)',
      },
    };
  }
  if (score20 >= 15) {
    return {
      label: 'جيد جداً',
      colorClass: 'text-emerald-500',
      badgeBg: 'border',
      badgeStyle: {
        backgroundColor: 'var(--success-bg)',
        borderColor: 'var(--success-border)',
        color: 'var(--success-badge)',
      },
    };
  }
  if (score20 >= 12) {
    return {
      label: 'جيد',
      colorClass: 'text-teal-500',
      badgeBg: 'border',
      badgeStyle: {
        backgroundColor: 'var(--accent-islamic-soft)',
        borderColor: 'var(--accent-islamic-border)',
        color: 'var(--accent-islamic-text)',
      },
    };
  }
  if (score20 >= 10) {
    return {
      label: 'مقبول — واصل المراجعة',
      colorClass: 'text-sky-500',
      badgeBg: 'border',
      badgeStyle: {
        backgroundColor: 'var(--accent-info-soft)',
        borderColor: 'var(--accent-info-text)',
        color: 'var(--accent-info-text)',
      },
    };
  }
  return {
    label: 'يحتاج إلى مراجعة مركزة',
    colorClass: 'text-rose-500',
    badgeBg: 'border',
    badgeStyle: {
      backgroundColor: 'var(--error-bg)',
      borderColor: 'var(--error-border)',
      color: 'var(--error-badge)',
    },
  };
}

export async function exportResultsToExcel(
  rows: AdminParticipantResult[],
  format: 'xlsx' | 'csv' = 'xlsx',
): Promise<void> {
  const XLSX = await import('xlsx');
  const formatted = rows.map((r, idx) => ({
    'الرقم': idx + 1,
    'المادة': r.subject === 'history_geo' ? 'التاريخ والجغرافيا' : 'العلوم الإسلامية',
    'الاسم واللقب': r.studentName,
    'القسم': r.classGroup,
    'المؤسسة التعليمية': r.school,
    'رمز المجموعة': r.groupCode,
    'اسم الاختبار': r.examTitle,
    'العلامة من 20': r.score20,
    'الإجابات الصحيحة': r.correctCount,
    'إجمالي الأسئلة': r.totalQuestions,
    'نسبة النجاح (%)': r.percentage,
    'مدة الإنجاز': formatDurationArabic(r.durationSec),
    'رقم الشهادة': r.certCode,
    'تاريخ الإنجاز': formatArabicDate(r.createdAt),
  }));

  const worksheet = XLSX.utils.json_to_sheet(formatted);
  worksheet['!dir'] = 'rtl';
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, 'نتائج_التلاميذ');

  const dateTag = new Date().toISOString().slice(0, 10);
  if (format === 'csv') {
    XLSX.writeFile(workbook, `نتائج_العلوم_الإسلامية_${dateTag}.csv`, { bookType: 'csv' });
  } else {
    XLSX.writeFile(workbook, `نتائج_العلوم_الإسلامية_${dateTag}.xlsx`);
  }
}
