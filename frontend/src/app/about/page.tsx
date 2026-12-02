'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  Building2,
  Users,
  ShieldCheck,
  Sparkles,
  Globe,
  CheckCircle2,
  ArrowRight,
  Briefcase,
} from 'lucide-react';
import { useTheme } from '../../context/ThemeContext';
import { AboutUsStructuredData, DEFAULT_ABOUT_US_DATA } from '../../lib/cms-defaults';

function renderPillarIcon(name: string) {
  switch (name) {
    case 'Users':
      return <Users className="w-6 h-6 text-indigo-600 dark:text-indigo-400" />;
    case 'ShieldCheck':
      return <ShieldCheck className="w-6 h-6 text-emerald-600 dark:text-emerald-400" />;
    case 'Sparkles':
      return <Sparkles className="w-6 h-6 text-amber-500" />;
    case 'Globe':
      return <Globe className="w-6 h-6 text-sky-600 dark:text-sky-400" />;
    case 'CheckCircle2':
      return <CheckCircle2 className="w-6 h-6 text-emerald-600 dark:text-emerald-400" />;
    case 'Building2':
    default:
      return <Building2 className="w-6 h-6 text-indigo-600 dark:text-indigo-400" />;
  }
}

export default function AboutPage() {
  const { sdk } = useTheme();
  const [content, setContent] = useState<AboutUsStructuredData>(DEFAULT_ABOUT_US_DATA);
  const [extraHtml, setExtraHtml] = useState<string>('');

  useEffect(() => {
    let cancelled = false;
    sdk
      .getCmsPageBySlug('about-us')
      .then((page) => {
        if (cancelled || !page) return;
        const sd = (page.structuredData || {}) as Partial<AboutUsStructuredData>;
        setContent({
          ...DEFAULT_ABOUT_US_DATA,
          ...sd,
          metrics: Array.isArray(sd.metrics) && sd.metrics.length > 0 ? sd.metrics : DEFAULT_ABOUT_US_DATA.metrics,
          pillars: Array.isArray(sd.pillars) && sd.pillars.length > 0 ? sd.pillars : DEFAULT_ABOUT_US_DATA.pillars,
        });
        if (page.contentHtml && page.contentHtml.trim()) {
          setExtraHtml(page.contentHtml);
        }
      })
      .catch(() => {
        // Keep default fallback content on network error
      });
    return () => {
      cancelled = true;
    };
  }, [sdk]);

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 py-14 px-4 sm:px-6 lg:px-8">
      <div className="max-w-6xl mx-auto space-y-16">
        {/* Hero */}
        <section className="text-center max-w-3xl mx-auto space-y-5">
          <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-indigo-50 dark:bg-indigo-950/50 border border-indigo-200 dark:border-indigo-800 text-indigo-700 dark:text-indigo-300 text-xs font-semibold">
            <Sparkles className="w-3.5 h-3.5" />
            {content.badgeText}
          </div>
          <h1 className="text-3xl sm:text-5xl font-extrabold tracking-tight text-slate-900 dark:text-white leading-tight">
            {content.heroTitle}
          </h1>
          <p className="text-base sm:text-lg text-slate-600 dark:text-slate-400 leading-relaxed">
            {content.heroSubtitle}
          </p>
        </section>

        {/* Metrics Grid */}
        <section className="grid grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6">
          {content.metrics.map((metric, idx) => (
            <div
              key={idx}
              className="bg-white dark:bg-slate-900 p-6 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm text-center"
            >
              <div className="text-2xl sm:text-3xl font-extrabold text-indigo-600 dark:text-indigo-400">
                {metric.value}
              </div>
              <div className="text-xs sm:text-sm font-medium text-slate-600 dark:text-slate-400 mt-1.5">
                {metric.label}
              </div>
            </div>
          ))}
        </section>

        {/* Core Architecture / Pillars */}
        <section className="space-y-8">
          <div className="text-center max-w-2xl mx-auto">
            <h2 className="text-2xl sm:text-3xl font-bold text-slate-900 dark:text-white">
              {content.sectionTitle}
            </h2>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {content.pillars.map((pillar, idx) => (
              <div
                key={idx}
                className="bg-white dark:bg-slate-900 p-7 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm space-y-3"
              >
                <div className="w-12 h-12 rounded-xl bg-indigo-50 dark:bg-indigo-950/50 flex items-center justify-center">
                  {renderPillarIcon(pillar.icon)}
                </div>
                <h3 className="text-lg font-bold text-slate-900 dark:text-white">{pillar.title}</h3>
                <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                  {pillar.description}
                </p>
              </div>
            ))}
          </div>
        </section>

        {/* Optional Admin-Edited Rich Content Block */}
        {extraHtml && (
          <section className="bg-white dark:bg-slate-900 p-8 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm">
            <div
              className="prose prose-slate dark:prose-invert max-w-none"
              dangerouslySetInnerHTML={{ __html: extraHtml }}
            />
          </section>
        )}

        {/* Bottom CTA */}
        <section className="bg-gradient-to-br from-indigo-600 to-violet-700 rounded-3xl p-8 sm:p-12 text-center text-white shadow-xl space-y-5">
          <h2 className="text-2xl sm:text-3xl font-bold">{content.ctaTitle}</h2>
          <p className="text-indigo-100 max-w-2xl mx-auto text-sm sm:text-base">
            {content.ctaSubtitle}
          </p>
          <div className="flex flex-wrap items-center justify-center gap-4 pt-2">
            <Link
              href={content.ctaPrimaryHref || '/auth/register/company'}
              className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-white text-indigo-700 font-semibold text-sm hover:bg-indigo-50 transition-colors"
            >
              {content.ctaPrimaryText}
              <ArrowRight className="w-4 h-4" />
            </Link>
            <Link
              href={content.ctaSecondaryHref || '/jobs'}
              className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-indigo-500/30 border border-white/30 text-white font-semibold text-sm hover:bg-indigo-500/50 transition-colors"
            >
              <Briefcase className="w-4 h-4" />
              {content.ctaSecondaryText}
            </Link>
          </div>
        </section>
      </div>
    </div>
  );
}
