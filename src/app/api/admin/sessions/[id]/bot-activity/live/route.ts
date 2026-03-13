import { NextResponse } from 'next/server';

import { isAdminAuthed } from '@/lib/auth';
import { getLiveBotActivity } from '@/lib/admin-sessions';

export async function GET(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  if (!(await isAdminAuthed())) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const { id } = await context.params;
  const url = new URL(request.url);
  const windowSeconds = Number(url.searchParams.get('windowSeconds'));
  const bucketSeconds = Number(url.searchParams.get('bucketSeconds'));

  const live = await getLiveBotActivity(id, {
    windowSeconds: Number.isFinite(windowSeconds) ? windowSeconds : undefined,
    bucketSeconds: Number.isFinite(bucketSeconds) ? bucketSeconds : undefined,
  });

  if (!live) {
    return NextResponse.json({ error: 'Session not found' }, { status: 404 });
  }

  return NextResponse.json(live);
}
