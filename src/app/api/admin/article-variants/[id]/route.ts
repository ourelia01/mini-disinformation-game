import { NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { isAdminAuthed } from '@/lib/auth';
import { articleVariantSchema } from '@/lib/validation';

export async function PATCH(
  request: Request,
  { params }: { params: { id: string } }
) {
  if (!(await isAdminAuthed())) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const { id } = params;
  const body = await request.json().catch(() => null);
  const parsed = articleVariantSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: 'Invalid input' }, { status: 400 });
  }

  await prisma.article_variants.update({
    where: { id },
    data: {
      article_id: parsed.data.articleId,
      variant: parsed.data.variantKey,
      title: parsed.data.title,
      description: parsed.data.description ?? null,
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
  await prisma.article_variants.delete({ where: { id } });
  return NextResponse.json({ ok: true });
}
