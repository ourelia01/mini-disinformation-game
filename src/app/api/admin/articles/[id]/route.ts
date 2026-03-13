import { NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { isAdminAuthed } from '@/lib/auth';
import { articleSchema } from '@/lib/validation';

export async function PATCH(
  request: Request,
  { params }: { params: { id: string } }
) {
  if (!(await isAdminAuthed())) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const { id } = params;
  const body = await request.json().catch(() => null);
  const parsed = articleSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: 'Invalid input' }, { status: 400 });
  }

  await prisma.articles.update({
    where: { id },
    data: {
      slug: parsed.data.slug,
      title: parsed.data.title,
      topic_tag: parsed.data.topicTag,
      stage_num: parsed.data.stageNum,
      task: parsed.data.task,
      body_md: parsed.data.bodyMd,
    },
  });

  return NextResponse.json({ ok: true });
}

export async function DELETE(
  request: Request,
  { params }: { params: { id: string } }
) {
  if (!(await isAdminAuthed())) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const { id } = params;
  await prisma.articles.delete({ where: { id } });
  return NextResponse.json({ ok: true });
}
