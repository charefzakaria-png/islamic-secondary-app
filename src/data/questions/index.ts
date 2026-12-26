import type { QuestionRecord } from '../../types';

const questionModules = import.meta.glob<Record<string, unknown>>('./g*.ts', {
  eager: true,
});

const collected: QuestionRecord[] = [];
const seenIds = new Set<string>();

for (const mod of Object.values(questionModules)) {
  for (const exportedValue of Object.values(mod)) {
    if (Array.isArray(exportedValue)) {
      for (const item of exportedValue) {
        if (
          item &&
          typeof item === 'object' &&
          'id' in item &&
          'questionText' in item &&
          'options' in item &&
          !seenIds.has(String((item as QuestionRecord).id))
        ) {
          seenIds.add(String((item as QuestionRecord).id));
          collected.push(item as QuestionRecord);
        }
      }
    }
  }
}

export const ALL_INITIAL_QUESTIONS: QuestionRecord[] = collected.sort((a, b) =>
  a.code.localeCompare(b.code),
);