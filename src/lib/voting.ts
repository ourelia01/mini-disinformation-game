import type { Prisma, VotingQuestionType } from '@prisma/client';
import { prisma } from '@/lib/db';

export type VotingQuestionRecord = {
  id: string;
  sessionId: string;
  prompt: string;
  questionType: VotingQuestionType;
  options: string[];
  required: boolean;
  displayOrder: number;
};

export type QuestionTally = {
  id: string;
  prompt: string;
  type: VotingQuestionType;
  options: string[];
  required: boolean;
  totalResponses: number;
  optionTallies: Array<{ option: string; count: number; percentage: number }>;
  freeResponseCount: number;
};

export function coerceQuestionOptions(raw: unknown): string[] {
  if (!raw) return [];
  if (Array.isArray(raw)) {
    const arr = raw as Prisma.JsonArray;
    const converted: string[] = [];
    for (const entry of arr) {
      if (typeof entry === 'string' && entry.length > 0) {
        converted.push(entry);
        continue;
      }
      if (entry == null) {
        continue;
      }
      const text = String(entry);
      if (text.length > 0) {
        converted.push(text);
      }
    }
    return converted;
  }
  return [];
}

type VotingQuestionRow = {
  id: string;
  session_id: string;
  prompt: string;
  question_type: VotingQuestionType;
  options: Prisma.JsonValue;
  required: boolean;
  display_order: number;
};

export function serializeVotingQuestion(question: VotingQuestionRow): VotingQuestionRecord {
  return {
    id: question.id,
    sessionId: question.session_id,
    prompt: question.prompt,
    questionType: question.question_type,
    options: coerceQuestionOptions(question.options ?? null),
    required: question.required,
    displayOrder: question.display_order,
  };
}

export function normalizeVoteSelections(value: Prisma.JsonValue | string | string[]): string[] {
  if (typeof value === 'string') {
    return value ? [value] : [];
  }
  if (Array.isArray(value)) {
    return (value as Prisma.JsonArray).filter(
      (entry): entry is string => typeof entry === 'string' && entry.length > 0
    );
  }
  return [];
}

export function normalizeFreeResponse(value: Prisma.JsonValue | string | string[]): string | null {
  if (typeof value === 'string') {
    const trimmed = value.trim();
    return trimmed.length ? trimmed : null;
  }
  if (Array.isArray(value)) {
    const arr = normalizeVoteSelections(value);
    const first = arr.find((entry) => entry.trim().length > 0);
    return first ?? null;
  }
  if (typeof value === 'number' || typeof value === 'boolean') {
    return String(value);
  }
  return null;
}

export function buildTallies(
  questions: VotingQuestionRecord[],
  votes: Array<{ question_id: string; response: Prisma.JsonValue }>
): QuestionTally[] {
  const map = new Map<string, QuestionTally & { counts: Map<string, number> }>();

  for (const question of questions) {
    const counts = new Map<string, number>();
    for (const option of question.options) {
      counts.set(option, 0);
    }
    map.set(question.id, {
      id: question.id,
      prompt: question.prompt,
      type: question.questionType,
      options: question.options,
      required: question.required,
      totalResponses: 0,
      optionTallies: [],
      freeResponseCount: 0,
      counts,
    });
  }

  for (const vote of votes) {
    const bucket = map.get(vote.question_id);
    if (!bucket) continue;

    if (bucket.type === 'free_response') {
      const text = normalizeFreeResponse(vote.response);
      if (text) {
        bucket.totalResponses += 1;
        bucket.freeResponseCount += 1;
      }
      continue;
    }

    const selections = normalizeVoteSelections(vote.response);
    if (!selections.length) continue;

    const uniqueSelections = Array.from(new Set(selections)).filter((selection) => bucket.counts.has(selection));
    if (!uniqueSelections.length) continue;

    bucket.totalResponses += 1;
    for (const selection of uniqueSelections) {
      bucket.counts.set(selection, (bucket.counts.get(selection) ?? 0) + 1);
    }
  }

  return questions.map((question) => {
    const bucket = map.get(question.id)!;
    const total = bucket.totalResponses || 0;
    const optionTallies = question.options.map((option) => {
      const count = bucket.counts.get(option) ?? 0;
      const percentage = total > 0 ? (count / total) * 100 : 0;
      return { option, count, percentage };
    });
    return {
      id: question.id,
      prompt: question.prompt,
      type: question.questionType,
      options: question.options,
      required: question.required,
      totalResponses: total,
      optionTallies,
      freeResponseCount: bucket.freeResponseCount,
    };
  });
}

export async function getSessionVotingTallies(sessionId: string): Promise<QuestionTally[]> {
  const [questions, votes] = await Promise.all([
    prisma.voting_questions.findMany({
      where: { session_id: sessionId },
      orderBy: [{ display_order: 'asc' }, { created_at: 'asc' }],
    }),
    (prisma as unknown as VotingVotesFindDelegate).voting_votes.findMany({
      where: { session_id: sessionId },
      select: { question_id: true, response: true },
    }),
  ]);

  if (questions.length === 0) {
    return [];
  }

  const serialized = questions.map(serializeVotingQuestion);
  return buildTallies(serialized, votes);
}

type VotingVotesFindDelegate = {
  voting_votes: {
    findMany: (args: {
      where: { session_id: string };
      select: { question_id: true; response: true };
    }) => Prisma.PrismaPromise<Array<{ question_id: string; response: Prisma.JsonValue }>>;
  };
};

export function formatVoteValueForStorage(
  question: VotingQuestionRecord,
  rawValue: string | string[]
): string | string[] {
  if (question.questionType === 'free_response') {
    const text = typeof rawValue === 'string' ? rawValue : rawValue.join(' ');
    return text.trim();
  }

  const selections = normalizeVoteSelections(rawValue);
  if (!selections.length) {
    throw new Error('Selection required');
  }

  const validSelections = selections.filter((selection) => question.options.includes(selection));
  if (!validSelections.length) {
    throw new Error('Invalid selection');
  }

  // Currently voting questions only support single selection inputs, so we take the first valid option.
  return validSelections[0];
}
