'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { DashboardLayout } from '../../../components/DashboardLayout';
import {
  FileText,
  Globe,
  Plus,
  Edit2,
  Trash2,
  ExternalLink,
  Save,
  CheckCircle2,
  AlertTriangle,
  Loader2,
  RefreshCw,
  PhoneCall,
  Info,
  X,
  Search,
  Eye,
  Code2,
} from 'lucide-react';
import { useTheme } from '../../../context/ThemeContext';
import { CmsPageItem } from '@job-portal/sdk';
import {
  AboutUsStructuredData,
  ContactUsStructuredData,
  DEFAULT_ABOUT_US_DATA,
  DEFAULT_CONTACT_US_DATA,
  getPublicCmsPageUrl,
} from '../../../lib/cms-defaults';

type CmsTabKey = 'pages' | 'about' | 'contact' | 'translations';

const LOCALE_LABELS: Record<string, string> = {
  en: 'English (en)',
  hi: 'Hindi (hi)',
  es: 'Spanish (es)',
  fr: 'French (fr)',
  de: 'German (de)',
  ar: 'Arabic (ar)',
};

const PILLAR_ICONS = ['Building2', 'Users', 'ShieldCheck', 'Sparkles', 'Globe', 'CheckCircle2'];

export default function SuperAdminCmsPage() {
  const { sdk } = useTheme();
  const [activeTab, setActiveTab] = useState<CmsTabKey>('pages');
  const [pages, setPages] = useState<CmsPageItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [syncing, setSyncing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [banner, setBanner] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

  // Generic CMS Modal State
  const [modalOpen, setModalOpen] = useState(false);
  const [previewHtmlMode, setPreviewHtmlMode] = useState(false);
  const [editingPage, setEditingPage] = useState<{
    id?: string;
    title: string;
    slug: string;
    locale: string;
    contentHtml: string;
    seoTitle: string;
    seoDescription: string;
    isPublished: boolean;
    structuredData?: Record<string, any> | null;
  }>({
    title: '',
    slug: '',
    locale: 'en',
    contentHtml: '',
    seoTitle: '',
    seoDescription: '',
    isPublished: true,
    structuredData: null,
  });

  // About Us Structured Form State
  const [aboutPageId, setAboutPageId] = useState<string | undefined>(undefined);
  const [aboutTitle, setAboutTitle] = useState('About Us');
  const [aboutSeoTitle, setAboutSeoTitle] = useState('About Camzy Jobs | Enterprise Hiring Infrastructure');
  const [aboutSeoDescription, setAboutSeoDescription] = useState('');
  const [aboutIsPublished, setAboutIsPublished] = useState(true);
  const [aboutExtraHtml, setAboutExtraHtml] = useState('');
  const [aboutData, setAboutData] = useState<AboutUsStructuredData>(DEFAULT_ABOUT_US_DATA);

  // Contact Us Structured Form State
  const [contactPageId, setContactPageId] = useState<string | undefined>(undefined);
  const [contactTitle, setContactTitle] = useState('Contact Us');
  const [contactSeoTitle, setContactSeoTitle] = useState('Contact Camzy Jobs | Enterprise Support & Sales');
  const [contactSeoDescription, setContactSeoDescription] = useState('');
  const [contactIsPublished, setContactIsPublished] = useState(true);
  const [contactExtraHtml, setContactExtraHtml] = useState('');
  const [contactData, setContactData] = useState<ContactUsStructuredData>(DEFAULT_CONTACT_US_DATA);
  const [contactSubjectsText, setContactSubjectsText] = useState(
    DEFAULT_CONTACT_US_DATA.subjectOptions.join('\n')
  );

  const hydrateStructuredEditors = (list: CmsPageItem[]) => {
    const aboutRow = list.find((p) => p.slug === 'about-us' && (p.locale || 'en') === 'en');
    if (aboutRow) {
      setAboutPageId(aboutRow.id);
      setAboutTitle(aboutRow.title || 'About Us');
      setAboutSeoTitle(aboutRow.seoTitle || aboutRow.metaTitle || '');
      setAboutSeoDescription(aboutRow.seoDescription || aboutRow.metaDescription || '');
      setAboutIsPublished(aboutRow.isPublished ?? true);
      setAboutExtraHtml(aboutRow.contentHtml || aboutRow.content || '');
      const sd = (aboutRow.structuredData || {}) as Partial<AboutUsStructuredData>;
      setAboutData({
        ...DEFAULT_ABOUT_US_DATA,
        ...sd,
        metrics: Array.isArray(sd.metrics) && sd.metrics.length > 0 ? sd.metrics : DEFAULT_ABOUT_US_DATA.metrics,
        pillars: Array.isArray(sd.pillars) && sd.pillars.length > 0 ? sd.pillars : DEFAULT_ABOUT_US_DATA.pillars,
      });
    }

    const contactRow = list.find((p) => p.slug === 'contact-us' && (p.locale || 'en') === 'en');
    if (contactRow) {
      setContactPageId(contactRow.id);
      setContactTitle(contactRow.title || 'Contact Us');
      setContactSeoTitle(contactRow.seoTitle || contactRow.metaTitle || '');
      setContactSeoDescription(contactRow.seoDescription || contactRow.metaDescription || '');
      setContactIsPublished(contactRow.isPublished ?? true);
      setContactExtraHtml(contactRow.contentHtml || contactRow.content || '');
      const sd = (contactRow.structuredData || {}) as Partial<ContactUsStructuredData>;
      const mergedContact: ContactUsStructuredData = {
        ...DEFAULT_CONTACT_US_DATA,
        ...sd,
        subjectOptions:
          Array.isArray(sd.subjectOptions) && sd.subjectOptions.length > 0
            ? sd.subjectOptions
            : DEFAULT_CONTACT_US_DATA.subjectOptions,
      };
      setContactData(mergedContact);
      setContactSubjectsText(mergedContact.subjectOptions.join('\n'));
    }
  };

  const loadPages = async () => {
    try {
      setLoading(true);
      const data = await sdk.getCmsPages();
      const list = Array.isArray(data) ? data : [];
      setPages(list);
      hydrateStructuredEditors(list);
    } catch (err: any) {
      setBanner({ type: 'error', message: err?.message || 'Failed to load CMS pages' });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadPages();
  }, []);

  const primaryPages = useMemo(() => {
    const q = searchQuery.toLowerCase().trim();
    return pages
      .filter((p) => (p.locale || p.language || 'en') === 'en')
      .filter(
        (p) =>
          !q ||
          p.title.toLowerCase().includes(q) ||
          p.slug.toLowerCase().includes(q)
      );
  }, [pages, searchQuery]);

  const translatedPages = useMemo(() => {
    const q = searchQuery.toLowerCase().trim();
    return pages
      .filter((p) => (p.locale || p.language || 'en') !== 'en')
      .filter(
        (p) =>
          !q ||
          p.title.toLowerCase().includes(q) ||
          p.slug.toLowerCase().includes(q) ||
          (p.locale || '').toLowerCase().includes(q)
      );
  }, [pages, searchQuery]);

  const handleSyncWebsitePages = async (reset = false) => {
    try {
      setSyncing(true);
      setBanner(null);
      const res = await sdk.syncDefaultCmsPages(reset);
      setPages(res.pages || []);
      hydrateStructuredEditors(res.pages || []);
      setBanner({
        type: 'success',
        message: `Synced live website pages cleanly (${res.upserted} updated, ${res.removedDuplicates} duplicates removed).`,
      });
    } catch (err: any) {
      setBanner({ type: 'error', message: err?.message || 'Failed to sync website pages' });
    } finally {
      setSyncing(false);
    }
  };

  const openNewModal = (defaultLocale = 'en') => {
    setPreviewHtmlMode(false);
    setEditingPage({
      title: '',
      slug: '',
      locale: defaultLocale,
      contentHtml: '<h2>Page Heading</h2>\n<p>Enter your page content here...</p>',
      seoTitle: '',
      seoDescription: '',
      isPublished: true,
      structuredData: null,
    });
    setModalOpen(true);
  };

  const openEditPage = (page: CmsPageItem, forceModal = false) => {
    const locale = page.locale || page.language || 'en';
    if (!forceModal && locale === 'en' && page.slug === 'contact-us') {
      setActiveTab('contact');
      return;
    }
    if (!forceModal && locale === 'en' && page.slug === 'about-us') {
      setActiveTab('about');
      return;
    }

    setPreviewHtmlMode(false);
    setEditingPage({
      id: page.id,
      title: page.title || '',
      slug: page.slug || '',
      locale,
      contentHtml: page.contentHtml || page.content || '',
      seoTitle: page.seoTitle || page.metaTitle || '',
      seoDescription: page.seoDescription || page.metaDescription || '',
      isPublished: page.isPublished ?? true,
      structuredData: page.structuredData ?? null,
    });
    setModalOpen(true);
  };

  const handleSaveModalPage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingPage.title.trim() || !editingPage.slug.trim()) {
      setBanner({ type: 'error', message: 'Page title and slug are required.' });
      return;
    }

    try {
      setSaving(true);
      setBanner(null);
      await sdk.saveCmsPage({
        id: editingPage.id,
        title: editingPage.title.trim(),
        slug: editingPage.slug.toLowerCase().trim(),
        locale: editingPage.locale || 'en',
        contentHtml: editingPage.contentHtml,
        seoTitle: editingPage.seoTitle,
        seoDescription: editingPage.seoDescription,
        isPublished: editingPage.isPublished,
        structuredData: editingPage.structuredData,
      });
      setModalOpen(false);
      setBanner({ type: 'success', message: `Saved "${editingPage.title}" successfully.` });
      await loadPages();
    } catch (err: any) {
      setBanner({ type: 'error', message: err?.message || 'Failed to save CMS page' });
    } finally {
      setSaving(false);
    }
  };

  const handleSaveAboutUs = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      setSaving(true);
      setBanner(null);
      const saved = await sdk.saveCmsPage({
        id: aboutPageId,
        title: aboutTitle.trim() || 'About Us',
        slug: 'about-us',
        locale: 'en',
        seoTitle: aboutSeoTitle.trim(),
        seoDescription: aboutSeoDescription.trim(),
        contentHtml: aboutExtraHtml,
        isPublished: aboutIsPublished,
        structuredData: aboutData,
      });
      setAboutPageId(saved.id);
      setBanner({
        type: 'success',
        message: 'About Us page updated! Live changes are now active on /about.',
      });
      await loadPages();
    } catch (err: any) {
      setBanner({ type: 'error', message: err?.message || 'Failed to save About Us page' });
    } finally {
      setSaving(false);
    }
  };

  const handleSaveContactUs = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      setSaving(true);
      setBanner(null);
      const parsedSubjects = contactSubjectsText
        .split('\n')
        .map((s) => s.trim())
        .filter(Boolean);
      const payloadStructured: ContactUsStructuredData = {
        ...contactData,
        subjectOptions:
          parsedSubjects.length > 0 ? parsedSubjects : DEFAULT_CONTACT_US_DATA.subjectOptions,
      };
      const saved = await sdk.saveCmsPage({
        id: contactPageId,
        title: contactTitle.trim() || 'Contact Us',
        slug: 'contact-us',
        locale: 'en',
        seoTitle: contactSeoTitle.trim(),
        seoDescription: contactSeoDescription.trim(),
        contentHtml: contactExtraHtml,
        isPublished: contactIsPublished,
        structuredData: payloadStructured,
      });
      setContactPageId(saved.id);
      setContactData(payloadStructured);
      setBanner({
        type: 'success',
        message: 'Contact Us page updated! Live changes are now active on /contact.',
      });
      await loadPages();
    } catch (err: any) {
      setBanner({ type: 'error', message: err?.message || 'Failed to save Contact Us page' });
    } finally {
      setSaving(false);
    }
  };

  const handleDeletePage = async (page: CmsPageItem) => {
    if (!confirm(`Delete CMS page "${page.title}" (${page.slug})?`)) return;
    try {
      setBanner(null);
      await sdk.deleteCmsPage(page.id);
      setBanner({ type: 'success', message: `Deleted "${page.title}".` });
      await loadPages();
    } catch (err: any) {
      setBanner({ type: 'error', message: err?.message || 'Failed to delete CMS page' });
    }
  };

  const inputClass =
    'w-full px-3.5 py-2.5 text-sm rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500';
  const labelClass = 'block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5';

  return (
    <DashboardLayout role="SUPER_ADMIN">
      <div className="max-w-6xl mx-auto space-y-6 pb-12">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white dark:bg-slate-950 p-6 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm">
          <div>
            <h1 className="text-2xl font-bold text-slate-900 dark:text-white flex items-center gap-2.5">
              <FileText className="w-6 h-6 text-indigo-600 dark:text-indigo-400" />
              Website CMS & Public Pages
            </h1>
            <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
              Manage live public website content including About Us, Contact Us details, legal policies, and custom pages.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => handleSyncWebsitePages(false)}
              disabled={syncing}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-900 transition-colors cursor-pointer disabled:opacity-60"
            >
              {syncing ? <Loader2 className="w-4 h-4 animate-spin" /> : <RefreshCw className="w-4 h-4" />}
              Sync Website Pages
            </button>
            <button
              type="button"
              onClick={() => openNewModal(activeTab === 'translations' ? 'hi' : 'en')}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold shadow-sm transition-colors cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              Add CMS Page
            </button>
          </div>
        </div>

        {/* Status Banner */}
        {banner && (
          <div
            className={`p-4 rounded-xl border flex items-center justify-between gap-3 text-sm ${
              banner.type === 'success'
                ? 'bg-emerald-50 dark:bg-emerald-950/30 border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-300'
                : 'bg-rose-50 dark:bg-rose-950/30 border-rose-200 dark:border-rose-800 text-rose-800 dark:text-rose-300'
            }`}
          >
            <div className="flex items-center gap-2.5">
              {banner.type === 'success' ? (
                <CheckCircle2 className="w-5 h-5 shrink-0" />
              ) : (
                <AlertTriangle className="w-5 h-5 shrink-0" />
              )}
              <span>{banner.message}</span>
            </div>
            <button
              type="button"
              onClick={() => setBanner(null)}
              className="p-1 hover:opacity-75 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        {/* Navigation Tabs */}
        <div className="flex flex-wrap gap-2 bg-white dark:bg-slate-950 p-2 rounded-2xl border border-slate-200 dark:border-slate-800">
          {[
            { id: 'pages', label: `All CMS Pages (${primaryPages.length})`, icon: FileText },
            { id: 'about', label: 'About Us Page (/about)', icon: Info },
            { id: 'contact', label: 'Contact Us Form (/contact)', icon: PhoneCall },
            { id: 'translations', label: `Translated Pages (${translatedPages.length})`, icon: Globe },
          ].map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id as CmsTabKey)}
                className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-semibold transition-all cursor-pointer ${
                  active
                    ? 'bg-indigo-600 text-white shadow-sm'
                    : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-900'
                }`}
              >
                <Icon className="w-4 h-4" />
                {tab.label}
              </button>
            );
          })}
        </div>

        {/* TAB 1 & 4: List of CMS Pages / Translations */}
        {(activeTab === 'pages' || activeTab === 'translations') && (
          <div className="bg-white dark:bg-slate-950 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm overflow-hidden">
            <div className="p-4 border-b border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="relative flex-1 max-w-md">
                <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search by title or slug..."
                  className="w-full pl-10 pr-4 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>
              <div className="text-xs text-slate-500 dark:text-slate-400">
                Click <strong>Edit</strong> on About Us or Contact Us to edit live website sections &amp; contact details.
              </div>
            </div>

            {loading ? (
              <div className="p-12 flex items-center justify-center text-slate-500 gap-2 text-sm">
                <Loader2 className="w-5 h-5 animate-spin text-indigo-600" /> Loading CMS pages...
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="bg-slate-50 dark:bg-slate-900/60 border-b border-slate-200 dark:border-slate-800 text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                      <th className="py-3.5 px-5">Page Title</th>
                      <th className="py-3.5 px-4">Slug / Live URL</th>
                      <th className="py-3.5 px-4">Locale</th>
                      <th className="py-3.5 px-4">Status</th>
                      <th className="py-3.5 px-4">Updated</th>
                      <th className="py-3.5 px-5 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80 text-sm">
                    {(activeTab === 'pages' ? primaryPages : translatedPages).length === 0 ? (
                      <tr>
                        <td colSpan={6} className="py-10 text-center text-slate-500 text-sm">
                          No pages found. Click <strong>Sync Website Pages</strong> or <strong>Add CMS Page</strong>.
                        </td>
                      </tr>
                    ) : (
                      (activeTab === 'pages' ? primaryPages : translatedPages).map((page) => {
                        const liveHref = getPublicCmsPageUrl(page.slug);
                        const locale = page.locale || page.language || 'en';
                        return (
                          <tr key={page.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-900/40 transition-colors">
                            <td className="py-3.5 px-5">
                              <div className="font-semibold text-slate-900 dark:text-white">{page.title}</div>
                              {(page.seoTitle || page.metaTitle) && (
                                <div className="text-[11px] text-slate-500 truncate max-w-xs">
                                  {page.seoTitle || page.metaTitle}
                                </div>
                              )}
                            </td>
                            <td className="py-3.5 px-4">
                              <div className="flex flex-col gap-0.5">
                                <code className="text-xs font-mono text-indigo-600 dark:text-indigo-400">
                                  /{page.slug}
                                </code>
                                <span className="text-[11px] text-slate-400">Route: {liveHref}</span>
                              </div>
                            </td>
                            <td className="py-3.5 px-4">
                              <span className="inline-flex px-2.5 py-0.5 rounded-full text-xs font-medium bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
                                {locale}
                              </span>
                            </td>
                            <td className="py-3.5 px-4">
                              <span
                                className={`inline-flex px-2.5 py-0.5 rounded-full text-xs font-semibold ${
                                  page.isPublished
                                    ? 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800'
                                    : 'bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-300 border border-amber-200 dark:border-amber-800'
                                }`}
                              >
                                {page.isPublished ? 'Published' : 'Draft'}
                              </span>
                            </td>
                            <td className="py-3.5 px-4 text-xs text-slate-500">
                              {page.updatedAt ? new Date(page.updatedAt).toLocaleDateString() : '—'}
                            </td>
                            <td className="py-3.5 px-5">
                              <div className="flex items-center justify-end gap-2">
                                <a
                                  href={liveHref}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  title="View Live Page"
                                  className="p-2 rounded-lg text-slate-500 hover:text-indigo-600 hover:bg-indigo-50 dark:hover:bg-indigo-950/40 transition-colors"
                                >
                                  <ExternalLink className="w-4 h-4" />
                                </a>
                                <button
                                  type="button"
                                  onClick={() => openEditPage(page, false)}
                                  title="Edit Page"
                                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-indigo-600 hover:text-white text-slate-700 dark:text-slate-200 text-xs font-semibold transition-colors cursor-pointer"
                                >
                                  <Edit2 className="w-3.5 h-3.5" />
                                  Edit
                                </button>
                                {(page.slug === 'about-us' || page.slug === 'contact-us') && locale === 'en' && (
                                  <button
                                    type="button"
                                    onClick={() => openEditPage(page, true)}
                                    title="Edit Raw HTML / SEO Modal"
                                    className="p-2 rounded-lg text-slate-500 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                                  >
                                    <Code2 className="w-4 h-4" />
                                  </button>
                                )}
                                <button
                                  type="button"
                                  onClick={() => handleDeletePage(page)}
                                  title="Delete Page"
                                  className="p-2 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors cursor-pointer"
                                >
                                  <Trash2 className="w-4 h-4" />
                                </button>
                              </div>
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}

        {/* TAB 2: About Us Page Structured Editor */}
        {activeTab === 'about' && (
          <form onSubmit={handleSaveAboutUs} className="space-y-6">
            <div className="bg-white dark:bg-slate-950 p-6 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm space-y-5">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-200 dark:border-slate-800 pb-4">
                <div>
                  <h2 className="text-lg font-bold text-slate-900 dark:text-white">
                    About Us Page Editor (`/about`)
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Update hero copy, company metrics, capability pillars, CTA text, and additional HTML section shown on `/about`.
                  </p>
                </div>
                <div className="flex items-center gap-2.5">
                  <button
                    type="button"
                    onClick={() => setAboutData(DEFAULT_ABOUT_US_DATA)}
                    className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-900 cursor-pointer"
                  >
                    Restore Defaults
                  </button>
                  <a
                    href="/about"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-indigo-200 dark:border-indigo-800 text-xs font-semibold text-indigo-600 dark:text-indigo-400 hover:bg-indigo-50 dark:hover:bg-indigo-950/40"
                  >
                    View Live /about <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className={labelClass}>CMS Title</label>
                  <input
                    type="text"
                    value={aboutTitle}
                    onChange={(e) => setAboutTitle(e.target.value)}
                    className={inputClass}
                  />
                </div>
                <div>
                  <label className={labelClass}>Hero Badge Text</label>
                  <input
                    type="text"
                    value={aboutData.badgeText}
                    onChange={(e) => setAboutData({ ...aboutData, badgeText: e.target.value })}
                    className={inputClass}
                  />
                </div>
                <div className="md:col-span-2">
                  <label className={labelClass}>Hero Main Heading</label>
                  <input
                    type="text"
                    value={aboutData.heroTitle}
                    onChange={(e) => setAboutData({ ...aboutData, heroTitle: e.target.value })}
                    className={inputClass}
                  />
                </div>
                <div className="md:col-span-2">
                  <label className={labelClass}>Hero Subtitle</label>
                  <textarea
                    rows={2}
                    value={aboutData.heroSubtitle}
                    onChange={(e) => setAboutData({ ...aboutData, heroSubtitle: e.target.value })}
                    className={inputClass}
                  />
                </div>
              </div>

              {/* 4 Key Metrics */}
              <div className="pt-2 border-t border-slate-100 dark:border-slate-800">
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-3">
                  Key Metrics Cards
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                  {aboutData.metrics.map((m, idx) => (
                    <div
                      key={idx}
                      className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-2"
                    >
                      <input
                        type="text"
                        placeholder="Value (e.g. 10,000+)"
                        value={m.value}
                        onChange={(e) => {
                          const next = [...aboutData.metrics];
                          next[idx] = { ...next[idx], value: e.target.value };
                          setAboutData({ ...aboutData, metrics: next });
                        }}
                        className={inputClass}
                      />
                      <input
                        type="text"
                        placeholder="Label"
                        value={m.label}
                        onChange={(e) => {
                          const next = [...aboutData.metrics];
                          next[idx] = { ...next[idx], label: e.target.value };
                          setAboutData({ ...aboutData, metrics: next });
                        }}
                        className={inputClass}
                      />
                    </div>
                  ))}
                </div>
              </div>

              {/* Pillars Section */}
              <div className="pt-2 border-t border-slate-100 dark:border-slate-800 space-y-3">
                <div>
                  <label className={labelClass}>Architecture Section Heading</label>
                  <input
                    type="text"
                    value={aboutData.sectionTitle}
                    onChange={(e) => setAboutData({ ...aboutData, sectionTitle: e.target.value })}
                    className={inputClass}
                  />
                </div>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  {aboutData.pillars.map((pillar, idx) => (
                    <div
                      key={idx}
                      className="p-4 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-2.5"
                    >
                      <div className="text-[11px] font-bold uppercase text-indigo-600 dark:text-indigo-400">
                        Card #{idx + 1}
                      </div>
                      <select
                        value={pillar.icon}
                        onChange={(e) => {
                          const next = [...aboutData.pillars];
                          next[idx] = { ...next[idx], icon: e.target.value };
                          setAboutData({ ...aboutData, pillars: next });
                        }}
                        className={inputClass}
                      >
                        {PILLAR_ICONS.map((ic) => (
                          <option key={ic} value={ic}>
                            Icon: {ic}
                          </option>
                        ))}
                      </select>
                      <input
                        type="text"
                        placeholder="Card Title"
                        value={pillar.title}
                        onChange={(e) => {
                          const next = [...aboutData.pillars];
                          next[idx] = { ...next[idx], title: e.target.value };
                          setAboutData({ ...aboutData, pillars: next });
                        }}
                        className={inputClass}
                      />
                      <textarea
                        rows={3}
                        placeholder="Card Description"
                        value={pillar.description}
                        onChange={(e) => {
                          const next = [...aboutData.pillars];
                          next[idx] = { ...next[idx], description: e.target.value };
                          setAboutData({ ...aboutData, pillars: next });
                        }}
                        className={inputClass}
                      />
                    </div>
                  ))}
                </div>
              </div>

              {/* CTA & Extra HTML Section */}
              <div className="pt-2 border-t border-slate-100 dark:border-slate-800 grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className={labelClass}>Bottom CTA Title</label>
                  <input
                    type="text"
                    value={aboutData.ctaTitle}
                    onChange={(e) => setAboutData({ ...aboutData, ctaTitle: e.target.value })}
                    className={inputClass}
                  />
                </div>
                <div>
                  <label className={labelClass}>Bottom CTA Subtitle</label>
                  <input
                    type="text"
                    value={aboutData.ctaSubtitle}
                    onChange={(e) => setAboutData({ ...aboutData, ctaSubtitle: e.target.value })}
                    className={inputClass}
                  />
                </div>
                <div>
                  <label className={labelClass}>Primary CTA Button Label</label>
                  <input
                    type="text"
                    value={aboutData.ctaPrimaryText}
                    onChange={(e) => setAboutData({ ...aboutData, ctaPrimaryText: e.target.value })}
                    className={inputClass}
                  />
                </div>
                <div>
                  <label className={labelClass}>Secondary CTA Button Label</label>
                  <input
                    type="text"
                    value={aboutData.ctaSecondaryText}
                    onChange={(e) => setAboutData({ ...aboutData, ctaSecondaryText: e.target.value })}
                    className={inputClass}
                  />
                </div>
                <div className="md:col-span-2">
                  <label className={labelClass}>
                    Additional Rich Content HTML (Optional — rendered in clean prose card on /about)
                  </label>
                  <textarea
                    rows={4}
                    value={aboutExtraHtml}
                    onChange={(e) => setAboutExtraHtml(e.target.value)}
                    placeholder="<h2>Our Story</h2><p>Optional additional company story...</p>"
                    className={`${inputClass} font-mono text-xs`}
                  />
                </div>
                <div>
                  <label className={labelClass}>SEO Title</label>
                  <input
                    type="text"
                    value={aboutSeoTitle}
                    onChange={(e) => setAboutSeoTitle(e.target.value)}
                    className={inputClass}
                  />
                </div>
                <div>
                  <label className={labelClass}>SEO Description</label>
                  <input
                    type="text"
                    value={aboutSeoDescription}
                    onChange={(e) => setAboutSeoDescription(e.target.value)}
                    className={inputClass}
                  />
                </div>
              </div>

              <div className="flex items-center justify-between pt-4 border-t border-slate-200 dark:border-slate-800">
                <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-700 dark:text-slate-300 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={aboutIsPublished}
                    onChange={(e) => setAboutIsPublished(e.target.checked)}
                    className="rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
                  />
                  Published on Website
                </label>
                <button
                  type="submit"
                  disabled={saving}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold shadow-sm transition-colors cursor-pointer disabled:opacity-60"
                >
                  {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
                  Save About Us Page
                </button>
              </div>
            </div>
          </form>
        )}

        {/* TAB 3: Contact Us Form Structured Editor */}
        {activeTab === 'contact' && (
          <form onSubmit={handleSaveContactUs} className="space-y-6">
            <div className="bg-white dark:bg-slate-950 p-6 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm space-y-5">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-200 dark:border-slate-800 pb-4">
                <div>
                  <h2 className="text-lg font-bold text-slate-900 dark:text-white">
                    Contact Us Page Data Form (`/contact`)
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Edit support/sales emails, phone number, business hours, office address, SLA text, and form options displayed on `/contact`.
                  </p>
                </div>
                <div className="flex items-center gap-2.5">
                  <button
                    type="button"
                    onClick={() => {
                      setContactData(DEFAULT_CONTACT_US_DATA);
                      setContactSubjectsText(DEFAULT_CONTACT_US_DATA.subjectOptions.join('\n'));
                    }}
                    className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-900 cursor-pointer"
                  >
                    Restore Defaults
                  </button>
                  <a
                    href="/contact"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-indigo-200 dark:border-indigo-800 text-xs font-semibold text-indigo-600 dark:text-indigo-400 hover:bg-indigo-50 dark:hover:bg-indigo-950/40"
                  >
                    View Live /contact <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                </div>
              </div>

              {/* Hero Header Settings */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className={labelClass}>Badge Text</label>
                  <input
                    type="text"
                    value={contactData.badgeText}
                    onChange={(e) => setContactData({ ...contactData, badgeText: e.target.value })}
                    className={inputClass}
                  />
                </div>
                <div>
                  <label className={labelClass}>Hero Heading</label>
                  <input
                    type="text"
                    value={contactData.heroTitle}
                    onChange={(e) => setContactData({ ...contactData, heroTitle: e.target.value })}
                    className={inputClass}
                  />
                </div>
                <div className="md:col-span-2">
                  <label className={labelClass}>Hero Subtitle</label>
                  <textarea
                    rows={2}
                    value={contactData.heroSubtitle}
                    onChange={(e) => setContactData({ ...contactData, heroSubtitle: e.target.value })}
                    className={inputClass}
                  />
                </div>
              </div>

              {/* Contact Sidebar Details */}
              <div className="pt-3 border-t border-slate-100 dark:border-slate-800">
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-3">
                  Contact Information Card
                </h3>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label className={labelClass}>Sidebar Card Title</label>
                    <input
                      type="text"
                      value={contactData.infoTitle}
                      onChange={(e) => setContactData({ ...contactData, infoTitle: e.target.value })}
                      className={inputClass}
                    />
                  </div>
                  <div>
                    <label className={labelClass}>Support Email Label</label>
                    <input
                      type="text"
                      value={contactData.supportEmailLabel}
                      onChange={(e) => setContactData({ ...contactData, supportEmailLabel: e.target.value })}
                      className={inputClass}
                    />
                  </div>
                  <div>
                    <label className={labelClass}>Support Email Address</label>
                    <input
                      type="email"
                      value={contactData.supportEmail}
                      onChange={(e) => setContactData({ ...contactData, supportEmail: e.target.value })}
                      className={inputClass}
                    />
                  </div>
                  <div>
                    <label className={labelClass}>Sales Email Address</label>
                    <input
                      type="email"
                      value={contactData.salesEmail}
                      onChange={(e) => setContactData({ ...contactData, salesEmail: e.target.value })}
                      className={inputClass}
                    />
                  </div>
                  <div>
                    <label className={labelClass}>Phone Section Label</label>
                    <input
                      type="text"
                      value={contactData.phoneLabel}
                      onChange={(e) => setContactData({ ...contactData, phoneLabel: e.target.value })}
                      className={inputClass}
                    />
                  </div>
                  <div>
                    <label className={labelClass}>Phone Number</label>
                    <input
                      type="text"
                      value={contactData.phone}
                      onChange={(e) => setContactData({ ...contactData, phone: e.target.value })}
                      className={inputClass}
                    />
                  </div>
                  <div>
                    <label className={labelClass}>Business Support Hours</label>
                    <input
                      type="text"
                      value={contactData.hours}
                      onChange={(e) => setContactData({ ...contactData, hours: e.target.value })}
                      className={inputClass}
                    />
                  </div>
                  <div>
                    <label className={labelClass}>Headquarters Label</label>
                    <input
                      type="text"
                      value={contactData.addressLabel}
                      onChange={(e) => setContactData({ ...contactData, addressLabel: e.target.value })}
                      className={inputClass}
                    />
                  </div>
                  <div>
                    <label className={labelClass}>Office Address Line 1</label>
                    <input
                      type="text"
                      value={contactData.addressLine1}
                      onChange={(e) => setContactData({ ...contactData, addressLine1: e.target.value })}
                      className={inputClass}
                    />
                  </div>
                  <div>
                    <label className={labelClass}>Office Address Line 2 (City / State / Country)</label>
                    <input
                      type="text"
                      value={contactData.addressLine2}
                      onChange={(e) => setContactData({ ...contactData, addressLine2: e.target.value })}
                      className={inputClass}
                    />
                  </div>
                </div>
              </div>

              {/* SLA & Inquiry Form Settings */}
              <div className="pt-3 border-t border-slate-100 dark:border-slate-800 grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className={labelClass}>SLA Box Title</label>
                  <input
                    type="text"
                    value={contactData.slaTitle}
                    onChange={(e) => setContactData({ ...contactData, slaTitle: e.target.value })}
                    className={inputClass}
                  />
                </div>
                <div>
                  <label className={labelClass}>SLA Box Description</label>
                  <input
                    type="text"
                    value={contactData.slaDescription}
                    onChange={(e) => setContactData({ ...contactData, slaDescription: e.target.value })}
                    className={inputClass}
                  />
                </div>
                <div>
                  <label className={labelClass}>Inquiry Form Heading</label>
                  <input
                    type="text"
                    value={contactData.formTitle}
                    onChange={(e) => setContactData({ ...contactData, formTitle: e.target.value })}
                    className={inputClass}
                  />
                </div>
                <div>
                  <label className={labelClass}>Inquiry Form Subheading</label>
                  <input
                    type="text"
                    value={contactData.formSubtitle}
                    onChange={(e) => setContactData({ ...contactData, formSubtitle: e.target.value })}
                    className={inputClass}
                  />
                </div>
                <div className="md:col-span-2">
                  <label className={labelClass}>Inquiry Subject Dropdown Options (one per line)</label>
                  <textarea
                    rows={4}
                    value={contactSubjectsText}
                    onChange={(e) => setContactSubjectsText(e.target.value)}
                    className={inputClass}
                  />
                </div>
                <div>
                  <label className={labelClass}>SEO Title</label>
                  <input
                    type="text"
                    value={contactSeoTitle}
                    onChange={(e) => setContactSeoTitle(e.target.value)}
                    className={inputClass}
                  />
                </div>
                <div>
                  <label className={labelClass}>SEO Description</label>
                  <input
                    type="text"
                    value={contactSeoDescription}
                    onChange={(e) => setContactSeoDescription(e.target.value)}
                    className={inputClass}
                  />
                </div>
              </div>

              <div className="flex items-center justify-between pt-4 border-t border-slate-200 dark:border-slate-800">
                <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-700 dark:text-slate-300 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={contactIsPublished}
                    onChange={(e) => setContactIsPublished(e.target.checked)}
                    className="rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
                  />
                  Published on Website
                </label>
                <button
                  type="submit"
                  disabled={saving}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold shadow-sm transition-colors cursor-pointer disabled:opacity-60"
                >
                  {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
                  Save Contact Us Page
                </button>
              </div>
            </div>
          </form>
        )}

        {/* Generic Add / Edit CMS Modal */}
        {modalOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-xs p-4">
            <div className="bg-white dark:bg-slate-950 w-full max-w-3xl rounded-2xl border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden max-h-[90vh] flex flex-col">
              <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
                <h3 className="text-base font-bold text-slate-900 dark:text-white">
                  {editingPage.id ? `Edit CMS Page: ${editingPage.title}` : 'Create New CMS Page'}
                </h3>
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-white cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <form onSubmit={handleSaveModalPage} className="p-6 space-y-4 overflow-y-auto flex-1">
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <div className="md:col-span-2">
                    <label className={labelClass}>Page Title</label>
                    <input
                      type="text"
                      required
                      value={editingPage.title}
                      onChange={(e) => {
                        const title = e.target.value;
                        setEditingPage((prev) => ({
                          ...prev,
                          title,
                          slug: prev.id
                            ? prev.slug
                            : title
                                .toLowerCase()
                                .replace(/[^a-z0-9]+/g, '-')
                                .replace(/^-+|-+$/g, ''),
                        }));
                      }}
                      className={inputClass}
                    />
                  </div>
                  <div>
                    <label className={labelClass}>Language / Locale</label>
                    <select
                      value={editingPage.locale}
                      onChange={(e) => setEditingPage({ ...editingPage, locale: e.target.value })}
                      className={inputClass}
                    >
                      {Object.entries(LOCALE_LABELS).map(([code, label]) => (
                        <option key={code} value={code}>
                          {label}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label className={labelClass}>URL Slug</label>
                    <input
                      type="text"
                      required
                      value={editingPage.slug}
                      onChange={(e) => setEditingPage({ ...editingPage, slug: e.target.value })}
                      placeholder="e.g. privacy-policy"
                      className={`${inputClass} font-mono text-xs`}
                    />
                  </div>
                  <div>
                    <label className={labelClass}>SEO Title</label>
                    <input
                      type="text"
                      value={editingPage.seoTitle}
                      onChange={(e) => setEditingPage({ ...editingPage, seoTitle: e.target.value })}
                      className={inputClass}
                    />
                  </div>
                </div>

                <div>
                  <label className={labelClass}>SEO Meta Description</label>
                  <input
                    type="text"
                    value={editingPage.seoDescription}
                    onChange={(e) => setEditingPage({ ...editingPage, seoDescription: e.target.value })}
                    className={inputClass}
                  />
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                      Page Content (HTML)
                    </label>
                    <button
                      type="button"
                      onClick={() => setPreviewHtmlMode((v) => !v)}
                      className="inline-flex items-center gap-1.5 text-xs font-semibold text-indigo-600 dark:text-indigo-400 hover:underline cursor-pointer"
                    >
                      {previewHtmlMode ? (
                        <>
                          <Code2 className="w-3.5 h-3.5" /> Edit HTML
                        </>
                      ) : (
                        <>
                          <Eye className="w-3.5 h-3.5" /> Preview Rendered
                        </>
                      )}
                    </button>
                  </div>
                  {previewHtmlMode ? (
                    <div
                      className="p-4 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 prose prose-sm dark:prose-invert max-w-none min-h-[200px]"
                      dangerouslySetInnerHTML={{ __html: editingPage.contentHtml }}
                    />
                  ) : (
                    <textarea
                      rows={9}
                      value={editingPage.contentHtml}
                      onChange={(e) => setEditingPage({ ...editingPage, contentHtml: e.target.value })}
                      className={`${inputClass} font-mono text-xs`}
                    />
                  )}
                </div>

                <div className="flex items-center justify-between pt-3 border-t border-slate-200 dark:border-slate-800">
                  <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-700 dark:text-slate-300 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={editingPage.isPublished}
                      onChange={(e) => setEditingPage({ ...editingPage, isPublished: e.target.checked })}
                      className="rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
                    />
                    Publish Page Immediately
                  </label>
                  <div className="flex items-center gap-2.5">
                    <button
                      type="button"
                      onClick={() => setModalOpen(false)}
                      className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-300 cursor-pointer"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      disabled={saving}
                      className="inline-flex items-center gap-2 px-5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold shadow-sm cursor-pointer disabled:opacity-60"
                    >
                      {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
                      Save Page
                    </button>
                  </div>
                </div>
              </form>
            </div>
          </div>
        )}
      </div>
    </DashboardLayout>
  );
}
