'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import Link from 'next/link';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { useSessionUpdates } from '@/hooks/useSessionUpdates';
import { isPhaseAheadOfStage, type SessionPhaseKey } from '@/lib/session-phase';

type ArticlePayload = {
  phase: string;
  article: { id: string; slug: string; topicTag: string; title: string; stage: number; task: string | null };
  variant: { id: string; title: string; description: string | null; bodyMd: string };
  comments: Array<{
    id: string;
    body: string | null;
    createdAt: string;
    displayName: string;
    realName: string | null;
  }>;
  lastUpdated?: string;
};

type RedirectReason =
  | 'intro'
  | 'stage1-rollback'
  | 'voting'
  | 'results'
  | `phase-mismatch-${SessionPhaseKey}`
  | 'phase-mismatch-unknown';

type RedirectPlan = {
  reason: RedirectReason;
  timerId: number;
};

type MismatchConfig = {
  reason: RedirectReason;
  target: string;
  delay: number;
  message: string;
};

const mismatchRedirects: Record<SessionPhaseKey, MismatchConfig> & { default: MismatchConfig } = {
  intro: {
    reason: 'phase-mismatch-intro',
    target: '/session',
    delay: 1500,
    message: 'Session returned to Intro. Redirecting you.',
  },
  stage1: {
    reason: 'phase-mismatch-stage1',
    target: '/articles',
    delay: 2000,
    message: 'Facilitator rolled back to Stage 1. Redirecting you.',
  },
  stage2: {
    reason: 'phase-mismatch-stage2',
    target: '/articles',
    delay: 1600,
    message: 'Stage 2 opened. Loading your next assignment.',
  },
  voting: {
    reason: 'phase-mismatch-voting',
    target: '/voting',
    delay: 1000,
    message: 'Voting opened. Redirecting you.',
  },
  results: {
    reason: 'phase-mismatch-results',
    target: '/results',
    delay: 1000,
    message: 'Results are live. Redirecting you.',
  },
  default: {
    reason: 'phase-mismatch-unknown',
    target: '/articles',
    delay: 1500,
    message: 'Session phase changed. Redirecting you.',
  },
};

