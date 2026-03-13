'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import AdminShell from '../../_components/AdminShell';
import { useSessionUpdates } from '@/hooks/useSessionUpdates';

type SessionDetail = {
  session: {
    id: string;
    name: string;
    joinCode: string;
    phase: string;
    status: string;
    contextBlurb?: string | null;
    lastUpdated?: string | null;
  };
  participants: Array<{
    id: string;
    fullName: string;
    anonymizedLabel: string;
    assignments: Array<{ articleId: string; title: string; stage: number; variant: string }>;
  }>;
  articles: Array<{
    id: string;
    title: string;
    stage: number;
    slug: string;
    task?: string | null;
    bodyMd?: string | null;
    variants: Array<{ id: string; key: string; title: string; description?: string | null }>;
  }>;
  latestComments: Array<{
    id: string;
    participantId: string | null;
    anonymizedLabel: string;
    realName: string | null;
    stage: number;
    createdAt: string;
    articleTitle: string;
    body: string | null;
  }>;
  phases: Array<{ phase: string; openedAt: string | null; closedAt: string | null }>;
};

export default function SessionDetailPage() {
  const router = useRouter();
  const params = useParams<{ id?: string | string[] }>();
  const sessionId = useMemo(() => (Array.isArray(params?.id) ? params?.id[0] : params?.id) ?? '', [params]);

  const [data, setData] = useState<SessionDetail | null>(null);
  const [statusMessage, setStatusMessage] = useState('');
  const [toast, setToast] = useState('');
  const lastLoadedRef = useRef<string | null>(null);
  const toastTimerRef = useRef<number | null>(null);
  const { event: sessionEvent } = useSessionUpdates(
    sessionId ? `/api/admin/sessions/${sessionId}/events` : null,
    { enabled: Boolean(sessionId) }
  );

  const load = useCallback(async () => {
    if (!sessionId) return;
    const res = await fetch(`/api/admin/sessions/${sessionId}`, { credentials: 'include' });
    if (res.status === 401) {
      router.push('/admin/login');
      return;
    }
    if (!res.ok) {
      setStatusMessage('Unable to load session.');
      return;
    }
    const json = (await res.json()) as SessionDetail;
    setData(json);
    lastLoadedRef.current = json.session.lastUpdated ?? null;
    setStatusMessage('');
  }, [router, sessionId]);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    if (!sessionEvent) return;
    if (sessionEvent.message) {
      setToast(sessionEvent.message);
      if (toastTimerRef.current) {
        window.clearTimeout(toastTimerRef.current);
      }
      toastTimerRef.current = window.setTimeout(() => setToast(''), 3600);
    }
    if (sessionEvent.lastUpdated && sessionEvent.lastUpdated !== lastLoadedRef.current) {
      void load();
    }
  }, [sessionEvent, load]);

  useEffect(() => () => {
    if (toastTimerRef.current) {
      window.clearTimeout(toastTimerRef.current);
    }
  }, []);

  const stageTwoArticle = data?.articles.find((article) => article.stage === 2);

  const assignStageTwo = useCallback(async () => {
    if (!sessionId) return;
    setStatusMessage('Assigning Stage 2 groups…');
    const res = await fetch(`/api/admin/sessions/${sessionId}/assign-stage2`, {
      method: 'POST',
      credentials: 'include',
    });
    if (!res.ok) {
      const error = await res.json().catch(() => null);
      setStatusMessage(error?.error || 'Unable to assign Stage 2 groups');
      return;
    }
    await load();
  }, [load, sessionId]);

  const resetSession = useCallback(async () => {
    if (!sessionId) return;
    const confirmed = typeof window !== 'undefined'
      ? window.confirm('Reset this session? This clears assignments, comments, and phase history.')
      : true;
    if (!confirmed) return;
    setStatusMessage('Resetting session…');
    const res = await fetch(`/api/admin/sessions/${sessionId}/reset`, {
      method: 'POST',
      credentials: 'include',
    });
    if (!res.ok) {
      const error = await res.json().catch(() => null);
      setStatusMessage(error?.error || 'Unable to reset session');
      return;
    }
    const payload = await res.json().catch(() => null);
    const cleared = payload?.summary?.cleared;
    const detail = cleared
      ? `Cleared ${cleared.comments} comments, ${cleared.assignments} assignments.`
      : 'Session reset';
    await load();
    setStatusMessage(detail);
  }, [load, sessionId]);

  const updateParticipantVariant = useCallback(
    async (participantId: string, variantKey: string | null) => {
      if (!sessionId || !stageTwoArticle) return;
      const res = await fetch(`/api/admin/sessions/${sessionId}/assign-stage2/manual`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ participantId, articleId: stageTwoArticle.id, variantKey }),
      });
      if (!res.ok) {
        const error = await res.json().catch(() => null);
        setStatusMessage(error?.error || 'Unable to update assignment');
        return;
      }
      await load();
    },
    [load, sessionId, stageTwoArticle]
  );

  const updatePhase = async (action: 'advance' | 'set', phase?: string) => {
    if (!sessionId) return;
    await fetch(`/api/admin/sessions/${sessionId}/stage`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'include',
      body: JSON.stringify(action === 'advance' ? { action } : { action, phase }),
    });
    await load();
  };

  if (!sessionId) {
    return (
      <AdminShell title="Session">
        <p className="text-sm" style={{ color: 'var(--foreground)' }}>
          Missing session id.
        </p>
      </AdminShell>
    );
  }

  if (!data) {
    return (
      <AdminShell title="Session">
        <p className="text-sm" style={{ color: 'var(--foreground)' }}>
          {statusMessage || 'Loading session…'}
        </p>
      </AdminShell>
    );
  }

  return (
    <AdminShell title={`Session: ${data.session.name}`}>
      {toast ? (
        <div className="mb-4 rounded-2xl border border-[var(--accent)]/40 bg-[var(--accent)]/10 px-4 py-2 text-sm font-semibold" style={{ color: 'var(--accent)' }}>
          {toast}
        </div>
      ) : null}
      {statusMessage ? <p className="mb-4 text-sm text-rose-600">{statusMessage}</p> : null}
      <div className="grid gap-6 lg:grid-cols-[1.2fr_0.8fr]">
        <SessionStatusCard
          detail={data}
          onAdvance={() => updatePhase('advance')}
          onSetPhase={(phase) => updatePhase('set', phase)}
          onReset={resetSession}
        />
        <PhaseHistory phases={data.phases} current={data.session.phase} />
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        <LiveCommentCard sessionId={sessionId} />
        <LatestCommentsCard comments={data.latestComments} />
      </div>

      <ParticipantsCard
        participants={data.participants}
        stageTwoArticle={stageTwoArticle}
        onAssignStageTwo={assignStageTwo}
        onManualAssign={updateParticipantVariant}
      />
    </AdminShell>
  );
}

