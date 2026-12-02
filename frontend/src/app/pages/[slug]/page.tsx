'use client';

import React, { useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import Link from 'next/link';
import { ArrowLeft, FileText, Loader2, AlertTriangle } from 'lucide-react';
import { useTheme } from '../../../context/ThemeContext';
import { CmsPageItem } from '@job-portal/sdk';

export default function DynamicCmsPage() {
  const params = useParams();
  const slug = typeof params?.slug === 'string' ? params.slug : Array.isArray(params?.slug) ? params.slug[0] : '';
  const { sdk } = useTheme();

  const [page, setPage] = useState<CmsPageItem | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!slug) return;
    let cancelled = false;
    setLoading(true);
    setError(null);
    sdk
      .getCmsPageBySlug(slug)
      .then((res) => {
        if (!cancelled) {
          setPage(res);
          setLoading(false);
        }
      })
      .catch((err: any) => {
        if (!cancelled) {
          setError(err?.message || 'Page not found');
          setLoading(false);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [slug, sdk]);

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 py-14 px-4 sm:px-6 lg:px-8">
      <div className="max-w-4xl mx-auto">
        <Link
          href="/"
          className="inline-flex items-center gap-2 text-xs font-semibold text-indigo-600 dark:text-indigo-400 hover:underline mb-6"
        >
          <ArrowLeft className="w-4 h-4" />
          Back to Home
        </Link>

        {loading ? (
          <div className="bg-white dark:bg-slate-900 p-12 rounded-2xl border border-slate-200 dark:border-slate-800 flex items-center justify-center gap-3 text-slate-500">
            <Loader2 className="w-5 h-5 animate-spin text-indigo-600" /> Loading page...
          </div>
        ) : error || !page ? (
          <div className="bg-white dark:bg-slate-900 p-10 rounded-2xl border border-slate-200 dark:border-slate-800 text-center space-y-3">
            <AlertTriangle className="w-10 h-10 text-amber-500 mx-auto" />
            <h1 className="text-xl font-bold text-slate-900 dark:text-white">Page Not Found</h1>
            <p className="text-sm text-slate-500">{error || 'This CMS page does not exist or is unpublished.'}</p>
          </div>
        ) : (
          <article className="bg-white dark:bg-slate-900 p-8 sm:p-10 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm space-y-6">
            <header className="border-b border-slate-200 dark:border-slate-800 pb-6 space-y-2">
              <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-indigo-50 dark:bg-indigo-950/50 text-indigo-700 dark:text-indigo-300 text-[11px] font-semibold">
                <FileText className="w-3.5 h-3.5" />
                {page.slug}
              </div>
              <h1 className="text-2xl sm:text-4xl font-extrabold text-slate-900 dark:text-white">
                {page.title}
              </h1>
              {(page.seoDescription || page.metaDescription) && (
                <p className="text-sm text-slate-500 dark:text-slate-400">
                  {page.seoDescription || page.metaDescription}
                </p>
              )}
            </header>

            <div
              className="prose prose-slate dark:prose-invert max-w-none leading-relaxed"
              dangerouslySetInnerHTML={{
                __html: page.contentHtml || page.content || '<p>No content available yet.</p>',
              }}
            />
          </article>
        )}
      </div>
    </div>
  );
}
