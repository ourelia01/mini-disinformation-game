'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useSessionUpdates } from '@/hooks/useSessionUpdates';

type SessionPayload = {
  session: {
    id: string;
    name: string;
    joinCode: string;
    phase: string;
    status: string;
    infoMessage?: string | null;
    contextBlurb?: string | null;
    lastUpdated?: string | null;
  };
};

export default function SessionGatePage() {
  const [data, setData] = useState<SessionPayload | null>(null);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const lastLoadedRef = useRef<string | null>(null);
  const { event, connected } = useSessionUpdates('/api/session/updates');

  const load = useCallback(async () => {
    try {
      const res = await fetch('/api/session/me', { cache: 'no-store' });
      if (!res.ok) throw new Error('Unable to load session');
      const json = (await res.json()) as SessionPayload;
      setData(json);
      lastLoadedRef.current = json.session.lastUpdated ?? null;
      setError('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load session');
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    const timer = setInterval(() => {
      void load();
    }, connected ? 30000 : 8000);
    return () => {
      clearInterval(timer);
    };
  }, [connected, load]);

  useEffect(() => {
    if (!event) return;
    if (event.message && (event.reason === 'phase-change' || event.reason === 'reset')) {
      setNotice(event.message);
    }
    if (event.lastUpdated && event.lastUpdated !== lastLoadedRef.current) {
      void load();
    }
  }, [event, load]);

  useEffect(() => {
    if (!notice) return;
    const timer = setTimeout(() => setNotice(''), 4500);
    return () => clearTimeout(timer);
  }, [notice]);

  const phase = data?.session.phase ?? 'intro';
  const ready = phase === 'stage1' || phase === 'stage2' || phase === 'voting' || phase === 'results';

  return (
    <div className="min-h-screen bg-[var(--background)]">
      <div className="mx-auto flex w-full max-w-3xl flex-col gap-6 px-6 py-16">
        {notice ? (
          <div className="rounded-2xl border border-[var(--accent)]/40 bg-[var(--accent)]/10 px-4 py-3 text-sm font-semibold" style={{ color: 'var(--accent)' }}>
            {notice}
          </div>
        ) : null}
        <div className="rounded-3xl border border-[var(--border)] bg-[var(--surface)] p-8 shadow-sm">
          <p className="text-xs font-semibold uppercase tracking-[0.3em]" style={{ color: 'var(--foreground)', opacity: 0.6 }}>
            Session info
          </p>
          <h1 className="mt-4 text-3xl font-semibold" style={{ color: 'var(--foreground)' }}>
            {data?.session.name ?? 'Loading…'}
          </h1>
          <p className="mt-2 text-sm" style={{ color: 'var(--foreground)', opacity: 0.8 }}>
            Join code: <span className="font-mono text-base">{data?.session.joinCode ?? '•••'}</span>
          </p>
          <div className="mt-4 text-sm" style={{ color: 'var(--foreground)', opacity: 0.85 }}>
            {data?.session.infoMessage ?? 'Wait here until your facilitator opens Stage 1.'}
          </div>
          {ready ? (
            <div className="mt-6 inline-flex flex-wrap gap-3">
              <Link href="/articles" className="btn">
                Enter Stage {phase === 'stage2' ? '2' : '1'}
              </Link>
              {(phase === 'voting' || phase === 'results') && (
                <Link href="/voting" className="btn btn-secondary">
                  Go to voting
                </Link>
              )}
              {phase === 'results' ? (
                <Link href="/results" className="btn btn-outline">
                  View results
                </Link>
              ) : null}
            </div>
          ) : (
            <p className="mt-6 text-sm font-semibold" style={{ color: 'var(--foreground)', opacity: 0.7 }}>
              Waiting for admin · current phase: {phase}
            </p>
          )}
        </div>

        <PhaseTimeline phase={phase} />
        {data?.session.contextBlurb ? (
          <div className="rounded-3xl border border-dashed border-[var(--border)] bg-[var(--surface-muted)]/60 p-6 text-sm" style={{ color: 'var(--foreground)' }}>
            {data.session.contextBlurb}
          </div>
        ) : null}
        {error ? <p className="text-sm text-rose-600">{error}</p> : null}
      </div>
    </div>
  );
}

function PhaseTimeline({ phase }: { phase: string }) {
  const steps = [
    { id: 'intro', label: 'Session info' },
    { id: 'stage1', label: 'Stage 1' },
    { id: 'stage2', label: 'Stage 2' },
    { id: 'voting', label: 'Voting' },
    { id: 'results', label: 'Results' },
  ];

  const currentIndex = steps.findIndex((step) => step.id === phase);

  return (
    <div className="rounded-3xl border border-[var(--border)] bg-[var(--surface)] p-6">
      <p className="text-sm font-semibold" style={{ color: 'var(--foreground)' }}>
        Session timeline
      </p>
      <div className="mt-4 flex flex-wrap gap-4">
        {steps.map((step, index) => {
          const state =
            currentIndex > index ? 'complete' : currentIndex === index ? 'active' : 'pending';
          return (
            <div key={step.id} className="flex items-center gap-2">
              <span
                className={`flex h-6 w-6 items-center justify-center rounded-full text-xs font-semibold ${
                  state === 'complete'
                    ? 'bg-[var(--accent)] text-[var(--accent-foreground)]'
                    : state === 'active'
                      ? 'border border-[var(--accent)] text-[var(--accent)]'
                      : 'border border-[var(--border)] text-[var(--foreground)]/60'
                }`}
              >
                {index + 1}
              </span>
              <span className="text-sm" style={{ color: 'var(--foreground)', opacity: state === 'pending' ? 0.6 : 1 }}>
                {step.label}
              </span>
              {index < steps.length - 1 ? (
                <span className="text-sm" style={{ color: 'var(--foreground)', opacity: 0.2 }}>
                  ···
                </span>
              ) : null}
            </div>
          );
        })}
      </div>
    </div>
  );
}
