import { NextResponse, type NextRequest } from 'next/server';
import { isAdminAuthed } from '@/lib/auth';
import { getAdminSessionDetail } from '@/lib/admin-sessions';

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  if (!(await isAdminAuthed())) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const { id } = await context.params;
  const detail = await getAdminSessionDetail(id);
  if (!detail) {
    return NextResponse.json({ error: 'Session not found' }, { status: 404 });
  }

  return NextResponse.json(detail);
}
