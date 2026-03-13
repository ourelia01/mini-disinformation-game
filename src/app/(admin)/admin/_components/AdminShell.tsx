import Link from 'next/link';

export default function AdminShell({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  return (
    <div className="min-h-screen" style={{ background: 'var(--background)', color: 'var(--foreground)' }}>
      <div
        className="border-b"
        style={{ borderColor: 'var(--border)', background: 'var(--surface)' }}
      >
        <div className="mx-auto flex w-full max-w-6xl items-center justify-between px-6 py-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.3em]" style={{ opacity: 0.65 }}>
              Admin Console
            </p>
            <h1 className="text-lg font-semibold" style={{ color: 'var(--foreground)' }}>
              {title}
            </h1>
          </div>
          <nav className="flex flex-wrap gap-3 text-sm font-semibold" style={{ color: 'var(--foreground)', opacity: 0.85 }}>
            <Link href="/admin/sessions">Sessions</Link>
            <Link href="/admin/content">Content</Link>
            <Link href="/admin/voting">Voting</Link>
          </nav>
        </div>
      </div>
      <div className="mx-auto w-full max-w-6xl px-6 py-8">{children}</div>
    </div>
  );
}