function SessionStatusCard({
  detail,
  onAdvance,
  onSetPhase,
  onReset,
}: {
  detail: SessionDetail;
  onAdvance: () => void;
  onSetPhase: (phase: string) => void;
  onReset: () => void;
}) {
  const phases = ['intro', 'stage1', 'stage2', 'voting', 'results'];

  return (
    <div className="rounded-3xl border border-[var(--border)] bg-[var(--surface)] p-6 shadow-sm">
      <h2 className="text-base font-semibold" style={{ color: 'var(--foreground)' }}>
        Session status
      </h2>
      <p className="mt-2 text-sm" style={{ color: 'var(--foreground)', opacity: 0.7 }}>
        Join code: <span className="font-mono text-base">{detail.session.joinCode}</span>
      </p>
      <p className="text-sm" style={{ color: 'var(--foreground)', opacity: 0.7 }}>
        Phase: {detail.session.phase}
      </p>
      <div className="mt-4 flex flex-wrap gap-2">
        <button type="button" onClick={onAdvance} className="btn btn-sm">
          Advance
        </button>
        <button type="button" onClick={onReset} className="btn btn-outline btn-sm">
          Reset session
        </button>
        {phases.map((phase) => (
          <button
            key={phase}
            type="button"
            onClick={() => onSetPhase(phase)}
            className={`btn btn-sm ${phase === detail.session.phase ? '' : 'btn-secondary'}`}
          >
            {phase}
          </button>
        ))}
      </div>
      {detail.session.contextBlurb ? (
        <p className="mt-4 text-sm" style={{ color: 'var(--foreground)', opacity: 0.8 }}>
          {detail.session.contextBlurb}
        </p>
      ) : null}
    </div>
  );
}

function PhaseHistory({ phases, current }: { phases: SessionDetail['phases']; current: string }) {
  return (
    <div className="rounded-3xl border border-[var(--border)] bg-[var(--surface)] p-6 shadow-sm text-sm" style={{ color: 'var(--foreground)' }}>
      <h2 className="text-base font-semibold">Phase history</h2>
      <div className="mt-4 flex flex-col gap-2">
        {phases.map((phase, index) => {
          const key = phase.openedAt ?? phase.closedAt ?? `${phase.phase}-${index}`;
          return (
            <div key={key} className="rounded-2xl border border-[var(--border)]/70 p-3">
              <div className="flex items-center justify-between">
                <span className="font-semibold">
                  {phase.phase}
                  {phase.phase === current ? ' · current' : ''}
                </span>
                <span className="text-xs" style={{ opacity: 0.7 }}>
                  {phase.openedAt ? new Date(phase.openedAt).toLocaleString() : '—'}
                </span>
              </div>
              {phase.closedAt ? (
                <p className="text-xs" style={{ opacity: 0.7 }}>
                  closed {new Date(phase.closedAt).toLocaleString()}
                </p>
              ) : null}
            </div>
          );
        })}
      </div>
    </div>
  );
}

