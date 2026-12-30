import type { ExamGroup } from '../types';

export function getIslamicChallengePortalVisual(group: ExamGroup): {
  src: string;
  alt: string;
  accent: 'emerald' | 'gold' | 'amber' | 'indigo';
} {
  const code = (group.code || '').toUpperCase();
  if (
    group.category === 'comprehensive' ||
    group.category === 'simulation' ||
    group.category === 'challenge' ||
    group.category === 'applied' ||
    group.category === 'analytical'
  ) {
    return {
      src: '/images/portals/challenge-comprehensive.webp',
      alt: 'قبة الصخرة المشرفة — تحديات شاملة ونماذج بكالوريا في العلوم الإسلامية',
      accent: 'gold',
    };
  }
  if (/^G0[1-4]$/.test(code)) {
    return {
      src: '/images/portals/challenge-aqeedah.webp',
      alt: 'العمارة الإسلامية والمساجد — تحديات العقيدة والرسالات والعقل',
      accent: 'emerald',
    };
  }
  if (/^(G05|G08|G14|G15)$/.test(code)) {
    return {
      src: '/images/portals/challenge-quran.webp',
      alt: 'مخطوط قرآني مذهّب — تحديات المقاصد والمصادر والقيم القرآنية',
      accent: 'emerald',
    };
  }
  if (/^(G06|G07|G17|G18|G19)$/.test(code)) {
    return {
      src: '/images/portals/challenge-fiqh.webp',
      alt: 'جامع عقبة بن نافع بالقيروان — تحديات الفقه والعدالة والمعاملات والميراث',
      accent: 'amber',
    };
  }
  return {
    src: '/images/portals/challenge-society.webp',
    alt: 'عمارة إسلامية تراثية — تحديات الوقف والأسرة والعلاقات الاجتماعية وحجة الوداع',
    accent: 'gold',
  };
}
