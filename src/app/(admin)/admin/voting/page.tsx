"use client";

import { useCallback, useEffect, useMemo, useState } from 'react';
import AdminShell from '../_components/AdminShell';
import { useSessionUpdates } from '@/hooks/useSessionUpdates';

type Session = { id: string; name: string };
type Question = {
  id: string;
  session_id: string;
  prompt: string;
  question_type: string;
  options: string[];
  required: boolean;
  display_order: number;
};
type QuestionTally = {
  id: string;
  prompt: string;
  type: string;
  options: string[];
  required: boolean;
  totalResponses: number;
  optionTallies: Array<{ option: string; count: number; percentage: number }>;
  freeResponseCount: number;
};
type VoteRow = {
  id: string;
  questionId: string;
  questionPrompt: string;
  questionType: string;
  participantLabel: string;
  value: unknown;
  createdAt: string;
  updatedAt: string;
};

export default function VotingPage() {
  const [sessions, setSessions] = useState<Session[]>([]);
  const [sessionId, setSessionId] = useState('');
  const [questions, setQuestions] = useState<Question[]>([]);
  const [tallies, setTallies] = useState<QuestionTally[]>([]);
  const [votes, setVotes] = useState<VoteRow[]>([]);
  const [loading, setLoading] = useState(false);
  const [status, setStatus] = useState('');
  const [error, setError] = useState('');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState({
    sessionId: '',
    prompt: '',
    questionType: 'multiple_choice',
    options: 'Variant A, Variant B, Unsure',
    required: true,
    displayOrder: 0,
  });
  const { event: sessionEvent } = useSessionUpdates(
    sessionId ? `/api/admin/sessions/${sessionId}/events` : null,
    { enabled: Boolean(sessionId) }
  );

  const loadSessions = useCallback(async () => {
    const res = await fetch('/api/admin/sessions', { credentials: 'include' });
    if (res.status === 401) {
      window.location.href = '/admin/login';
      return;
    }
    if (!res.ok) return;
    const data = await res.json();
    setSessions(data.sessions || []);
    if (!sessionId && data.sessions?.length) {
      setSessionId(data.sessions[0].id);
      setForm((prev) => ({ ...prev, sessionId: data.sessions[0].id }));
    }
  }, [sessionId]);

  useEffect(() => {
    void loadSessions();
  }, [loadSessions]);

  const loadVotingData = useCallback(async () => {
    if (!sessionId) return;
    setLoading(true);
    try {
      const [pollRes, voteRes] = await Promise.all([
        fetch(`/api/admin/polls?sessionId=${sessionId}&includeTallies=1`, { credentials: 'include' }),
        fetch(`/api/admin/votes?sessionId=${sessionId}`, { credentials: 'include' }),
      ]);
      if (pollRes.status === 401 || voteRes.status === 401) {
        window.location.href = '/admin/login';
        return;
      }
      if (!pollRes.ok || !voteRes.ok) {
        setError('Unable to load voting data');
        return;
      }
      const pollJson = await pollRes.json();
      const voteJson = await voteRes.json();
      setQuestions(pollJson.questions || []);
      setTallies(pollJson.tallies || []);
      setVotes(voteJson.votes || []);
      setError('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load voting data');
    } finally {
      setLoading(false);
    }
  }, [sessionId]);

  useEffect(() => {
    void loadVotingData();
  }, [loadVotingData]);

  useEffect(() => {
    if (!sessionEvent) return;
    const targetSessionId = (sessionEvent as { sessionId?: string }).sessionId;
    if (targetSessionId && targetSessionId !== sessionId) {
      return;
    }
    if (sessionEvent.reason === 'votes') {
      void loadVotingData();
    }
  }, [sessionEvent, loadVotingData, sessionId]);

  const resetForm = useCallback(() => {
    setEditingId(null);
    setForm((prev) => ({
      ...prev,
      prompt: '',
      questionType: 'multiple_choice',
      options: 'Variant A, Variant B, Unsure',
      required: true,
      displayOrder: 0,
    }));
  }, []);

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setStatus('');
    if (!form.sessionId) {
      setStatus('Choose a session');
      return;
    }
    const payload = {
      sessionId: form.sessionId,
      prompt: form.prompt.trim(),
      questionType: form.questionType,
      options:
        form.questionType === 'free_response'
          ? []
          : form.options
              .split(',')
              .map((opt) => opt.trim())
              .filter(Boolean),
      required: form.required,
      displayOrder: Number(form.displayOrder),
    };
    const endpoint = editingId ? `/api/admin/polls/${editingId}` : '/api/admin/polls';
    const method = editingId ? 'PATCH' : 'POST';
    const res = await fetch(endpoint, {
      method,
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    if (!res.ok) {
      const err = await res.json().catch(() => null);
      setStatus(err?.error || 'Unable to save question');
      return;
    }
    setStatus(editingId ? 'Question updated.' : 'Question added.');
    resetForm();
    await loadVotingData();
  };

  const handleEdit = (question: Question) => {
    setEditingId(question.id);
    setForm({
      sessionId: question.session_id,
      prompt: question.prompt,
      questionType: question.question_type,
      options: question.options.join(', '),
      required: question.required,
      displayOrder: question.display_order,
    });
  };

  const handleDelete = async (question: Question) => {
    const confirmed = window.confirm('Remove this question?');
    if (!confirmed) return;
    const res = await fetch(`/api/admin/polls/${question.id}`, {
      method: 'DELETE',
      credentials: 'include',
    });
    if (!res.ok) {
      const err = await res.json().catch(() => null);
      setStatus(err?.error || 'Unable to delete question');
      return;
    }
    setStatus('Question removed.');
    if (editingId === question.id) {
      resetForm();
    }
    await loadVotingData();
  };

  const copyTallies = async () => {
    if (!tallies.length) return;
    if (!navigator?.clipboard) {
      setStatus('Clipboard unavailable in this browser.');
      return;
    }
    const text = tallies
      .map((question) => {
        if (question.optionTallies.length === 0) {
          return `${question.prompt}\n- Responses: ${question.freeResponseCount}`;
        }
        const lines = question.optionTallies
          .map((option) => `- ${option.option}: ${option.count} (${option.percentage.toFixed(1)}%)`)
          .join('\n');
        return `${question.prompt}\n${lines}`;
      })
      .join('\n\n');
    await navigator.clipboard.writeText(text);
    setStatus('Tallies copied to clipboard.');
  };

  const exportTallies = () => {
    if (!sessionId) return;
    window.open(`/api/admin/votes/export?sessionId=${sessionId}`, '_blank');
  };

  const filteredQuestions = useMemo(
    () => questions.filter((question) => !sessionId || question.session_id === sessionId),
    [questions, sessionId]
  );

  return (
    <AdminShell title="Voting">
      <div className="flex flex-wrap items-center gap-3 rounded-3xl border border-[var(--border)] bg-[var(--surface)] px-5 py-4 text-sm">
        <label className="flex flex-col text-xs font-semibold uppercase tracking-[0.2em]" style={{ color: 'var(--foreground)', opacity: 0.7 }}>
          Session
          <select
            className="mt-2 rounded-xl border border-[var(--border)] bg-[var(--background)] px-3 py-2 text-sm"
            value={sessionId}
            onChange={(event) => {
              setSessionId(event.target.value);
              setForm((prev) => ({ ...prev, sessionId: event.target.value }));
            }}
          >
            {sessions.map((session) => (
              <option key={session.id} value={session.id}>
                {session.name}
              </option>
            ))}
          </select>
        </label>
        <div className="flex flex-1 flex-wrap items-center gap-2">
          <button type="button" onClick={copyTallies} className="btn btn-secondary btn-sm">
            Copy tallies
          </button>
          <button type="button" onClick={exportTallies} className="btn btn-outline btn-sm">
            Export CSV
          </button>
          <button type="button" onClick={() => loadVotingData()} className="btn btn-ghost btn-sm">
            Refresh
          </button>
          {status ? (
            <span className="text-xs font-medium" style={{ color: 'var(--foreground)', opacity: 0.75 }}>
              {status}
            </span>
          ) : null}
        </div>
      </div>

      {error ? <p className="mt-4 text-sm text-rose-600">{error}</p> : null}

      <div className="mt-6 grid gap-6 xl:grid-cols-[1.2fr_0.8fr]">
        <div className="rounded-3xl border border-[var(--border)] bg-[var(--surface)] p-6 shadow-sm">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-semibold" style={{ color: 'var(--foreground)' }}>
              Questions
            </h2>
            {loading ? (
              <span className="text-xs" style={{ color: 'var(--foreground)', opacity: 0.6 }}>
                Updating…
              </span>
            ) : null}
          </div>
          <div className="mt-4 flex flex-col gap-4 text-sm" style={{ color: 'var(--foreground)' }}>
            {filteredQuestions.length === 0 ? <p style={{ opacity: 0.6 }}>No prompts in this session.</p> : null}
            {filteredQuestions.map((question) => (
              <div key={question.id} className="rounded-2xl border border-[var(--border)] p-4">
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <p className="font-semibold">{question.prompt}</p>
                    <p className="text-xs" style={{ opacity: 0.7 }}>
                      {question.question_type === 'free_response' ? 'Free response' : `${question.options.length} options`}
                    </p>
                  </div>
                  <div className="flex gap-2 text-xs">
                    <button type="button" className="btn btn-ghost btn-xs" onClick={() => handleEdit(question)}>
                      Edit
                    </button>
                    <button type="button" className="btn btn-outline btn-xs" onClick={() => handleDelete(question)}>
                      Delete
                    </button>
                  </div>
                </div>
                {question.options.length ? (
                  <p className="mt-2 text-xs" style={{ opacity: 0.7 }}>
                    Options: {question.options.join(', ')}
                  </p>
                ) : null}
              </div>
            ))}
          </div>
        </div>

        <form onSubmit={handleSubmit} className="rounded-3xl border border-[var(--border)] bg-[var(--surface)] p-6 shadow-sm text-sm">
          <h2 className="text-base font-semibold" style={{ color: 'var(--foreground)' }}>
            {editingId ? 'Edit question' : 'Add question'}
          </h2>
          <div className="mt-4 flex flex-col gap-3">
            <select
              className="rounded-xl border border-[var(--border)] bg-[var(--background)] px-3 py-2"
              value={form.sessionId}
              onChange={(event) => setForm((prev) => ({ ...prev, sessionId: event.target.value }))}
            >
              {sessions.map((session) => (
                <option key={session.id} value={session.id}>
                  {session.name}
                </option>
              ))}
            </select>
            <input
              className="rounded-xl border border-[var(--border)] bg-[var(--background)] px-3 py-2"
              placeholder="Prompt"
              value={form.prompt}
              onChange={(event) => setForm((prev) => ({ ...prev, prompt: event.target.value }))}
              required
            />
            <select
              className="rounded-xl border border-[var(--border)] bg-[var(--background)] px-3 py-2"
              value={form.questionType}
              onChange={(event) => setForm((prev) => ({ ...prev, questionType: event.target.value }))}
            >
              <option value="multiple_choice">Multiple choice</option>
              <option value="agree_disagree">Agree/disagree</option>
              <option value="free_response">Free response</option>
            </select>
            {form.questionType !== 'free_response' ? (
              <textarea
                className="rounded-xl border border-[var(--border)] bg-[var(--background)] px-3 py-2"
                placeholder="Options separated by commas"
                value={form.options}
                onChange={(event) => setForm((prev) => ({ ...prev, options: event.target.value }))}
                required
              />
            ) : null}
            <label className="inline-flex items-center gap-2 text-sm" style={{ color: 'var(--foreground)' }}>
              <input
                type="checkbox"
                checked={form.required}
                onChange={(event) => setForm((prev) => ({ ...prev, required: event.target.checked }))}
              />
              Required
            </label>
            <input
              type="number"
              className="rounded-xl border border-[var(--border)] bg-[var(--background)] px-3 py-2"
              value={form.displayOrder}
              onChange={(event) => setForm((prev) => ({ ...prev, displayOrder: Number(event.target.value) }))}
              placeholder="Display order"
            />
            <div className="flex gap-3">
              <button type="submit" className="btn flex-1">
                {editingId ? 'Save changes' : 'Add question'}
              </button>
              {editingId ? (
                <button type="button" onClick={resetForm} className="btn btn-outline">
                  Cancel
                </button>
              ) : null}
            </div>
          </div>
        </form>
      </div>

      <TalliesPanel tallies={tallies} />
      <VotesPanel votes={votes} />
    </AdminShell>
  );
}

const barColors = ['var(--accent)', '#fb923c', '#f472b6', '#38bdf8'];

function TalliesPanel({ tallies }: { tallies: QuestionTally[] }) {
  if (!tallies.length) {
    return (
      <div className="mt-6 rounded-3xl border border-[var(--border)] bg-[var(--surface)] p-6 text-sm" style={{ color: 'var(--foreground)' }}>
        <h2 className="text-base font-semibold">Live tallies</h2>
        <p className="mt-2" style={{ opacity: 0.7 }}>
          Add a question to start collecting votes.
        </p>
      </div>
    );
  }

  return (
    <div className="mt-6 rounded-3xl border border-[var(--border)] bg-[var(--surface)] p-6 text-sm" style={{ color: 'var(--foreground)' }}>
      <h2 className="text-base font-semibold">Live tallies</h2>
      <div className="mt-4 flex flex-col gap-4">
        {tallies.map((question) => (
          <div key={question.id} className="rounded-2xl border border-[var(--border)]/60 p-4">
            <div className="flex items-center justify-between gap-3">
              <p className="font-semibold">{question.prompt}</p>
              <span className="text-xs" style={{ opacity: 0.7 }}>
                {question.totalResponses} response{question.totalResponses === 1 ? '' : 's'}
              </span>
            </div>
            {question.optionTallies.length ? (
              <>
                <div className="mt-3 h-3 w-full overflow-hidden rounded-full bg-[var(--surface-muted)]/70">
                  <div className="flex h-full w-full">
                    {question.optionTallies.map((option, index) => (
                      <div
                        key={`${question.id}-${option.option}`}
                        className="h-full"
                        style={{
                          width: `${Math.max(option.percentage, option.count > 0 ? 4 : 0)}%`,
                          backgroundColor: barColors[index % barColors.length],
                        }}
                      />
                    ))}
                  </div>
                </div>
                <div className="mt-3 flex flex-wrap gap-4 text-xs" style={{ opacity: 0.8 }}>
                  {question.optionTallies.map((option) => (
                    <div key={`${question.id}-${option.option}-label`}>
                      <strong>{option.option}</strong>: {option.count} · {option.percentage.toFixed(1)}%
                    </div>
                  ))}
                </div>
              </>
            ) : (
              <p className="mt-2 text-xs" style={{ opacity: 0.7 }}>
                {question.freeResponseCount} free-response submission{question.freeResponseCount === 1 ? '' : 's'}
              </p>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}

function VotesPanel({ votes }: { votes: VoteRow[] }) {
  return (
    <div className="mt-6 rounded-3xl border border-[var(--border)] bg-[var(--surface)] p-6 text-sm" style={{ color: 'var(--foreground)' }}>
      <h2 className="text-base font-semibold">Latest votes</h2>
      <div className="mt-4 flex max-h-[400px] flex-col gap-3 overflow-y-auto pr-1">
        {votes.length === 0 ? (
          <p className="text-sm" style={{ opacity: 0.7 }}>
            No votes recorded yet.
          </p>
        ) : null}
        {votes.slice(0, 30).map((vote) => (
          <div key={vote.id} className="rounded-2xl border border-[var(--border)]/60 bg-[var(--surface-muted)]/40 p-4">
            <div className="flex items-center justify-between text-xs" style={{ opacity: 0.7 }}>
              <span className="font-semibold" style={{ color: 'var(--foreground)' }}>
                {vote.participantLabel}
              </span>
              <span>{new Date(vote.updatedAt).toLocaleTimeString()}</span>
            </div>
            <p className="mt-1 text-xs" style={{ opacity: 0.7 }}>
              {vote.questionPrompt}
            </p>
            <p className="mt-2 text-sm" style={{ color: 'var(--foreground)' }}>
              {renderVoteValue(vote.value)}
            </p>
          </div>
        ))}
      </div>
    </div>
  );
}

function renderVoteValue(value: unknown) {
  if (Array.isArray(value)) {
    return value.join(', ');
  }
  if (typeof value === 'object' && value !== null) {
    return JSON.stringify(value);
  }
  return String(value ?? '—');
}
