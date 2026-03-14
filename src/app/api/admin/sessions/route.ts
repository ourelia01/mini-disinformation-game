import { NextResponse, type NextRequest } from 'next/server';
import { prisma } from '@/lib/db';
import { isAdminAuthed } from '@/lib/auth';
import { sessionCreateSchema } from '@/lib/validation';

export async function GET() {
  if (!(await isAdminAuthed())) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const sessions = await prisma.sessions.findMany({
    orderBy: { created_at: 'desc' },
  });

  return NextResponse.json({
    sessions: sessions.map((session) => ({
      id: session.id,
      name: session.name,
      joinCode: session.join_code,
      phase: session.phase,
      status: session.status,
    })),
  });
}

export async function POST(request: NextRequest) {
  if (!(await isAdminAuthed())) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const body = await request.json().catch(() => null);
  const parsed = sessionCreateSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: 'Invalid input' }, { status: 400 });
  }

  const session = await prisma.sessions.create({
    data: {
      name: parsed.data.name,
      join_code: parsed.data.joinCode,
      status: 'open',
      phase: 'intro',
      phase_opened_at: new Date(),
      phase_history: {
        create: {
          phase: 'intro',
          opened_at: new Date(),
        },
      },
    },
  });

  return NextResponse.json({
    id: session.id,
  });
}
