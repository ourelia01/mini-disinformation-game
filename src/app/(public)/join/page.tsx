'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';

export default function JoinPage() {
  const router = useRouter();
  const [joinCode, setJoinCode] = useState('');
  const [fullName, setFullName] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setError('');
    setLoading(true);
    try {
      const response = await fetch('/api/join', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ joinCode, fullName }),
      });
      if (!response.ok) {
        const data = await response.json();
        throw new Error(data.error || 'Unable to join');
      }
      router.push('/session');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to join');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[var(--background)]">
      <div className="mx-auto flex w-full max-w-lg flex-col gap-6 px-6 py-16">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.3em]" style={{ color: 'var(--foreground)', opacity: 0.6 }}>
            Participant Access
          </p>
          <h1 className="mt-3 text-2xl font-semibold" style={{ color: 'var(--foreground)' }}>
            Join a session
          </h1>
          <p className="mt-2 text-sm" style={{ color: 'var(--foreground)', opacity: 0.75 }}>
            Enter the join code from your facilitator and the name you registered with. We keep
            the name in the admin console but you will appear as “Anonymous” inside the chat.
          </p>
        </div>
        <form
          onSubmit={handleSubmit}
          className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-6 shadow-sm"
        >
          <div className="flex flex-col gap-4">
            <label className="text-sm font-medium" style={{ color: 'var(--foreground)' }}>
              Join code
              <input
                className="mt-2 w-full rounded-lg border border-[var(--border)] bg-[var(--background)] px-3 py-2"
                value={joinCode}
                onChange={(event) => setJoinCode(event.target.value)}
                placeholder="LEAN42"
                required
              />
            </label>
            <label className="text-sm font-medium" style={{ color: 'var(--foreground)' }}>
              Name on attendance list
              <input
                className="mt-2 w-full rounded-lg border border-[var(--border)] bg-[var(--background)] px-3 py-2"
                value={fullName}
                onChange={(event) => setFullName(event.target.value)}
                placeholder="Sofia Ionescu"
                required
              />
            </label>
            {error ? <p className="text-sm text-rose-600">{error}</p> : null}
            <button
              type="submit"
              disabled={loading}
              className="btn"
            >
              {loading ? 'Joining...' : 'Join session'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