export default function ArticleDetailPage() {
  const params = useParams<{ id: string }>();
  const articleId = params.id;
  const router = useRouter();
  const [data, setData] = useState<ArticlePayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [comment, setComment] = useState('');
  const [error, setError] = useState('');
  const [loadError, setLoadError] = useState('');
  const [refreshIndex, setRefreshIndex] = useState(0);
  const [needsAuth, setNeedsAuth] = useState(false);
  const [phaseNotice, setPhaseNotice] = useState('');
  const [commentLocked, setCommentLocked] = useState(false);
  const lastLoadedRef = useRef<string | null>(null);
  const mismatchRedirectRef = useRef(false);
  const redirectPlanRef = useRef<RedirectPlan | null>(null);
  const articleStageRef = useRef<number | null>(null);
  const { event } = useSessionUpdates('/api/session/updates');
  const triggerReload = useCallback(() => {
    if (mismatchRedirectRef.current) return;
    setRefreshIndex((prev) => prev + 1);
  }, []);

  const scheduleRedirect = useCallback(
    (reason: RedirectReason, target: string, delayMs: number) => {
      const currentPlan = redirectPlanRef.current;
      if (currentPlan && currentPlan.reason === reason) {
        return;
      }
      if (currentPlan) {
        window.clearTimeout(currentPlan.timerId);
      }
      if (delayMs <= 0) {
        redirectPlanRef.current = null;
        router.replace(target);
        return;
      }
      const timerId = window.setTimeout(() => {
        redirectPlanRef.current = null;
        router.replace(target);
      }, delayMs);
      redirectPlanRef.current = { reason, timerId };
    },
    [router]
  );

  const cancelRedirect = useCallback((reasons?: RedirectReason | RedirectReason[]) => {
    const currentPlan = redirectPlanRef.current;
    if (!currentPlan) return;
    const allowed = reasons ? (Array.isArray(reasons) ? reasons : [reasons]) : null;
    if (!allowed || allowed.includes(currentPlan.reason)) {
      window.clearTimeout(currentPlan.timerId);
      redirectPlanRef.current = null;
    }
  }, []);

  const handlePhaseMismatch = useCallback(
    (phase?: string, options?: { message?: string }) => {
      const config = (phase && mismatchRedirects[phase as SessionPhaseKey]) || mismatchRedirects.default;
      const message = options?.message ?? config.message;
      mismatchRedirectRef.current = true;
      setPhaseNotice(message);
      setLoadError(message);
      setNeedsAuth(false);
      setData(null);
      setCommentLocked(true);
      scheduleRedirect(config.reason, config.target, config.delay);
    },
    [scheduleRedirect]
  );

  useEffect(() => {
    let ignore = false;
    const loadArticle = async () => {
      if (mismatchRedirectRef.current) {
        setLoading(false);
        return;
      }
      setLoading(true);
      setLoadError('');
      try {
        const res = await fetch(`/api/articles/${articleId}`);
        if (!res.ok) {
          if (ignore) return;
          if (res.status === 401) {
            setLoadError('Your session expired. Rejoin to read this article.');
            setNeedsAuth(true);
          } else if (res.status === 404) {
            setLoadError('Article not found for your current stage.');
            setNeedsAuth(false);
          } else if (res.status === 409) {
            let payload: { phase?: string; error?: string } = {};
            try {
              payload = await res.json();
            } catch {
              payload = {};
            }
            handlePhaseMismatch(payload.phase);
            return;
          } else {
            setLoadError('Unable to load article. Please refresh.');
            setNeedsAuth(false);
          }
          setData(null);
          return;
        }

        const json = (await res.json()) as ArticlePayload;
        if (ignore) return;
        if (json.article.stage === 1 && isPhaseAheadOfStage(json.phase, json.article.stage)) {
          handlePhaseMismatch(json.phase);
          return;
        }
        setData(json);
        articleStageRef.current = json.article.stage;
        lastLoadedRef.current = json.lastUpdated ?? null;
        setLoadError('');
        setNeedsAuth(false);
      } catch {
        if (ignore) return;
        setLoadError('Unable to load article. Please refresh.');
        setNeedsAuth(false);
        setData(null);
      } finally {
        if (!ignore) {
          setLoading(false);
        }
      }
    };
    if (articleId && !mismatchRedirectRef.current) {
      void loadArticle();
    }
    return () => {
      ignore = true;
    };
  }, [articleId, refreshIndex, handlePhaseMismatch]);

  useEffect(() => {
    articleStageRef.current = data?.article.stage ?? null;
  }, [data?.article.stage]);

  useEffect(() => {
    if (!event) return;

    if (event.message && (event.reason === 'phase-change' || event.reason === 'reset')) {
      setPhaseNotice(event.message);
    }

    const newPhase = event.phase;
    if (newPhase) {
      setData((prev) => {
        if (!prev || prev.phase === newPhase) {
          return prev;
        }
        return { ...prev, phase: newPhase };
      });

      const currentArticleStage = articleStageRef.current;
      if (currentArticleStage !== null && isPhaseAheadOfStage(newPhase, currentArticleStage)) {
        handlePhaseMismatch(newPhase);
        return;
      }

      if (newPhase === 'intro') {
        setPhaseNotice('Session returned to Intro. Copy any notes; sending you back to the lobby.');
        setCommentLocked(true);
        scheduleRedirect('intro', '/session', 1800);
        return;
      }

      if (newPhase === 'stage1' && currentArticleStage === 2) {
        setPhaseNotice('Facilitator rolled back to Stage 1. Comments are now disabled.');
        setCommentLocked(true);
        scheduleRedirect('stage1-rollback', '/articles', 2500);
      }

      if (newPhase === 'stage2') {
        setCommentLocked(false);
        cancelRedirect(['intro', 'stage1-rollback']);
      }

      if (newPhase === 'voting') {
        setPhaseNotice('Voting opened. Redirecting you.');
        scheduleRedirect('voting', '/voting', 1200);
        return;
      }

      if (newPhase === 'results') {
        setPhaseNotice('Results are live. Redirecting you.');
        scheduleRedirect('results', '/results', 1200);
        return;
      }
    }

    if (event.lastUpdated && event.lastUpdated !== lastLoadedRef.current) {
      triggerReload();
    }
  }, [event, triggerReload, scheduleRedirect, cancelRedirect, handlePhaseMismatch]);

  useEffect(() => () => {
    cancelRedirect();
  }, [cancelRedirect]);

  useEffect(() => {
    if (!phaseNotice) return;
    const timer = setTimeout(() => setPhaseNotice(''), 6000);
    return () => clearTimeout(timer);
  }, [phaseNotice]);

  const submitComment = async () => {
    if (!comment.trim()) return;
    setError('');
    const res = await fetch(`/api/articles/${articleId}/comments`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ body: comment }),
    });
    if (!res.ok) {
      const err = await res.json();
      setError(err.error || 'Unable to post');
      return;
    }
    setComment('');
    triggerReload();
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-[var(--background)]">
        <div className="mx-auto max-w-3xl px-6 py-10 text-sm" style={{ color: 'var(--foreground)', opacity: 0.7 }}>
          Loading article...
        </div>
      </div>
    );
  }

  if (!data) {
    return (
      <div className="min-h-screen bg-[var(--background)]">
        <div className="mx-auto max-w-3xl px-6 py-10 text-sm" style={{ color: 'var(--foreground)', opacity: 0.8 }}>
          {phaseNotice ? (
            <div className="mb-4 rounded-2xl border border-[var(--accent)]/40 bg-[var(--accent)]/10 px-4 py-2 text-sm font-semibold" style={{ color: 'var(--accent)' }}>
              {phaseNotice}
            </div>
          ) : null}
          {loadError || 'Article not available.'}
          {needsAuth ? (
            <div className="mt-4">
              <Link
                className="inline-flex rounded-lg bg-[var(--accent)] px-3 py-1.5 text-xs font-semibold text-[var(--accent-foreground)]"
                href={`/join?redirect=/article/${articleId}`}
              >
                Rejoin session
              </Link>
            </div>
          ) : null}
        </div>
      </div>
    );
  }

  const stage2Active = data.phase === 'stage2';
  const canComment = stage2Active && !commentLocked;

  return (
    <div className="min-h-screen bg-[var(--background)]">
      <div className="mx-auto flex w-full max-w-3xl flex-col gap-8 px-6 py-10">
        {phaseNotice ? (
          <div className="rounded-2xl border border-[var(--accent)]/40 bg-[var(--accent)]/10 px-4 py-2 text-sm font-semibold" style={{ color: 'var(--accent)' }}>
            {phaseNotice}
          </div>
        ) : null}
        <div className="flex items-center justify-between">
          <Link className="text-sm font-semibold" style={{ color: 'var(--foreground)' }} href="/session">
            Back to overview
          </Link>
          <span className="text-xs uppercase tracking-[0.2em]" style={{ color: 'var(--foreground)', opacity: 0.6 }}>
            Stage {data.article.stage}
          </span>
        </div>

        <article className="rounded-3xl border border-[var(--border)] bg-[var(--surface)] p-8 shadow-sm">
          <p className="text-xs font-semibold uppercase tracking-[0.2em]" style={{ color: 'var(--foreground)', opacity: 0.65 }}>
            {data.article.topicTag}
          </p>
          <h1 className="mt-3 text-3xl font-semibold" style={{ color: 'var(--foreground)' }}>
            {data.variant.title}
          </h1>
          {data.variant.description ? (
            <p className="mt-2 text-sm" style={{ color: 'var(--foreground)', opacity: 0.75 }}>
              {data.variant.description}
            </p>
          ) : null}
          {data.article.task ? (
            <p className="mt-4 font-semibold" style={{ color: 'var(--accent)', fontSize: 'var(--fs-sm)' }}>
              {data.article.task}
            </p>
          ) : null}
          <div className="mt-6 space-y-4 text-sm leading-6" style={{ color: 'var(--foreground)', opacity: 0.9 }}>
            <ReactMarkdown remarkPlugins={[remarkGfm]}>
              {data.variant.bodyMd}
            </ReactMarkdown>
          </div>
        </article>

        {stage2Active ? (
          <div className="rounded-3xl border border-[var(--border)] bg-[var(--surface)] p-6 shadow-sm">
            <h2 className="text-lg font-semibold" style={{ color: 'var(--foreground)' }}>
              Discussion
            </h2>
            <p className="mt-1 text-sm" style={{ color: 'var(--foreground)', opacity: 0.7 }}>
              Everyone is anonymous in Stage 2. Keep notes on narratives you see.
            </p>
            <div className="mt-4 flex flex-col gap-3">
              <textarea
                className="min-h-[120px] w-full rounded-lg border border-[var(--border)] bg-[var(--background)] px-3 py-2 text-sm"
                value={comment}
                onChange={(event) => setComment(event.target.value)}
                placeholder="Write a new comment"
                disabled={!canComment}
              />
              {commentLocked ? (
                <p className="text-xs text-amber-600">Comments are paused while the facilitator adjusts the phase.</p>
              ) : null}
              {error ? <p className="text-sm text-rose-600">{error}</p> : null}
              <button
                className="self-start btn"
                onClick={submitComment}
                disabled={!canComment}
              >
                {canComment ? 'Post comment' : 'Comments paused'}
              </button>
            </div>

            <div className="mt-6 flex flex-col gap-4">
              {data.comments.length === 0 ? (
                <p className="text-sm" style={{ color: 'var(--foreground)', opacity: 0.6 }}>
                  No comments yet.
                </p>
              ) : null}
              {data.comments.map((commentItem) => (
                <CommentCard key={commentItem.id} comment={commentItem} />
              ))}
            </div>
          </div>
        ) : (
          <div className="rounded-3xl border border-[var(--border)] bg-[var(--surface)] p-6 text-sm" style={{ color: 'var(--foreground)', opacity: 0.75 }}>
            Commenting opens once Stage 2 begins.
          </div>
        )}
      </div>
    </div>
  );
}
function CommentCard({ comment }: { comment: ArticlePayload['comments'][number] }) {
  return (
    <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface-muted)]/60 p-4">
      <div className="flex items-center justify-between text-xs" style={{ color: 'var(--foreground)', opacity: 0.7 }}>
        <span className="font-semibold text-sm" style={{ color: 'var(--foreground)' }}>
          {comment.displayName}
        </span>
        <span>{new Date(comment.createdAt).toLocaleString()}</span>
      </div>
      <p className="mt-2 text-sm" style={{ color: 'var(--foreground)' }}>
        {comment.body ?? '[deleted]'}
      </p>
    </div>
  );
}
