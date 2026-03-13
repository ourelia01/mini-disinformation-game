"use client";

import { useEffect, useState } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';

type RevealArticle = {
  id: string;
  title: string;
  stage: number;
  task: string | null;
  variants: Array<{ key: string; title: string; description: string | null; bodyMd: string }>;
};

type VotingTally = {
  id: string;
  prompt: string;
  type: string;
  totalResponses: number;
  optionTallies: Array<{ option: string; count: number; percentage: number }>;
  freeResponseCount: number;
};

export default function ResultsPage() {
  const [articles, setArticles] = useState<RevealArticle[]>([]);
  const [tallies, setTallies] = useState<VotingTally[]>([]);
  const [error, setError] = useState('');

  useEffect(() => {
    const load = async () => {
      try {
        const res = await fetch('/api/results', { cache: 'no-store' });
        if (!res.ok) throw new Error('Results are not available yet.');
        const json = await res.json();
        setArticles(json.articles || []);
        setTallies(json.voting?.tallies || []);
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Unable to load results.');
      }
    };
    load();
  }, []);

  return (
    <div className="min-h-screen bg-[var(--background)]">
      <div className="mx-auto flex w-full max-w-5xl flex-col gap-6 px-6 py-10">
        <div className="rounded-3xl border border-[var(--border)] bg-[var(--surface)] p-8 text-sm" style={{ color: 'var(--foreground)' }}>
          <p className="text-xs font-semibold uppercase tracking-[0.3em]" style={{ opacity: 0.6 }}>
            Reveal
          </p>
          <h1 className="mt-3 text-3xl font-semibold">Thanks for playing</h1>
          <p className="mt-2" style={{ opacity: 0.75 }}>
            Here are both variants for each stage. Compare how language shifts between A and B, and
            take these observations into your debrief.
          </p>
        </div>

        {error ? <p className="text-sm text-rose-600">{error}</p> : null}

        <VotingBreakdown tallies={tallies} />

        <div className="flex flex-col gap-10">
          {articles.map((article) => (
            <div key={article.id} className="space-y-4">
              <div>
                <p className="text-xs font-semibold uppercase tracking-[0.3em]" style={{ color: 'var(--foreground)', opacity: 0.6 }}>
                  Stage {article.stage}
                </p>
                <h2 className="text-2xl font-semibold" style={{ color: 'var(--foreground)' }}>
                  {article.title}
                </h2>
                {article.task ? (
                  <p className="mt-1 text-sm" style={{ color: 'var(--foreground)', opacity: 0.7 }}>
                    {article.task}
                  </p>
                ) : null}
              </div>
              <div className="grid gap-4 lg:grid-cols-2">
                {article.variants.map((variant) => (
                  <div key={variant.key} className="rounded-3xl border border-[var(--border)] bg-[var(--surface)] p-6 text-sm" style={{ color: 'var(--foreground)' }}>
                    <p className="text-xs font-semibold uppercase tracking-[0.3em]" style={{ opacity: 0.6 }}>
                      {variant.key === 'baseline' ? 'Baseline copy' : `Variant ${variant.key}`}
                    </p>
                    <h3 className="mt-2 text-xl font-semibold">{variant.title}</h3>
                    {variant.description ? <p className="mt-1" style={{ opacity: 0.75 }}>{variant.description}</p> : null}
                    <div className="mt-4 space-y-3 text-sm leading-6" style={{ opacity: 0.9 }}>
                      <ReactMarkdown remarkPlugins={[remarkGfm]}>{variant.bodyMd}</ReactMarkdown>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

function VotingBreakdown({ tallies }: { tallies: VotingTally[] }) {
  if (!tallies.length) {
    return (
      <div className="rounded-3xl border border-[var(--border)] bg-[var(--surface)] p-6" style={{ color: 'var(--foreground)' }}>
        <h2 className="text-base font-semibold">Voting tallies</h2>
        <p className="mt-2 text-sm" style={{ opacity: 0.7 }}>
          Tallies appear once your facilitator reveals them.
        </p>
      </div>
    );
  }

  return (
    <div className="rounded-3xl border border-[var(--border)] bg-[var(--surface)] p-6" style={{ color: 'var(--foreground)' }}>
      <h2 className="text-base font-semibold">Voting tallies</h2>
      <div className="mt-4 flex flex-col gap-4">
        {tallies.map((question) => (
          <div key={question.id} className="rounded-2xl border border-[var(--border)]/70 p-4">
            <div className="flex items-center justify-between gap-3 text-sm">
              <span className="font-semibold">{question.prompt}</span>
              <span className="text-xs" style={{ opacity: 0.7 }}>
                {question.totalResponses} response{question.totalResponses === 1 ? '' : 's'}
              </span>
            </div>
            {question.optionTallies.length ? (
              <>
                <div className="mt-3 h-3 w-full overflow-hidden rounded-full bg-[var(--surface-muted)]/60">
                  <div className="flex h-full w-full">
                    {question.optionTallies.map((option, index) => (
                      <div
                        key={`${question.id}-${option.option}`}
                        className="h-full"
                        style={{
                          width: `${Math.max(option.percentage, option.count > 0 ? 4 : 0)}%`,
                          backgroundColor: barPalette[index % barPalette.length],
                        }}
                      />
                    ))}
                  </div>
                </div>
                <div className="mt-3 flex flex-wrap gap-4 text-xs" style={{ opacity: 0.8 }}>
                  {question.optionTallies.map((option) => (
                    <span key={`${question.id}-${option.option}-label`}>
                      <strong>{option.option}</strong>: {option.count} · {option.percentage.toFixed(1)}%
                    </span>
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

const barPalette = ['var(--accent)', '#fb923c', '#f472b6', '#38bdf8'];
