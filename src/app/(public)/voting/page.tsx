"use client";

import Link from 'next/link';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useSessionUpdates } from '@/hooks/useSessionUpdates';

type VotingQuestion = {
  id: string;
  prompt: string;
  type: string;
  options: string[];
  required: boolean;
};

export default function VotingPage() {
  const [questions, setQuestions] = useState<VotingQuestion[]>([]);
  const [phase, setPhase] = useState('intro');
  const [answers, setAnswers] = useState<Record<string, string | string[]>>({});
  const [status, setStatus] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [lastUpdated, setLastUpdated] = useState<string | null>(null);
  const lastLoadedRef = useRef<string | null>(null);
  const { event } = useSessionUpdates('/api/session/updates');

  const load = useCallback(async () => {
    try {
      setLoading(true);
      const res = await fetch('/api/voting', { cache: 'no-store' });
      if (!res.ok) throw new Error('Unable to load voting set.');
      const json = await res.json();
      setQuestions(json.questions || []);
      setPhase(json.phase || 'intro');
      setAnswers(json.answers || {});
      setLastUpdated(json.lastUpdated ?? null);
      lastLoadedRef.current = json.lastUpdated ?? null;
      setError('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load voting set.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    if (!event?.lastUpdated) return;
    if (event.reason === 'votes' || event.reason === 'phase-change') {
      if (event.lastUpdated !== lastLoadedRef.current) {
        void load();
      }
    }
  }, [event, load]);

  const disabled = phase !== 'voting';
  const missingRequired = questions.filter((question) => question.required && !answers[question.id]);

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (disabled) return;
    if (missingRequired.length > 0) {
      setStatus('Answer each required question.');
      return;
    }
    setStatus('');
    setSaving(true);
    try {
      const payload = Object.entries(answers).map(([questionId, value]) => ({ questionId, value }));
      const res = await fetch('/api/voting/responses', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ responses: payload }),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => null);
        throw new Error(err?.error || 'Unable to save responses.');
      }
      setStatus('Saved · you can revise until results.');
    } catch (err) {
      setStatus(err instanceof Error ? err.message : 'Unable to save responses.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="min-h-screen bg-[var(--background)]">
      <div className="mx-auto flex w-full max-w-2xl flex-col gap-6 px-6 py-10">
        <div className="rounded-3xl border border-[var(--border)] bg-[var(--surface)] p-6 shadow-sm">
          <p className="text-xs font-semibold uppercase tracking-[0.3em]" style={{ color: 'var(--foreground)', opacity: 0.6 }}>
            Voting stage
          </p>
          <h1 className="mt-3 text-2xl font-semibold" style={{ color: 'var(--foreground)' }}>
            Which variant landed for you?
          </h1>
          <p className="mt-2 text-sm" style={{ color: 'var(--foreground)', opacity: 0.75 }}>
            Your facilitator uses these results to spark the debrief. Responses are anonymous.
          </p>
          {phase === 'results' ? (
            <div className="mt-3 inline-flex flex-wrap items-center gap-2 text-xs font-semibold" style={{ color: 'var(--foreground)', opacity: 0.8 }}>
              Voting is closed. Head to
              <Link href="/results" className="btn btn-secondary btn-xs">
                View results
              </Link>
            </div>
          ) : phase !== 'voting' ? (
            <p className="mt-3 text-xs font-semibold" style={{ color: 'var(--foreground)', opacity: 0.7 }}>
              Voting opens once Stage 2 is complete.
            </p>
          ) : null}
        </div>

        {error ? <p className="text-sm text-rose-600">{error}</p> : null}

        <form onSubmit={handleSubmit} className="rounded-3xl border border-[var(--border)] bg-[var(--surface)] p-6 text-sm">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-semibold" style={{ color: 'var(--foreground)' }}>
              Your ballot
            </h2>
            <div className="text-xs" style={{ color: 'var(--foreground)', opacity: 0.7 }}>
              {status || (saving ? 'Saving…' : '')}
            </div>
          </div>
          <div className="mt-4 flex flex-col gap-5">
            {loading ? <p style={{ color: 'var(--foreground)', opacity: 0.6 }}>Loading questions…</p> : null}
            {questions.map((question) => (
              <VotingPrompt
                key={question.id}
                question={question}
                value={answers[question.id]}
                onChange={(value) => setAnswers((prev) => ({ ...prev, [question.id]: value }))}
                disabled={disabled || saving}
              />
            ))}
          </div>
          <button type="submit" disabled={disabled || saving} className="mt-6 btn">
            {disabled ? (phase === 'results' ? 'Voting closed' : 'Waiting for facilitator') : saving ? 'Saving…' : 'Submit vote'}
          </button>
          {missingRequired.length > 0 && !disabled ? (
            <p className="mt-2 text-xs text-rose-600">
              {missingRequired.length} question{missingRequired.length === 1 ? '' : 's'} still needs an answer.
            </p>
          ) : null}
          {lastUpdated ? (
            <p className="mt-2 text-xs" style={{ color: 'var(--foreground)', opacity: 0.6 }}>
              Updated {new Date(lastUpdated).toLocaleTimeString()}
            </p>
          ) : null}
        </form>
      </div>
    </div>
  );
}

function VotingPrompt({
  question,
  value,
  onChange,
  disabled,
}: {
  question: VotingQuestion;
  value: string | string[] | undefined;
  onChange: (value: string | string[]) => void;
  disabled: boolean;
}) {
  const fieldId = `question-${question.id}`;

  if (question.type === 'free_response') {
    return (
      <label className="flex flex-col gap-2">
        <span className="font-semibold" style={{ color: 'var(--foreground)' }}>
          {question.prompt}
        </span>
        <textarea
          id={fieldId}
          className="rounded-2xl border border-[var(--border)] bg-[var(--background)] px-3 py-2"
          value={(value as string) ?? ''}
          onChange={(event) => onChange(event.target.value)}
          disabled={disabled}
          placeholder="Type your response"
        />
      </label>
    );
  }

  return (
    <fieldset className="flex flex-col gap-3">
      <legend className="font-semibold" style={{ color: 'var(--foreground)' }}>
        {question.prompt}
      </legend>
      {question.options.map((option) => {
        const selected = Array.isArray(value) ? value.includes(option) : value === option;
        return (
        <label key={option} className="inline-flex items-center gap-2 text-sm" style={{ color: 'var(--foreground)' }}>
          <input
            type="radio"
            name={fieldId}
            value={option}
            checked={selected}
            onChange={() => onChange(option)}
            disabled={disabled}
          />
          {option}
        </label>
        );
      })}
    </fieldset>
  );
}
