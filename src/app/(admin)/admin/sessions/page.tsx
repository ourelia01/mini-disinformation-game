'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import AdminShell from '../_components/AdminShell';

type Session = {
  id: string;
  name: string;
  joinCode: string;
  phase: string;
  status: string;
};

export default function AdminSessionsPage() {
  const [sessions, setSessions] = useState<Session[]>([]);
  const [name, setName] = useState('');
  const [joinCode, setJoinCode] = useState('');
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    const res = await fetch('/api/admin/sessions', {
      credentials: 'include',
    });
    if (res.status === 401) {
      window.location.href = '/admin/login';
      return;
    }
    if (!res.ok) return;
    const data = await res.json();
    setSessions(data.sessions || []);
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const createSession = async (event: React.FormEvent) => {
    event.preventDefault();
    setError('');
    const res = await fetch('/api/admin/sessions', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'include',
      body: JSON.stringify({ name, joinCode }),
    });
    if (!res.ok) {
      const data = await res.json();
      setError(data.error || 'Unable to create');
      return;
    }
    setName('');
    setJoinCode('');
    await load();
  };

  return (
    <AdminShell title="Sessions">
      <div className="grid gap-6 lg:grid-cols-[1.2fr_0.8fr]">
        <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-6 shadow-sm">
          <h2 className="text-base font-semibold" style={{ color: 'var(--foreground)' }}>
            Active sessions
          </h2>
          <div className="mt-4 flex flex-col gap-3">
            {sessions.length === 0 ? (
              <p className="text-sm" style={{ color: 'var(--foreground)', opacity: 0.6 }}>
                No sessions yet.
              </p>
            ) : null}
            {sessions.map((session) => (
              <Link
                key={session.id}
                href={`/admin/sessions/${session.id}`}
                className="rounded-xl border border-[var(--border)] p-4 text-sm hover:border-[var(--accent)]/30"
              >
                <div className="flex items-center justify-between">
                  <span className="font-semibold" style={{ color: 'var(--foreground)' }}>
                    {session.name}
                  </span>
                  <span className="text-xs uppercase tracking-[0.2em]" style={{ color: 'var(--foreground)', opacity: 0.6 }}>
                    {session.phase}
                  </span>
                </div>
                <p className="mt-2 text-xs" style={{ color: 'var(--foreground)', opacity: 0.6 }}>
                  Join code: {session.joinCode}
                </p>
              </Link>
            ))}
          </div>
        </div>

        <form
          onSubmit={createSession}
          className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-6 shadow-sm"
        >
          <h2 className="text-base font-semibold" style={{ color: 'var(--foreground)' }}>
            Create session
          </h2>
          <div className="mt-4 flex flex-col gap-3">
            <label className="text-sm font-medium" style={{ color: 'var(--foreground)' }}>
              Session name
              <input
                className="mt-2 w-full rounded-lg border border-[var(--border)] bg-[var(--background)] px-3 py-2"
                value={name}
                onChange={(event) => setName(event.target.value)}
                required
              />
            </label>
            <label className="text-sm font-medium" style={{ color: 'var(--foreground)' }}>
              Join code
              <input
                className="mt-2 w-full rounded-lg border border-[var(--border)] bg-[var(--background)] px-3 py-2"
                value={joinCode}
                onChange={(event) => setJoinCode(event.target.value)}
                required
              />
            </label>
            {error ? <p className="text-sm text-rose-600">{error}</p> : null}
            <button
              type="submit"
              className="btn"
            >
              Create session
            </button>
          </div>
        </form>
      </div>
    </AdminShell>
  );
}
