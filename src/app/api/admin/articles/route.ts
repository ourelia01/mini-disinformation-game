import { NextResponse, type NextRequest } from 'next/server';
import { prisma } from '@/lib/db';
import { isAdminAuthed } from '@/lib/auth';
import { articleSchema } from '@/lib/validation';

export async function GET() {
  if (!(await isAdminAuthed())) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const articles = await prisma.articles.findMany({
    orderBy: { stage_num: 'asc' },
  });
  return NextResponse.json({ articles });
}

export async function POST(request: NextRequest) {
  if (!(await isAdminAuthed())) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const body = await request.json().catch(() => null);
  const parsed = articleSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: 'Invalid input' }, { status: 400 });
  }

  const article = await prisma.articles.create({
    data: {
      slug: parsed.data.slug,
      title: parsed.data.title,
      topic_tag: parsed.data.topicTag,
      stage_num: parsed.data.stageNum,
      task: parsed.data.task,
      body_md: parsed.data.bodyMd,
    },
  });

  return NextResponse.json({ id: article.id });
}
