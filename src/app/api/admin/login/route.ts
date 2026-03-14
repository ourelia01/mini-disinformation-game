import { NextResponse, type NextRequest } from 'next/server';
import { adminLoginSchema } from '@/lib/validation';
import { setAdminSession, verifyAdminPasscode } from '@/lib/auth';

export async function POST(request: NextRequest) {
  const body = await request.json().catch(() => null);
  const parsed = adminLoginSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: 'Invalid input' }, { status: 400 });
  }

  const ok = await verifyAdminPasscode(parsed.data.passcode);
  if (!ok) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  await setAdminSession();
  return NextResponse.json({ ok: true });
}
