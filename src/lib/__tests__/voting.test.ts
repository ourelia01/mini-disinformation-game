import { describe, expect, it } from 'vitest';

import type { VotingQuestionRecord } from '@/lib/voting';
import { buildTallies, coerceQuestionOptions } from '@/lib/voting';

describe('coerceQuestionOptions', () => {
  it('filters nullish items and coerces values to strings', () => {
    const options = coerceQuestionOptions(['One', 2, null, '']);
    expect(options).toEqual(['One', '2']);
  });
});

describe('buildTallies', () => {
  it('counts votes for multiple choice questions', () => {
    const questions: VotingQuestionRecord[] = [
      {
        id: 'q1',
        sessionId: 's1',
        prompt: 'Pick one',
        questionType: 'multiple_choice',
        options: ['A', 'B'],
        required: true,
        displayOrder: 0,
      },
    ];
    const votes = [
      { question_id: 'q1', response: 'A' },
      { question_id: 'q1', response: 'B' },
      { question_id: 'q1', response: 'A' },
    ];

    const [tally] = buildTallies(questions, votes);
    expect(tally.totalResponses).toBe(3);
    expect(tally.optionTallies).toEqual([
      { option: 'A', count: 2, percentage: (2 / 3) * 100 },
      { option: 'B', count: 1, percentage: (1 / 3) * 100 },
    ]);
  });

  it('tracks free-response submissions without options', () => {
    const questions: VotingQuestionRecord[] = [
      {
        id: 'q2',
        sessionId: 's1',
        prompt: 'Share thoughts',
        questionType: 'free_response',
        options: [],
        required: false,
        displayOrder: 1,
      },
    ];
    const votes = [
      { question_id: 'q2', response: 'First' },
      { question_id: 'q2', response: '' },
      { question_id: 'q2', response: ' Second ' },
    ];

    const [tally] = buildTallies(questions, votes);
    expect(tally.totalResponses).toBe(2);
    expect(tally.freeResponseCount).toBe(2);
  });
});
