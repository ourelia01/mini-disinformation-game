'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';

export default function AdminLoginPage() {
  const router = useRouter();
  const [passcode, setPasscode] = useState('');
  const [error, setError] = useState('');

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setError('');
    const res = await fetch('/api/admin/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ passcode }),
    });
    if (!res.ok) {
      const data = await res.json();
      setError(data.error || 'Login failed');
      return;
    }
    router.push('/admin/sessions');
  };

  return (
    <div className="min-h-screen bg-[var(--background)]">
      <div className="mx-auto flex w-full max-w-md flex-col gap-6 px-6 py-16">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.3em]" style={{ color: 'var(--foreground)', opacity: 0.6 }}>
            Admin Console
          </p>
          <h1 className="mt-3 text-2xl font-semibold" style={{ color: 'var(--foreground)' }}>Sign in</h1>
        </div>
        <form
          onSubmit={handleSubmit}
          className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-6 shadow-sm"
        >
          <label className="text-sm font-medium" style={{ color: 'var(--foreground)' }}>
            Passcode
            <input
              type="password"
              className="mt-2 w-full rounded-lg border border-[var(--border)] bg-[var(--background)] px-3 py-2"
              value={passcode}
              onChange={(event) => setPasscode(event.target.value)}
              required
            />
          </label>
          {error ? <p className="mt-2 text-sm text-rose-600">{error}</p> : null}
          <button
            type="submit"
            className="mt-4 w-full btn"
          >
            Sign in
          </button>
        </form>
      </div>
    </div>
  );
}
