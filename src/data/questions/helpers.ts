import type { OptionKey, QuestionDifficulty, QuestionRecord, QuestionType } from '@/types';

export interface RawQuestionDraft {
  code: string;
  groupCode:
    | 'G01'
    | 'G02'
    | 'G03'
    | 'G04'
    | 'G05'
    | 'G06'
    | 'G07'
    | 'G08'
    | 'G09'
    | 'G10'
    | 'G11'
    | 'G12'
    | 'G13'
    | 'G14'
    | 'G15'
    | 'G16'
    | 'G17'
    | 'G18'
    | 'G19'
    | 'G20'
    | 'G21'
    | 'G22'
    | 'G23';
  lessonName: string;
  questionText: string;
  correctText: string;
  distractors: [string, string, string];
  explanation: string;
  wrongOptionsNote: string;
  difficulty: QuestionDifficulty;
  questionType: QuestionType;
  referenceSource: string;
  pageNumber: string;
}

const KEYS: OptionKey[] = ['A', 'B', 'C', 'D'];
const NON_CYCLIC_SLOTS = [1, 3, 0, 2, 2, 0, 3, 1, 0, 2, 1, 3, 3, 1, 2, 0, 1, 0, 3, 2];

export function buildQuestionRecord(item: RawQuestionDraft, index: number): QuestionRecord {
  const codeNum = parseInt(item.code.split('-')[1] || String(index + 1), 10) || index + 1;
  const groupNum = parseInt(item.groupCode.replace('G', ''), 10) || 1;
  const slot = NON_CYCLIC_SLOTS[(codeNum + groupNum * 5) % NON_CYCLIC_SLOTS.length];
  const correctOption = KEYS[slot];
  const texts = [...item.distractors];
  texts.splice(slot, 0, item.correctText);

  return {
    id: `q-${item.code}`,
    code: item.code,
    groupId: `group-${item.groupCode}`,
    groupCode: item.groupCode,
    lessonName: item.lessonName,
    questionType: item.questionType,
    questionText: item.questionText,
    options: {
      A: texts[0],
      B: texts[1],
      C: texts[2],
      D: texts[3],
    },
    correctOption,
    explanation: item.explanation,
    wrongOptionsNote: item.wrongOptionsNote,
    difficulty: item.difficulty,
    referenceSource: item.referenceSource,
    pageNumber: item.pageNumber,
    isReviewed: true,
  };
}
