import type { SubjectDefinition, SubjectId } from '../types';

export const SUBJECT_REGISTRY: Record<SubjectId, SubjectDefinition> = {
  islamic: {
    id: 'islamic',
    title: 'العلوم الإسلامية',
    shortTitle: 'العلوم الإسلامية',
    subtitle: 'المجموعات التدريبية والاختبار المخصص',
    badge: '13 مجموعة • 260 سؤالاً',
    description:
      'الاختبارات التفاعلية وفق المنهاج الرسمي والمذهب المالكي مع التصحيح المفصّل وشهادات النجاح.',
    accentTheme: 'emerald',
    questionCountLabel: '260 سؤالاً معتمداً',
    isActive: true,
  },
  history_geo: {
    id: 'history_geo',
    title: 'التاريخ والجغرافيا',
    shortTitle: 'التاريخ والجغرافيا',
    subtitle: 'الشخصيات، التواريخ، المصطلحات والاقتصاد العالمي',
    badge: '5 تحديات • 100 سؤال',
    description:
      'تحديات تفاعلية فورية التصحيح والتعليل مطابقة لمنهاج السنة الثالثة ثانوي بكالوريا الجزائر.',
    accentTheme: 'navy_amber',
    questionCountLabel: '100 سؤال معلمي',
    isActive: true,
  },
};

export const ACTIVE_SUBJECTS: SubjectDefinition[] = Object.values(SUBJECT_REGISTRY).filter(
  (s) => s.isActive,
);

export function getSubjectDefinition(subject?: SubjectId): SubjectDefinition {
  return SUBJECT_REGISTRY[subject || 'islamic'] || SUBJECT_REGISTRY.islamic;
}