function ParticipantsCard({
  participants,
  stageTwoArticle,
  onAssignStageTwo,
  onManualAssign,
}: {
  participants: SessionDetail['participants'];
  stageTwoArticle?: SessionDetail['articles'][number];
  onAssignStageTwo: () => void;
  onManualAssign: (participantId: string, variantKey: string | null) => void;
}) {
  return (
    <div className="mt-6 rounded-3xl border border-[var(--border)] bg-[var(--surface)] p-6 shadow-sm">
      <h2 className="text-base font-semibold" style={{ color: 'var(--foreground)' }}>
        Participants
      </h2>
      <div className="mt-3 flex flex-wrap gap-3 text-xs" style={{ color: 'var(--foreground)' }}>
        <button
          type="button"
          onClick={onAssignStageTwo}
          disabled={!stageTwoArticle}
          className={`btn btn-outline btn-sm ${!stageTwoArticle ? 'opacity-60' : ''}`}
        >
          Assign Stage 2 groups
        </button>
        {stageTwoArticle ? (
          <span style={{ opacity: 0.7 }}>
            Stage 2 article: <strong>{stageTwoArticle.title}</strong>
          </span>
        ) : (
          <span style={{ opacity: 0.7 }}>
            Add a Stage 2 article with variants A/B in Content to enable assignments.
          </span>
        )}
      </div>
      <div className="mt-4 flex flex-col gap-3 text-sm" style={{ color: 'var(--foreground)' }}>
        {participants.map((participant) => (
          <div key={participant.id} className="rounded-2xl border border-[var(--border)] p-4">
            <div className="flex items-center justify-between gap-3">
              <span className="font-semibold">{participant.fullName}</span>
              <span className="text-xs" style={{ opacity: 0.7 }}>
                {participant.anonymizedLabel}
              </span>
            </div>
            <div className="mt-2 space-y-2 text-xs" style={{ opacity: 0.85 }}>
              {participant.assignments
                .filter((assignment) => assignment.stage === 1)
                .map((assignment) => (
                  <p key={`${participant.id}-${assignment.articleId}-stage1`}>
                    Stage 1 · {assignment.title}
                  </p>
                ))}
              {stageTwoArticle ? (
                <label className="flex flex-col gap-1 text-xs" style={{ opacity: 0.9 }}>
                  Stage 2 variant
                  <select
                    className="rounded-lg border border-[var(--border)] bg-[var(--background)] px-2 py-1 text-sm"
                    value={participant.assignments.find((assignment) => assignment.stage === 2)?.variant ?? ''}
                    onChange={(event) =>
                      onManualAssign(participant.id, event.target.value ? event.target.value : null)
                    }
                  >
                    <option value="">Unassigned</option>
                    {stageTwoArticle.variants.map((variant) => (
                      <option key={variant.id} value={variant.key}>
                        Variant {variant.key}
                      </option>
                    ))}
                  </select>
                </label>
              ) : null}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

function LatestCommentsCard({ comments }: { comments: SessionDetail['latestComments'] }) {
  return (
    <div className="rounded-3xl border border-[var(--border)] bg-[var(--surface)] p-6 shadow-sm">
      <h2 className="text-base font-semibold" style={{ color: 'var(--foreground)' }}>
        Latest comments
      </h2>
      <div className="mt-4 flex max-h-[420px] flex-col gap-3 overflow-y-auto pr-1 text-sm" style={{ color: 'var(--foreground)' }}>
        {comments.length === 0 ? (
          <p style={{ opacity: 0.6 }}>No comments yet.</p>
        ) : null}
        {comments.map((comment) => (
          <div key={comment.id} className="rounded-2xl border border-[var(--border)]/70 bg-[var(--surface-muted)]/50 p-4">
            <div className="flex items-center justify-between text-xs" style={{ opacity: 0.7 }}>
              <span className="font-semibold text-sm" style={{ color: 'var(--foreground)' }}>
                {comment.realName ? `${comment.realName} (${comment.anonymizedLabel})` : comment.anonymizedLabel}
              </span>
              <span>{new Date(comment.createdAt).toLocaleString()}</span>
            </div>
            <p className="text-xs" style={{ opacity: 0.6 }}>
              Stage {comment.stage} · {comment.articleTitle}
            </p>
            <p className="mt-2 text-sm" style={{ opacity: 0.85 }}>
              {comment.body ?? '[deleted]'}
            </p>
          </div>
        ))}
      </div>
    </div>
  );
}

type VariantHistogramRow = {
  articleId: string;
  articleTitle: string;
  variantKey: string;
  count: number;
};

function LiveCommentCard({ sessionId }: { sessionId: string }) {
  const [data, setData] = useState<
    { variantCounts: VariantHistogramRow[]; windowStart: string; windowEnd: string } | null
  >(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    const fetchLive = async () => {
      try {
        const res = await fetch(`/api/admin/sessions/${sessionId}/comments/live`, { credentials: 'include' });
        if (!res.ok) throw new Error('Unable to load live activity');
        const json = await res.json();
        if (active) {
          setData(json);
          setError(null);
        }
      } catch (err) {
        if (active) setError(err instanceof Error ? err.message : 'Unable to load live activity');
      }
    };
    fetchLive();
    const timer = setInterval(fetchLive, 5000);
    return () => {
      active = false;
      clearInterval(timer);
    };
  }, [sessionId]);

  const groupedRows = useMemo(() => {
    const buckets = data?.variantCounts ?? [];
    const grouped = buckets.reduce(
      (acc, row) => {
        if (!acc.has(row.articleId)) {
          acc.set(row.articleId, [] as VariantHistogramRow[]);
        }
        acc.get(row.articleId)!.push(row);
        return acc;
      },
      new Map<string, VariantHistogramRow[]>()
    );
    const result = Array.from(grouped.entries()).map(([articleId, rows]) => ({
      articleId,
      title: rows[0]?.articleTitle ?? 'Article',
      rows: rows.sort((a, b) => a.variantKey.localeCompare(b.variantKey)),
    }));
    result.sort((a, b) => a.title.localeCompare(b.title));
    return result;
  }, [data?.variantCounts]);
  const totalComments = useMemo(
    () => (data?.variantCounts ?? []).reduce((sum, row) => sum + row.count, 0),
    [data?.variantCounts]
  );

  const colorMap: Record<string, string> = {
    A: 'var(--accent)',
    B: '#fb923c',
    unknown: 'var(--border)',
  };

  return (
    <div className="rounded-3xl border border-[var(--border)] bg-[var(--surface)] p-6 shadow-sm">
      <h2 className="text-base font-semibold" style={{ color: 'var(--foreground)' }}>
        Live comment volume (session cumulative)
      </h2>
      {data ? (
        <p className="text-xs" style={{ color: 'var(--foreground)', opacity: 0.6 }}>
          Tracking comments from {new Date(data.windowStart).toLocaleString()} to now · {totalComments}{' '}
          total
        </p>
      ) : null}
      {error ? <p className="mt-2 text-xs text-rose-600">{error}</p> : null}
      {groupedRows.length === 0 ? (
        <p className="mt-4 text-sm" style={{ color: 'var(--foreground)', opacity: 0.6 }}>
          No comments yet for this session.
        </p>
      ) : (
        <div className="mt-4 flex flex-col gap-4">
          {groupedRows.map((group) => {
            const total = group.rows.reduce((sum, row) => sum + row.count, 0);
            return (
              <div key={group.articleId} className="rounded-2xl border border-[var(--border)]/60 p-4">
                <div className="flex items-center justify-between text-sm" style={{ color: 'var(--foreground)' }}>
                  <span className="font-semibold">{group.title}</span>
                  <span className="text-xs" style={{ opacity: 0.6 }}>
                    {total} comment{total === 1 ? '' : 's'}
                  </span>
                </div>
                <div className="mt-3 h-6 w-full overflow-hidden rounded-full border border-[var(--border)] bg-[var(--surface-muted)]/50">
                  <div className="flex h-full w-full">
                    {group.rows.map((row) => {
                      const pct = total ? Math.max((row.count / total) * 100, row.count > 0 ? 4 : 0) : 0;
                      return (
                        <div
                          key={`${group.articleId}-${row.variantKey}`}
                          className="h-full"
                          style={{
                            width: `${pct}%`,
                            backgroundColor: colorMap[row.variantKey] ?? 'var(--accent)',
                          }}
                        />
                      );
                    })}
                  </div>
                </div>
                <div className="mt-2 flex flex-wrap gap-4 text-xs" style={{ color: 'var(--foreground)' }}>
                  {group.rows.map((row) => {
                    const label = row.variantKey === 'unknown' ? 'Unassigned' : `Variant ${row.variantKey}`;
                    return (
                      <div key={`${group.articleId}-${row.variantKey}-label`} className="flex items-center gap-2">
                        <span
                          className="inline-block h-2 w-2 rounded-full"
                          style={{ backgroundColor: colorMap[row.variantKey] ?? 'var(--accent)' }}
                        />
                        <span>
                          {label}: <strong>{row.count}</strong>
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
