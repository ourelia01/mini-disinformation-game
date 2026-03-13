'use client';

import Link from 'next/link';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useSessionUpdates } from '@/hooks/useSessionUpdates';

type ArticleSummary = {
  articleId: string;
  slug: string;
  topicTag: string;
  stage: number;
  task: string | null;
  title: string;
  description: string | null;
};

type ArticlesResponse = {
  phase: string;
  articles: ArticleSummary[];
  lastUpdated?: string;
};

export default function ArticlesPage() {
  const [articles, setArticles] = useState<ArticleSummary[]>([]);
  const [phase, setPhase] = useState('intro');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const router = useRouter();
  const lastLoadedRef = useRef<string | null>(null);
  const { event, connected } = useSessionUpdates('/api/session/updates');

  const load = useCallback(async () => {
    try {
      const res = await fetch('/api/articles', { cache: 'no-store' });
      if (!res.ok) {
        throw new Error(res.status === 401 ? 'Please rejoin your session.' : 'Unable to load articles.');
      }
      const data = (await res.json()) as Partial<ArticlesResponse>;
      setPhase(data.phase ?? 'intro');
      setArticles(data.articles ?? []);
      if (data.lastUpdated) {
        lastLoadedRef.current = data.lastUpdated;
      }
      setError('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load articles.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    setLoading(true);
    void load();
  }, [load]);

  useEffect(() => {
    const timer = setInterval(() => {
      void load();
    }, connected ? 30000 : 9000);
    return () => clearInterval(timer);
  }, [connected, load]);

  useEffect(() => {
    if (!event) return;
    let redirectTimer: number | null = null;
    if (event.message && (event.reason === 'phase-change' || event.reason === 'reset')) {
      setNotice(event.message);
    }
    if (event.phase) {
      setPhase(event.phase);
      if (event.phase === 'intro') {
        setArticles([]);
        redirectTimer = window.setTimeout(() => router.replace('/session'), 1500);
        return () => {
          if (redirectTimer) {
            window.clearTimeout(redirectTimer);
          }
        };
      }
      if (event.phase === 'voting') {
        router.replace('/voting');
        return;
      }
      if (event.phase === 'results') {
        router.replace('/results');
        return;
      }
    }
    if (event.lastUpdated && event.lastUpdated !== lastLoadedRef.current) {
      setLoading(true);
      void load();
    }
    return () => {
      if (redirectTimer) {
        window.clearTimeout(redirectTimer);
      }
    };
  }, [event, load, router]);

  useEffect(() => {
    if (!notice) return;
    const timer = setTimeout(() => setNotice(''), 4000);
    return () => clearTimeout(timer);
  }, [notice]);

  const showRedirect = phase === 'voting' || phase === 'results';

  const shouldAutoOpen = phase === 'stage1' && articles.length > 0;

  useEffect(() => {
    if (!loading && shouldAutoOpen) {
      router.replace(`/article/${articles[0].articleId}`);
    }
  }, [articles, loading, router, shouldAutoOpen]);

  return (
    <div className="min-h-screen bg-[var(--background)]">
      <div className="mx-auto flex w-full max-w-3xl flex-col gap-6 px-6 py-10">
        {notice ? (
          <div className="rounded-2xl border border-[var(--accent)]/40 bg-[var(--accent)]/10 px-4 py-2 text-sm font-semibold" style={{ color: 'var(--accent)' }}>
            {notice}
          </div>
        ) : null}
        <div className="flex items-center justify-between">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.3em]" style={{ color: 'var(--foreground)', opacity: 0.6 }}>
              Reading stage
            </p>
            <h1 className="mt-2 text-2xl font-semibold" style={{ color: 'var(--foreground)' }}>
              {phaseLabel(phase)}
            </h1>
          </div>
          <Link className="text-sm font-semibold" style={{ color: 'var(--foreground)' }} href="/session">
            Session info
          </Link>
        </div>

        {error ? (
          <div className="rounded-2xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800">
            {error}
          </div>
        ) : null}

        {showRedirect ? (
          <NextStepCard phase={phase} />
        ) : shouldAutoOpen ? (
          <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-6 text-sm" style={{ color: 'var(--foreground)', opacity: 0.7 }}>
            Opening your Stage 1 article…
          </div>
        ) : (
          <ArticleGrid articles={articles} loading={loading} />
        )}
      </div>
    </div>
  );
}

function ArticleGrid({ articles, loading }: { articles: ArticleSummary[]; loading: boolean }) {
  if (loading) {
    return (
      <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-6 text-sm" style={{ color: 'var(--foreground)', opacity: 0.7 }}>
        Loading your assignment…
      </div>
    );
  }

  if (!articles.length) {
    return (
      <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-6 text-sm" style={{ color: 'var(--foreground)', opacity: 0.7 }}>
        No article is available yet. Check back once the facilitator opens the next stage.
      </div>
    );
  }

  return (
    <div className="grid gap-4">
      {articles.map((article) => (
        <Link
          key={article.articleId}
          href={`/article/${article.articleId}`}
          className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-6 transition hover:-translate-y-0.5 hover:border-[var(--accent)]/30"
        >
          <p className="text-xs font-semibold uppercase tracking-[0.3em]" style={{ color: 'var(--foreground)', opacity: 0.65 }}>
            Stage {article.stage} · {article.topicTag}
          </p>
          <h2 className="mt-2 text-xl font-semibold" style={{ color: 'var(--foreground)' }}>
            {article.title}
          </h2>
          {article.description ? (
            <p className="mt-2 text-sm" style={{ color: 'var(--foreground)', opacity: 0.75 }}>
              {article.description}
            </p>
          ) : null}
        </Link>
      ))}
    </div>
  );
}

function NextStepCard({ phase }: { phase: string }) {
  const isVoting = phase === 'voting';
  const link = isVoting ? '/voting' : '/results';
  const label = isVoting ? 'Go to voting' : 'See final comparison';

  return (
    <div className="rounded-3xl border border-[var(--border)] bg-[var(--surface)] p-8 text-sm" style={{ color: 'var(--foreground)' }}>
      <p className="font-semibold">
        {isVoting ? 'Voting is open' : 'Reading is complete'}
      </p>
      <p className="mt-2" style={{ opacity: 0.75 }}>
        {isVoting
          ? 'Share your vote before the facilitator reveals both variants.'
          : 'Review both variants side by side and get the thank-you message.'}
      </p>
      <Link
        href={link}
        className="mt-4 btn"
      >
        {label}
      </Link>
    </div>
  );
}

function phaseLabel(phase: string) {
  switch (phase) {
    case 'stage1':
      return 'Stage 1 · observe the setup';
    case 'stage2':
      return 'Stage 2 · join the comments';
    case 'voting':
      return 'Voting phase';
    case 'results':
      return 'Results & reveal';
    default:
      return 'Waiting on facilitator';
  }
}
