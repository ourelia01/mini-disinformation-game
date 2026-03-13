import type { comments } from '@prisma/client';

export type CommentWithRelations = comments & {
  participant?: { full_name: string | null; anonymized_label: string | null } | null;
};

export type ResponseComment = {
  id: string;
  body: string | null;
  createdAt: Date;
  parentCommentId: string | null;
  displayName: string;
  realName: string | null;
};

export function formatComments(comments: CommentWithRelations[]): ResponseComment[] {
  return comments.map((comment) => ({
    id: comment.id,
    body: comment.deleted_at ? null : comment.body_md,
    createdAt: comment.created_at,
    parentCommentId: comment.parent_comment_id,
    displayName: comment.participant?.anonymized_label ?? 'Anonymous',
    realName: comment.participant?.full_name ?? null,
  }));
}
