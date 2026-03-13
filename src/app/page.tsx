import Link from 'next/link';

export default function Home() {
  return (
    <div
      className="min-h-screen"
      style={{
        background: 'radial-gradient(circle at top, var(--surface-muted) 0%, var(--background) 45%, var(--background) 100%)',
        color: 'var(--foreground)',
      }}
    >
      <main className="mx-auto flex w-full max-w-4xl flex-col gap-10 px-6 py-16">
        <div
          className="rounded-2xl border p-10 shadow-sm"
          style={{ borderColor: 'var(--border)', background: 'var(--surface)' }}
        >
          <p className="text-sm font-semibold uppercase tracking-[0.2em]" style={{ opacity: 0.6 }}>
            Simulation Console
          </p>
          <h1 className="mt-4 text-3xl font-semibold">
            Stage-based disinformation simulation
          </h1>
          <p className="mt-3 max-w-2xl text-base" style={{ opacity: 0.75 }}>
            Join a session as a participant or manage content, comment tracking, and scoring as an admin.
          </p>
          <div className="mt-6 flex flex-wrap gap-3">
            <Link className="btn" href="/join">
              Participant Join
            </Link>
            <Link className="btn btn-secondary" href="/admin/login">
              Admin Login
            </Link>
          </div>
        </div>
        <div className="grid gap-4 text-sm sm:grid-cols-3">
          {[
            { title: 'Stage gating', body: 'Participants only see content for the active stage. No spoilers.' },
            { title: 'Variant delivery', body: 'Stage 2 quietly splits groups between Variant A and Variant B.' },
            { title: 'Live comment feed', body: 'Admins watch human comments stream in via the SSE dashboard.' },
          ].map((card) => (
            <div
              key={card.title}
              className="rounded-xl border p-4"
              style={{ borderColor: 'var(--border)', background: 'var(--surface)' }}
            >
              <p className="font-semibold" style={{ color: 'var(--foreground)' }}>
                {card.title}
              </p>
              <p className="mt-2" style={{ opacity: 0.75 }}>
                {card.body}
              </p>
            </div>
          ))}
        </div>
      </main>
    </div>
  );
}
