import type { SubjectDefinition, SubjectId } from '../types';

export const SUBJECT_REGISTRY: Record<SubjectId, SubjectDefinition> = {
  islamic: {
    id: 'islamic',
    title: 'العلوم الإسلامية',
    shortTitle: 'العلوم الإسلامية',
    subtitle: 'المجموعات التدريبية والاختبار المخصص',
    badge: '23 مجموعة • 380 سؤالاً',
    description:
      'الاختبارات التفاعلية وفق المنهاج الرسمي والمذهب المالكي مع التصحيح المفصّل وشهادات النجاح.',
    accentTheme: 'emerald',
    questionCountLabel: '380 سؤالاً معتمداً',
    isActive: true,
  },
  history_geo: {
    id: 'history_geo',
    title: 'التاريخ والجغرافيا',
    shortTitle: 'التاريخ والجغرافيا',
    subtitle: 'غير مفعّلة في النسخة المستقلة للعلوم الإسلامية',
    badge: '',
    description: '',
    accentTheme: 'navy_amber',
    questionCountLabel: '',
    isActive: false,
  },
};

export const ACTIVE_SUBJECTS: SubjectDefinition[] = Object.values(SUBJECT_REGISTRY).filter(
  (s) => s.isActive,
);

export function getSubjectDefinition(subject?: SubjectId): SubjectDefinition {
  return SUBJECT_REGISTRY[subject || 'islamic'] || SUBJECT_REGISTRY.islamic;
}
