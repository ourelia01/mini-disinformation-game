import { NextResponse, type NextRequest } from 'next/server';
import { isAdminAuthed } from '@/lib/auth';
import { prisma } from '@/lib/db';
import { getSessionVotingTallies } from '@/lib/voting';

export async function GET(request: NextRequest) {
  if (!(await isAdminAuthed())) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const url = new URL(request.url);
  const sessionId = url.searchParams.get('sessionId');
  if (!sessionId) {
    return NextResponse.json({ error: 'sessionId required' }, { status: 400 });
  }

  const session = await prisma.sessions.findUnique({
    where: { id: sessionId },
    select: { id: true, name: true },
  });
  if (!session) {
    return NextResponse.json({ error: 'Session not found' }, { status: 404 });
  }

  const tallies = await getSessionVotingTallies(sessionId);

  const header = ['Question', 'Option', 'Count', 'Percentage', 'FreeResponses'];
  const rows: string[][] = [header];

  for (const question of tallies) {
    if (question.optionTallies.length === 0) {
      rows.push([
        question.prompt,
        question.type === 'free_response' ? 'Responses' : '—',
        question.freeResponseCount.toString(),
        '0',
        question.freeResponseCount.toString(),
      ]);
      continue;
    }

    for (const tally of question.optionTallies) {
      rows.push([
        question.prompt,
        tally.option,
        tally.count.toString(),
        tally.percentage.toFixed(2),
        question.type === 'free_response' ? question.freeResponseCount.toString() : '',
      ]);
    }
  }

  const escape = (value: string) => `"${value.replace(/"/g, '""')}"`;
  const csv = rows.map((row) => row.map((cell) => escape(cell ?? '')).join(',')).join('\n');

  const fileName = `session-${session.name.replace(/\s+/g, '-').toLowerCase()}-votes.csv`;
  return new Response(csv, {
    headers: {
      'Content-Type': 'text/csv; charset=utf-8',
      'Content-Disposition': `attachment; filename="${fileName}"`,
    },
  });
}
