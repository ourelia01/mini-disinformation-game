'use client';

import { useEffect, useState } from 'react';
import AdminShell from '../_components/AdminShell';

type Article = {
  id: string;
  slug: string;
  title: string;
  topic_tag: string;
  stage_num: number;
  task: string | null;
  body_md: string | null;
};

type Variant = {
  id: string;
  article_id: string;
  variant: string;
  title: string;
  description: string | null;
  body_md: string;
};

function slugify(input: string) {
  return input
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 64) || 'article';
}

export default function ContentPage() {
  const [articles, setArticles] = useState<Article[]>([]);
  const [variants, setVariants] = useState<Variant[]>([]);
  const [articleForm, setArticleForm] = useState({
    id: '',
    slug: '',
    title: '',
    topicTag: '',
    stageNum: 1,
    task: '',
    bodyMd: '',
  });
  const [variantForm, setVariantForm] = useState({
    id: '',
    articleId: '',
    variantKey: 'A',
    title: '',
    description: '',
    bodyMd: '',
  });
  const [status, setStatus] = useState('');

  const selectedArticle = articles.find((article) => article.id === articleForm.id) ?? null;
  const selectedVariants = selectedArticle
    ? variants.filter((variant) => variant.article_id === selectedArticle.id)
    : [];

  useEffect(() => {
    if (!selectedArticle || variantForm.id) return;
    setVariantForm((prev) => ({ ...prev, articleId: selectedArticle.id }));
  }, [selectedArticle, variantForm.id]);

  const load = async () => {
    const [articleRes, variantRes] = await Promise.all([
      fetch('/api/admin/articles', { credentials: 'include' }),
      fetch('/api/admin/article-variants', { credentials: 'include' }),
    ]);
    if (articleRes.ok) {
      const data = await articleRes.json();
      setArticles(data.articles || []);
    }
    if (variantRes.ok) {
      const data = await variantRes.json();
      setVariants(data.variants || []);
    }
  };

  useEffect(() => {
    void load();
  }, []);

  const saveArticle = async (event: React.FormEvent) => {
    event.preventDefault();
    setStatus('Saving article…');
    const finalSlug = articleForm.id ? articleForm.slug : slugify(articleForm.title);
    const payload = {
      slug: finalSlug,
      title: articleForm.title,
      topicTag: articleForm.topicTag,
      stageNum: Number(articleForm.stageNum),
      task: articleForm.task,
      bodyMd: articleForm.bodyMd,
    };
    const endpoint = articleForm.id ? `/api/admin/articles/${articleForm.id}` : '/api/admin/articles';
    const method = articleForm.id ? 'PATCH' : 'POST';
    const res = await fetch(endpoint, {
      method,
      headers: { 'Content-Type': 'application/json' },
      credentials: 'include',
      body: JSON.stringify(payload),
    });
    if (!res.ok) {
      setStatus('Unable to save article.');
      return;
    }
    setStatus('Article saved.');
    setArticleForm({ id: '', slug: '', title: '', topicTag: '', stageNum: 1, task: '', bodyMd: '' });
    await load();
  };

  const saveVariant = async (event: React.FormEvent) => {
    event.preventDefault();
    setStatus('Saving variant…');
    const payload = {
      articleId: variantForm.articleId,
      variantKey: variantForm.variantKey,
      title: variantForm.title,
      description: variantForm.description,
      bodyMd: variantForm.bodyMd,
    };
    const endpoint = variantForm.id ? `/api/admin/article-variants/${variantForm.id}` : '/api/admin/article-variants';
    const method = variantForm.id ? 'PATCH' : 'POST';
    const res = await fetch(endpoint, {
      method,
      headers: { 'Content-Type': 'application/json' },
      credentials: 'include',
      body: JSON.stringify(payload),
    });
    if (!res.ok) {
      setStatus('Unable to save variant.');
      return;
    }
    setVariantForm({ id: '', articleId: '', variantKey: 'A', title: '', description: '', bodyMd: '' });
    setStatus('Variant saved.');
    await load();
  };

  const openVariantEditor = (variant?: Variant, forcedKey?: 'A' | 'B') => {
    if (variant) {
      setVariantForm({
        id: variant.id,
        articleId: variant.article_id,
        variantKey: variant.variant,
        title: variant.title,
        description: variant.description ?? '',
        bodyMd: variant.body_md,
      });
      return;
    }
    if (!selectedArticle) return;
    setVariantForm({
      id: '',
      articleId: selectedArticle.id,
      variantKey: forcedKey ?? 'A',
      title: '',
      description: '',
      bodyMd: '',
    });
  };

  return (
    <AdminShell title="Content">
      {status ? <p className="mb-4 text-xs" style={{ color: 'var(--foreground)', opacity: 0.7 }}>{status}</p> : null}
      <div className="grid gap-6 lg:grid-cols-[1.1fr_0.9fr]">
        <section className="rounded-3xl border border-[var(--border)] bg-[var(--surface)] p-6 shadow-sm">
          <h2 className="text-xl font-bold" style={{ color: 'var(--foreground)' }}>
            Articles
          </h2>
          <div className="mt-4 flex flex-col gap-3 text-sm" style={{ color: 'var(--foreground)' }}>
            {articles.map((article) => (
              <button
                key={article.id}
                type="button"
                onClick={() => {
                  setArticleForm({
                    id: article.id,
                    slug: article.slug,
                    title: article.title,
                    topicTag: article.topic_tag,
                    stageNum: article.stage_num,
                    task: article.task ?? '',
                    bodyMd: article.body_md ?? '',
                  });
                  setVariantForm((prev) =>
                    prev.id
                      ? prev
                      : {
                          ...prev,
                          articleId: article.id,
                          variantKey: article.stage_num === 2 ? prev.variantKey : 'A',
                        }
                  );
                }}
                className="rounded-2xl border border-[var(--border)] p-4 text-left transition hover:-translate-y-0.5 hover:border-[var(--accent)]/40 active:scale-[0.99]"
              >
                <p className="text-xs uppercase tracking-[0.2em]" style={{ opacity: 0.6 }}>
                  Stage {article.stage_num}
                </p>
                <p className="font-semibold">{article.title || article.slug}</p>
                <p className="text-xs" style={{ opacity: 0.6 }}>
                  {article.topic_tag}
                </p>
              </button>
            ))}
          </div>
          <form onSubmit={saveArticle} className="mt-6 flex flex-col gap-3 text-sm">
            <HelpLabel label="Title" help="Shown to participants.">
              <input
                className="mt-2 w-full rounded-xl border border-[var(--border)] bg-[var(--background)] px-3 py-2"
                value={articleForm.title}
                onChange={(event) => setArticleForm((prev) => ({ ...prev, title: event.target.value }))}
                required
              />
            </HelpLabel>
            <HelpLabel label="Topic tag" help="Short tag displayed above the article.">
              <input
                className="mt-2 w-full rounded-xl border border-[var(--border)] bg-[var(--background)] px-3 py-2"
                value={articleForm.topicTag}
                onChange={(event) => setArticleForm((prev) => ({ ...prev, topicTag: event.target.value }))}
                required
              />
            </HelpLabel>
            <HelpLabel label="Stage" help="Either Stage 1 (observe) or Stage 2 (chat).">
              <input
                type="number"
                min={1}
                max={2}
                className="mt-2 w-full rounded-xl border border-[var(--border)] bg-[var(--background)] px-3 py-2"
                value={articleForm.stageNum}
                onChange={(event) => setArticleForm((prev) => ({ ...prev, stageNum: Number(event.target.value) }))}
              />
            </HelpLabel>
            <HelpLabel label="Task" help="Shown as the briefing strip once the article opens.">
              <textarea
                className="mt-2 w-full rounded-xl border border-[var(--border)] bg-[var(--background)] px-3 py-2"
                value={articleForm.task}
                onChange={(event) => setArticleForm((prev) => ({ ...prev, task: event.target.value }))}
              />
            </HelpLabel>
            <HelpLabel label="Article body" help="Markdown content. Required for Stage 1 so everyone reads the same version.">
              <textarea
                className="mt-2 w-full rounded-xl border border-[var(--border)] bg-[var(--background)] px-3 py-2"
                value={articleForm.bodyMd}
                onChange={(event) => setArticleForm((prev) => ({ ...prev, bodyMd: event.target.value }))}
                rows={6}
                required={Number(articleForm.stageNum) === 1}
              />
            </HelpLabel>
            <button
              type="submit"
              className="mt-2 btn"
            >
              {articleForm.id ? 'Update article' : 'Create article'}
            </button>
          </form>
        </section>

        <section className="rounded-3xl border border-[var(--border)] bg-[var(--surface)] p-6 shadow-sm">
          <h2 className="text-xl font-bold" style={{ color: 'var(--foreground)' }}>
            Variants
          </h2>
          <div className="mt-4 text-sm" style={{ color: 'var(--foreground)' }}>
            {!selectedArticle ? (
              <p style={{ opacity: 0.6 }}>Select an article to manage its variants.</p>
            ) : (
              <div className="flex flex-col gap-4">
                <div>
                  <p className="text-xs" style={{ opacity: 0.7 }}>
                    Editing variants for <strong>{selectedArticle.title}</strong> (Stage {selectedArticle.stage_num})
                  </p>
                  <p className="text-xs" style={{ opacity: 0.6 }}>
                    Stage 1 defaults to a single story, but you can still create alternate copies. Stage 2 requires both Variant A and Variant B so participants can be split silently.
                  </p>
                </div>
                <div className="grid gap-3">
                  {(['A', 'B'] as const).map((slot) => {
                    const slotVariant = selectedVariants.find((variant) => variant.variant === slot);
                    const isEmpty = !slotVariant;
                    const containerClass = isEmpty
                      ? 'border-2 border-dashed border-[var(--border)]/70 bg-transparent'
                      : 'border border-[var(--border)] bg-[var(--surface)]';
                    return (
                      <div key={slot} className={`rounded-2xl p-4 text-sm transition ${containerClass}`}>
                        <div className="flex items-center justify-between">
                          <span className="font-semibold">Variant {slot}</span>
                          <button
                            type="button"
                            className={isEmpty ? 'btn btn-outline btn-xs' : 'btn btn-xs'}
                            onClick={() =>
                              slotVariant ? openVariantEditor(slotVariant) : openVariantEditor(undefined, slot)
                            }
                          >
                            {isEmpty ? 'Add Variant' : 'Edit'}
                          </button>
                        </div>
                        {slotVariant ? (
                          <div className="mt-2">
                            <p className="text-sm font-semibold" style={{ color: 'var(--foreground)' }}>
                              {slotVariant.title}
                            </p>
                            {slotVariant.description ? (
                              <p className="text-xs" style={{ opacity: 0.65 }}>
                                {slotVariant.description}
                              </p>
                            ) : null}
                          </div>
                        ) : (
                          <p className="mt-2 text-xs" style={{ opacity: 0.65 }}>
                            Create a new variant (copy) of the selected article.
                          </p>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
          <form onSubmit={saveVariant} className="mt-6 flex flex-col gap-3 text-sm">
            <HelpLabel label="Article" help="Assign this variant to one of the two articles.">
              <select
                className="mt-2 w-full rounded-xl border border-[var(--border)] bg-[var(--background)] px-3 py-2"
                value={variantForm.articleId}
                onChange={(event) => setVariantForm((prev) => ({ ...prev, articleId: event.target.value }))}
                required
              >
                <option value="">Select article</option>
                {articles.map((article) => (
                  <option key={article.id} value={article.id}>
                    {article.title || article.slug} (Stage {article.stage_num})
                  </option>
                ))}
              </select>
            </HelpLabel>
            <HelpLabel label="Variant key" help="Use A or B to control assignments.">
              <select
                className="mt-2 w-full rounded-xl border border-[var(--border)] bg-[var(--background)] px-3 py-2"
                value={variantForm.variantKey}
                onChange={(event) => setVariantForm((prev) => ({ ...prev, variantKey: event.target.value }))}
              >
                <option value="A">Variant A</option>
                <option value="B">Variant B</option>
              </select>
            </HelpLabel>
            <HelpLabel label="Title" help="Headline shown to participants.">
              <input
                className="mt-2 w-full rounded-xl border border-[var(--border)] bg-[var(--background)] px-3 py-2"
                value={variantForm.title}
                onChange={(event) => setVariantForm((prev) => ({ ...prev, title: event.target.value }))}
                required
              />
            </HelpLabel>
            <HelpLabel label="Description" help="Optional subhead.">
              <input
                className="mt-2 w-full rounded-xl border border-[var(--border)] bg-[var(--background)] px-3 py-2"
                value={variantForm.description}
                onChange={(event) => setVariantForm((prev) => ({ ...prev, description: event.target.value }))}
              />
            </HelpLabel>
            <HelpLabel label="Body" help="Markdown content for the article.">
              <textarea
                className="mt-2 w-full rounded-xl border border-[var(--border)] bg-[var(--background)] px-3 py-2"
                value={variantForm.bodyMd}
                onChange={(event) => setVariantForm((prev) => ({ ...prev, bodyMd: event.target.value }))}
                rows={6}
                required
              />
            </HelpLabel>
            <button
              type="submit"
              className="mt-2 btn"
            >
              {variantForm.id ? 'Update variant' : 'Create variant'}
            </button>
          </form>
        </section>
      </div>
    </AdminShell>
  );
}

function HelpLabel({ label, help, children }: { label: string; help: string; children: React.ReactNode }) {
  return (
    <label className="text-sm font-medium" style={{ color: 'var(--foreground)' }}>
      <span className="inline-flex items-center gap-1">
        {label}
        <span
          className="inline-flex h-4 w-4 items-center justify-center rounded-full border border-[var(--border)] text-[10px]"
          title={help}
        >
          ?
        </span>
      </span>
      {children}
    </label>
  );
}
