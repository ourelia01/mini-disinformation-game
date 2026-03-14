import { NextResponse, type NextRequest } from 'next/server';
import { prisma } from '@/lib/db';
import { isAdminAuthed } from '@/lib/auth';
import { articleVariantSchema } from '@/lib/validation';

export async function GET() {
  if (!(await isAdminAuthed())) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const variants = await prisma.article_variants.findMany({
    orderBy: { created_at: 'desc' },
    include: { article: true },
  });
  return NextResponse.json({ variants });
}

export async function POST(request: NextRequest) {
  if (!(await isAdminAuthed())) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const body = await request.json().catch(() => null);
  const parsed = articleVariantSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: 'Invalid input' }, { status: 400 });
  }

  const variant = await prisma.article_variants.create({
    data: {
      article_id: parsed.data.articleId,
      variant: parsed.data.variantKey,
      title: parsed.data.title,
      description: parsed.data.description ?? null,
      body_md: parsed.data.bodyMd,
    },
  });

  return NextResponse.json({ id: variant.id });
}
