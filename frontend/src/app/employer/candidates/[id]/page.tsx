'use client';

import React, { useEffect, useState, useRef, useMemo, Suspense } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { DashboardLayout } from '../../../../components/DashboardLayout';
import { useTheme } from '../../../../context/ThemeContext';
import { ProfileResumeModal } from '../../../../components/ProfileResumeModal';
import {
  downloadResumeDirect,
  fetchProtectedResumePreview,
  ProtectedResumePreviewResult,
  resolveMediaUrl,
} from '../../../../utils/media';
import {
  ArrowLeft,
  User,
  Mail,
  Phone,
  MapPin,
  Briefcase,
  GraduationCap,
  Award,
  Download,
  Send,
  Globe,
  MessageSquare,
  FileText,
  Clock,
  CheckCircle2,
  Loader2,
  AlertCircle,
  Lock,
  Sparkles,
  Languages,
  FolderGit2,
  ExternalLink,
  Eye,
  X,
} from 'lucide-react';

function parseArraySafe(raw: any): any[] {
  if (Array.isArray(raw)) return raw;
  if (typeof raw === 'string' && raw.trim()) {
    try {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) return parsed;
    } catch {
      return raw
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);
    }
  }
  return [];
}

function parseSkillsSafe(raw: any): string[] {
  return parseArraySafe(raw)
    .map((s: any) => (typeof s === 'string' ? s.trim() : String(s?.name || s?.label || '').trim()))
    .filter(Boolean);
}

function formatSalaryInr(val?: number | string | null) {
  if (val === undefined || val === null || val === '') return 'Negotiable';
  const num = Number(String(val).replace(/,/g, ''));
  if (!Number.isFinite(num) || num <= 0) return 'Negotiable';
  const lpa = num >= 100000 ? ` (${Number((num / 100000).toFixed(2))} LPA)` : '';
  return `₹${num.toLocaleString('en-IN')}${lpa}`;
}

function EmployerCandidateProfileContent() {
  const params = useParams();
  const candidateId = String(params?.id || '');
  const { user, sdk, isLoadingUser } = useTheme();

  const [candidate, setCandidate] = useState<any | null>(null);
  const [subscription, setSubscription] = useState<any | null>(null);
  const [unlockDaysLeft, setUnlockDaysLeft] = useState<number | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [quotaBlocked, setQuotaBlocked] = useState<{ used: number; limit: number; message: string } | null>(null);
  const [actionToast, setActionToast] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

  const [showResumeModal, setShowResumeModal] = useState(false);

  // Inline bottom Resume Preview state
  const [selectedResumeIdx, setSelectedResumeIdx] = useState(0);
  const [previewMode, setPreviewMode] = useState<'file' | 'formatted'>('file');
  const [previewState, setPreviewState] = useState<{
    loading: boolean;
    error: string | null;
    data: ProtectedResumePreviewResult | null;
  }>({ loading: false, error: null, data: null });

  // Quick Invite modal
  const [isInviteOpen, setIsInviteOpen] = useState(false);
  const [employerJobs, setEmployerJobs] = useState<any[]>([]);
  const [selectedJobId, setSelectedJobId] = useState('');
  const [inviteSubject, setInviteSubject] = useState('');
  const [inviteMessage, setInviteMessage] = useState('');
  const [sendingInvite, setSendingInvite] = useState(false);
  const [inviteResult, setInviteResult] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

  const trackedCandidateRef = useRef<string | null>(null);

  const refreshSubscription = async () => {
    try {
      const sub = await sdk.getCurrentSubscription(user?.tenantId);
      setSubscription(sub);
      return sub;
    } catch {
      return null;
    }
  };

  useEffect(() => {
    if (!candidateId || isLoadingUser) return;
    let isMounted = true;

    async function loadProfile() {
      setLoading(true);
      setError(null);
      try {
        if (trackedCandidateRef.current !== candidateId) {
          trackedCandidateRef.current = candidateId;
          const quotaRes = await sdk.trackResumeDownload(candidateId, user?.tenantId, 'view_profile', user?.id);
          if (quotaRes?.quotaExceeded || quotaRes?.success === false) {
            if (isMounted) {
              setQuotaBlocked({
                used: quotaRes.used ?? 0,
                limit: quotaRes.limit ?? 0,
                message:
                  quotaRes.message ||
                  'Your Resume DB download quota is exhausted. Upgrade your plan or purchase a top-up pack to view candidate profiles.',
              });
              await refreshSubscription();
              setLoading(false);
            }
            return;
          }
          if (isMounted && quotaRes?.daysRemaining) {
            setUnlockDaysLeft(quotaRes.daysRemaining);
          }
        }

        const [prof, sub] = await Promise.all([
          sdk.request<any>(`/candidates/${candidateId}`),
          sdk.getCurrentSubscription(user?.tenantId).catch(() => null),
        ]);

        if (isMounted) {
          setCandidate(prof);
          if (sub) setSubscription(sub);
        }
      } catch (err: any) {
        if (isMounted) {
          setError(err?.message || 'Unable to load candidate profile.');
        }
      } finally {
        if (isMounted) setLoading(false);
      }
    }

    loadProfile();
    return () => {
      isMounted = false;
    };
  }, [candidateId, isLoadingUser, sdk, user?.tenantId, user?.id]);

  const handleDownloadResume = async () => {
    if (!candidate) return;
    setActionToast(null);
    try {
      const quotaRes = await sdk.trackResumeDownload(
        candidate.id || candidateId,
        user?.tenantId,
        'download_resume',
        user?.id,
      );
      await refreshSubscription();
      if (quotaRes?.quotaExceeded || quotaRes?.success === false) {
        setActionToast({
          type: 'error',
          message: quotaRes?.message || 'Resume DB download quota reached. Upgrade your plan in Billing.',
        });
        return;
      }

      if (quotaRes?.daysRemaining) {
        setUnlockDaysLeft(quotaRes.daysRemaining);
      }

      if (candidate.resumeUrl && !candidate.resumeUrl.includes('example.com')) {
        const candidateName = `${candidate.user?.firstName || ''} ${candidate.user?.lastName || ''}`.trim();
        await downloadResumeDirect(candidate.resumeUrl, `${candidateName || 'Candidate'}_Resume`);
      } else {
        setShowResumeModal(true);
      }

      setActionToast({
        type: 'success',
        message: quotaRes?.alreadyUnlocked || quotaRes?.deducted === false
          ? `Resume downloaded. No extra credit deducted (profile unlocked for 30 days · ${quotaRes?.daysRemaining ?? unlockDaysLeft ?? 30}d left).`
          : `1 credit deducted from Resume DB quota (${quotaRes?.remaining ?? 'updated'} remaining). Unlocked for 30 days.`,
      });
    } catch (err: any) {
      setActionToast({
        type: 'error',
        message: err?.message || 'Failed to record resume download quota.',
      });
    }
  };

  const handleOpenInvite = async () => {
    if (!candidate) return;
    setInviteResult(null);
    const fullName = candidate.user
      ? `${candidate.user.firstName || ''} ${candidate.user.lastName || ''}`.trim()
      : 'Candidate';
    const compName = user?.tenantName || subscription?.tenantName || 'Our Hiring Team';
    setInviteSubject(`Career Opportunity at ${compName}`);
    setInviteMessage(
      `Dear ${fullName},\n\nWe reviewed your profile on Camzy Jobs and would like to invite you to explore a suitable opportunity with ${compName}.\n\nPlease share your availability so we can connect.\n\nWarm regards,\n${user?.firstName || 'Hiring Team'}`
    );
    setIsInviteOpen(true);

    if (employerJobs.length === 0) {
      try {
        const jobs = await sdk.getJobs({ tenantId: user?.tenantId });
        setEmployerJobs(jobs || []);
        if (jobs && jobs.length > 0) {
          setSelectedJobId(jobs[0].id);
          setInviteSubject(`Invitation to Apply: ${jobs[0].title} at ${compName}`);
        }
      } catch {
        setEmployerJobs([]);
      }
    }
  };

  const handleSendInvite = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!candidate) return;
    setSendingInvite(true);
    setInviteResult(null);
    try {
      const res = await sdk.inviteCandidate({
        tenantId: user?.tenantId,
        candidateId: candidate.id || candidateId,
        candidateEmail: candidate.user?.email,
        jobId: selectedJobId || undefined,
        subject: inviteSubject.trim(),
        message: inviteMessage.trim(),
      });
      await refreshSubscription();
      setInviteResult({
        type: 'success',
        message: res.message || 'Candidate invitation email sent successfully!',
      });
      setTimeout(() => {
        setIsInviteOpen(false);
        setInviteResult(null);
      }, 1800);
    } catch (err: any) {
      await refreshSubscription();
      setInviteResult({
        type: 'error',
        message: err?.message || 'Failed to send invitation email.',
      });
    } finally {
      setSendingInvite(false);
    }
  };

  const resumeRemaining = subscription?.quotas?.resumeDownloads?.remaining;
  const resumeLimit = subscription?.quotas?.resumeDownloads?.limit;
  const inviteRemaining = subscription?.quotas?.candidateInvites?.remaining;
  const inviteLimit = subscription?.quotas?.candidateInvites?.limit;

  const resumesList = useMemo(() => {
    if (!candidate) return [];
    const list = parseArraySafe(candidate.resumes)
      .map((r: any, idx: number) => {
        const url = r?.resumeUrl || r?.url || '';
        return {
          id: r?.id || `res_${idx}`,
          title: r?.title || (url ? url.split('/').pop() : `Resume_${idx + 1}.pdf`),
          resumeUrl: url,
          isDefault: Boolean(r?.isDefault),
        };
      })
      .filter((r: any) => r.resumeUrl && !r.resumeUrl.includes('example.com') && !r.resumeUrl.includes('sample-resume'));

    if (list.length === 0 && candidate.resumeUrl && !candidate.resumeUrl.includes('example.com') && !candidate.resumeUrl.includes('sample-resume')) {
      list.push({
        id: 'res_primary',
        title: candidate.resumeUrl.split('/').pop() || 'Primary Resume',
        resumeUrl: candidate.resumeUrl,
        isDefault: true,
      });
    }
    return list;
  }, [candidate]);

  const activePreviewResume = resumesList[selectedResumeIdx] || resumesList[0] || null;
  const activePreviewUrl = activePreviewResume?.resumeUrl || null;

  useEffect(() => {
    if (!resumesList.length) return;
    const defIdx = resumesList.findIndex((r: any) => r.isDefault);
    setSelectedResumeIdx(defIdx >= 0 ? defIdx : 0);
  }, [resumesList]);

  useEffect(() => {
    let active = true;
    let createdBlobUrl: string | null = null;

    if (!activePreviewUrl) {
      setPreviewState({ loading: false, error: null, data: null });
      return;
    }

    setPreviewState({ loading: true, error: null, data: null });
    fetchProtectedResumePreview(activePreviewUrl)
      .then((res) => {
        if (!active) {
          URL.revokeObjectURL(res.blobUrl);
          return;
        }
        createdBlobUrl = res.blobUrl;
        setPreviewState({ loading: false, error: null, data: res });
      })
      .catch((err: any) => {
        if (!active) return;
        setPreviewState({
          loading: false,
          error: err?.message || 'Unable to load uploaded file preview.',
          data: null,
        });
      });

    return () => {
      active = false;
      if (createdBlobUrl) {
        URL.revokeObjectURL(createdBlobUrl);
      }
    };
  }, [activePreviewUrl]);

  const skillsList = useMemo(() => parseSkillsSafe(candidate?.skills), [candidate]);
  const experienceList = useMemo(() => parseArraySafe(candidate?.experience), [candidate]);
  const educationList = useMemo(() => parseArraySafe(candidate?.education), [candidate]);
  const certificationsList = useMemo(() => parseArraySafe(candidate?.certifications), [candidate]);
  const projectsList = useMemo(() => parseArraySafe(candidate?.projects), [candidate]);
  const languagesList = useMemo(() => parseArraySafe(candidate?.languages), [candidate]);

  const fullName = candidate?.user
    ? `${candidate.user.firstName || ''} ${candidate.user.lastName || ''}`.trim()
    : 'Candidate Profile';

  return (
    <DashboardLayout role="EMPLOYER">
      <div className="max-w-5xl mx-auto space-y-6 pb-16">
        {/* Top Action & Quota Header */}
        <div className="flex flex-wrap items-center justify-between gap-3 p-4 rounded-2xl border theme-border theme-surface shadow-sm">
          <div className="flex items-center gap-3">
            <Link
              href="/employer/candidates/search"
              className="px-3 py-1.5 rounded-xl border theme-border theme-text hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-bold flex items-center gap-1.5 transition-colors"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Candidate Search</span>
            </Link>
            <span className="text-xs font-black uppercase tracking-wider text-indigo-600 dark:text-indigo-400">
              Full Candidate Profile
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2 text-xs">
            {unlockDaysLeft !== null && (
              <span className="px-3 py-1.5 rounded-xl bg-emerald-500/15 border border-emerald-500/30 text-emerald-700 dark:text-emerald-300 font-bold flex items-center gap-1">
                <CheckCircle2 className="w-3.5 h-3.5" />
                Unlocked (30d · {unlockDaysLeft}d left)
              </span>
            )}
            {resumeRemaining !== undefined && (
              <span className="px-3 py-1.5 rounded-xl bg-emerald-500/10 border border-emerald-500/20 text-emerald-700 dark:text-emerald-300 font-bold">
                Resume DB: {resumeLimit === -1 ? 'Unlimited' : `${resumeRemaining} / ${resumeLimit} left`}
              </span>
            )}
            {inviteRemaining !== undefined && (
              <span className="px-3 py-1.5 rounded-xl bg-indigo-500/10 border border-indigo-500/20 text-indigo-700 dark:text-indigo-300 font-bold">
                Invites: {inviteRemaining} / {inviteLimit} left
              </span>
            )}
          </div>
        </div>

        {actionToast && (
          <div
            className={`p-3.5 rounded-xl border text-xs font-bold flex items-center justify-between gap-3 ${
              actionToast.type === 'success'
                ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-700 dark:text-emerald-300'
                : 'bg-rose-500/10 border-rose-500/30 text-rose-700 dark:text-rose-300'
            }`}
          >
            <span className="flex items-center gap-2">
              {actionToast.type === 'success' ? (
                <CheckCircle2 className="w-4 h-4 shrink-0" />
              ) : (
                <AlertCircle className="w-4 h-4 shrink-0" />
              )}
              {actionToast.message}
            </span>
            {actionToast.type === 'error' && (
              <Link href="/employer/billing" className="underline whitespace-nowrap font-black">
                Upgrade Plan →
              </Link>
            )}
          </div>
        )}

        {loading ? (
          <div className="py-24 flex flex-col items-center justify-center theme-surface border theme-border rounded-2xl gap-3">
            <Loader2 className="w-8 h-8 animate-spin text-indigo-500" />
            <p className="text-xs theme-muted font-bold">Loading verified candidate profile...</p>
          </div>
        ) : quotaBlocked ? (
          <div className="p-8 rounded-2xl border border-amber-500/30 bg-amber-500/5 text-center space-y-4">
            <div className="w-12 h-12 rounded-2xl bg-amber-500/15 text-amber-600 mx-auto flex items-center justify-center">
              <Lock className="w-6 h-6" />
            </div>
            <h2 className="text-lg font-black theme-text">Resume DB Download Quota Exhausted</h2>
            <p className="text-xs theme-muted max-w-md mx-auto leading-relaxed">
              {quotaBlocked.message}
            </p>
            <div className="text-xs font-bold text-amber-700 dark:text-amber-300">
              Used {quotaBlocked.used} / {quotaBlocked.limit} Resume DB Credits
            </div>
            <div className="pt-2 flex justify-center gap-3">
              <Link
                href="/employer/billing"
                className="px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs shadow-md flex items-center gap-1.5"
              >
                <Sparkles className="w-4 h-4" /> Upgrade Plan / Buy Add-on
              </Link>
              <Link
                href="/employer/candidates/search"
                className="px-5 py-2.5 rounded-xl border theme-border theme-text font-bold text-xs hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                Back to Search
              </Link>
            </div>
          </div>
        ) : error || !candidate ? (
          <div className="p-8 rounded-2xl border border-rose-500/30 bg-rose-500/5 text-center space-y-3">
            <AlertCircle className="w-8 h-8 text-rose-500 mx-auto" />
            <h2 className="text-base font-black theme-text">Profile Unavailable</h2>
            <p className="text-xs theme-muted">{error || 'Candidate profile not found.'}</p>
          </div>
        ) : (
          <div className="space-y-6">
            {/* Hero Candidate Card */}
            <div className="p-6 rounded-2xl border theme-border theme-surface shadow-sm space-y-5 bg-gradient-to-br from-indigo-50/40 via-transparent to-purple-50/20 dark:from-indigo-950/20">
              <div className="flex flex-col md:flex-row md:items-start justify-between gap-4">
                <div className="flex items-start gap-4">
                  <div className="w-20 h-20 rounded-2xl bg-indigo-600 text-white font-black text-2xl flex items-center justify-center shadow-lg border-2 border-indigo-400 overflow-hidden shrink-0">
                    {candidate.user?.avatarUrl ? (
                      <img src={resolveMediaUrl(candidate.user.avatarUrl)} alt={fullName} className="w-full h-full object-cover" />
                    ) : (
                      <User className="w-9 h-9 text-white" />
                    )}
                  </div>
                  <div className="space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <h1 className="text-2xl font-black theme-text">{fullName}</h1>
                      <span className="px-2.5 py-0.5 rounded-full text-[10px] font-extrabold bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20 flex items-center gap-1">
                        <CheckCircle2 className="w-3 h-3" /> Verified Profile
                      </span>
                    </div>
                    <p className="text-sm font-bold text-indigo-600 dark:text-indigo-400">
                      {candidate.headline || candidate.currentTitle || 'Experienced Professional'}
                    </p>
                    <div className="flex flex-wrap items-center gap-4 text-xs theme-text pt-1">
                      <span className="flex items-center gap-1.5 font-semibold">
                        <Mail className="w-3.5 h-3.5 text-indigo-500" />
                        {candidate.user?.email || 'Not provided'}
                      </span>
                      <span className="flex items-center gap-1.5 font-semibold">
                        <Phone className="w-3.5 h-3.5 text-emerald-500" />
                        {candidate.user?.phoneNumber || 'Not provided'}
                      </span>
                      {Array.isArray(candidate.preferredLocations) && candidate.preferredLocations.length > 0 && (
                        <span className="flex items-center gap-1.5 theme-muted">
                          <MapPin className="w-3.5 h-3.5 text-amber-500" />
                          {candidate.preferredLocations.join(', ')}
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                {/* Action Buttons */}
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={handleOpenInvite}
                    className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs shadow-md flex items-center gap-1.5 cursor-pointer"
                  >
                    <Send className="w-3.5 h-3.5" />
                    <span>Invite Candidate</span>
                  </button>

                  <button
                    type="button"
                    onClick={handleDownloadResume}
                    className="px-4 py-2 rounded-xl border border-indigo-500/40 text-indigo-600 dark:text-indigo-400 hover:bg-indigo-50 dark:hover:bg-indigo-950/30 font-bold text-xs flex items-center gap-1.5 cursor-pointer"
                    title={
                      unlockDaysLeft !== null
                        ? `Already unlocked (${unlockDaysLeft}d left) — downloads attached CV without extra credit`
                        : 'Downloads attached CV and deducts 1 Resume DB credit (valid 30 days)'
                    }
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>{unlockDaysLeft !== null ? 'Download Resume' : 'Download Resume (-1)'}</span>
                  </button>
                </div>
              </div>

              {/* Social Links */}
              {(candidate.socialLinks?.linkedin || candidate.socialLinks?.github || candidate.socialLinks?.website || candidate.user?.phoneNumber) && (
                <div className="flex flex-wrap items-center gap-2 pt-2">
                  {candidate.socialLinks?.linkedin && (
                    <a
                      href={candidate.socialLinks.linkedin.startsWith('http') ? candidate.socialLinks.linkedin : `https://${candidate.socialLinks.linkedin}`}
                      target="_blank"
                      rel="noreferrer"
                      className="px-3 py-1.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold"
                    >
                      LinkedIn
                    </a>
                  )}
                  {candidate.socialLinks?.github && (
                    <a
                      href={candidate.socialLinks.github.startsWith('http') ? candidate.socialLinks.github : `https://${candidate.socialLinks.github}`}
                      target="_blank"
                      rel="noreferrer"
                      className="px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-900 text-white text-xs font-bold"
                    >
                      GitHub
                    </a>
                  )}
                  {candidate.socialLinks?.website && (
                    <a
                      href={candidate.socialLinks.website.startsWith('http') ? candidate.socialLinks.website : `https://${candidate.socialLinks.website}`}
                      target="_blank"
                      rel="noreferrer"
                      className="px-3 py-1.5 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-xs font-bold flex items-center gap-1"
                    >
                      <Globe className="w-3.5 h-3.5" /> Portfolio
                    </a>
                  )}
                  {candidate.user?.phoneNumber && (
                    <a
                      href={`https://wa.me/${candidate.user.phoneNumber.replace(/[^0-9]/g, '')}?text=Hello%20${encodeURIComponent(candidate.user.firstName || 'Candidate')}`}
                      target="_blank"
                      rel="noreferrer"
                      className="px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold flex items-center gap-1"
                    >
                      <MessageSquare className="w-3.5 h-3.5" /> WhatsApp
                    </a>
                  )}
                </div>
              )}

              {/* Key Metrics Row */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-4 border-t theme-border text-xs">
                <div className="p-3 rounded-xl bg-slate-50/70 dark:bg-slate-900/50 border theme-border">
                  <span className="theme-muted text-[10px] font-bold uppercase block">Total Experience</span>
                  <span className="font-black text-sm theme-text mt-0.5 block">{candidate.experienceYears || 0} Years</span>
                </div>
                <div className="p-3 rounded-xl bg-slate-50/70 dark:bg-slate-900/50 border theme-border">
                  <span className="theme-muted text-[10px] font-bold uppercase block">Notice Period</span>
                  <span className="font-black text-sm text-amber-600 dark:text-amber-400 mt-0.5 block">
                    {candidate.noticePeriod || 'Immediate'}
                  </span>
                </div>
                <div className="p-3 rounded-xl bg-slate-50/70 dark:bg-slate-900/50 border theme-border">
                  <span className="theme-muted text-[10px] font-bold uppercase block">Current CTC</span>
                  <span className="font-black text-sm theme-text mt-0.5 block">
                    {formatSalaryInr(candidate.currentSalary)}
                  </span>
                </div>
                <div className="p-3 rounded-xl bg-slate-50/70 dark:bg-slate-900/50 border theme-border">
                  <span className="theme-muted text-[10px] font-bold uppercase block">Expected CTC</span>
                  <span className="font-black text-sm text-emerald-600 dark:text-emerald-400 mt-0.5 block">
                    {formatSalaryInr(candidate.expectedSalary)}
                  </span>
                </div>
              </div>
            </div>

            {/* Executive Summary */}
            <div className="p-6 rounded-2xl border theme-border theme-surface space-y-2">
              <h2 className="text-xs font-black uppercase tracking-wider text-indigo-600 dark:text-indigo-400 flex items-center gap-1.5">
                <FileText className="w-4 h-4" /> Executive Career Summary
              </h2>
              <p className="text-xs sm:text-sm theme-text leading-relaxed whitespace-pre-line">
                {candidate.summary || 'No executive summary added by candidate.'}
              </p>
            </div>

            {/* Technical Skills */}
            <div className="p-6 rounded-2xl border theme-border theme-surface space-y-3">
              <h2 className="text-xs font-black uppercase tracking-wider text-indigo-600 dark:text-indigo-400 flex items-center gap-1.5">
                <Sparkles className="w-4 h-4" /> Key Technical Skills & Competencies ({skillsList.length})
              </h2>
              {skillsList.length > 0 ? (
                <div className="flex flex-wrap gap-2">
                  {skillsList.map((skill: string, idx: number) => (
                    <span
                      key={idx}
                      className="px-3 py-1.5 rounded-xl text-xs font-bold bg-indigo-50 dark:bg-indigo-950/40 text-indigo-700 dark:text-indigo-300 border border-indigo-500/20"
                    >
                      {skill}
                    </span>
                  ))}
                </div>
              ) : (
                <p className="text-xs theme-muted italic">No skills added by candidate.</p>
              )}
            </div>

            {/* Work Experience */}
            <div className="p-6 rounded-2xl border theme-border theme-surface space-y-4">
              <h2 className="text-xs font-black uppercase tracking-wider text-indigo-600 dark:text-indigo-400 flex items-center gap-1.5">
                <Briefcase className="w-4 h-4" /> Work Experience ({experienceList.length})
              </h2>
              {experienceList.length > 0 ? (
                <div className="space-y-3">
                  {experienceList.map((exp: any, idx: number) => (
                    <div key={exp.id || idx} className="p-4 rounded-xl border theme-border bg-slate-50/40 dark:bg-slate-900/40 space-y-1.5">
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div>
                          <h3 className="text-sm font-extrabold theme-text">{exp.designation || exp.title || 'Role'}</h3>
                          <p className="text-xs font-bold text-indigo-600 dark:text-indigo-400">
                            {exp.companyName || exp.company || 'Company'}
                            {exp.location ? ` • ${exp.location}` : ''}
                          </p>
                        </div>
                        <span className="text-[11px] px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 theme-muted font-bold flex items-center gap-1">
                          <Clock className="w-3 h-3" />
                          {exp.startDate || 'Start'} &ndash; {exp.isCurrentJob || exp.isCurrent ? 'Present' : exp.endDate || 'End'}
                        </span>
                      </div>
                      {(exp.rolesAndResponsibilities || exp.jobSummary || exp.description) && (
                        <p className="text-xs theme-muted leading-relaxed whitespace-pre-line pt-1">
                          {exp.rolesAndResponsibilities || exp.jobSummary || exp.description}
                        </p>
                      )}
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-xs theme-muted italic">No work experience recorded.</p>
              )}
            </div>

            {/* Education */}
            <div className="p-6 rounded-2xl border theme-border theme-surface space-y-4">
              <h2 className="text-xs font-black uppercase tracking-wider text-indigo-600 dark:text-indigo-400 flex items-center gap-1.5">
                <GraduationCap className="w-4 h-4" /> Education & Qualifications ({educationList.length})
              </h2>
              {educationList.length > 0 ? (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {educationList.map((edu: any, idx: number) => {
                    const deg = edu.degree || edu.degree_title || 'Degree';
                    const yr = edu.endYear || edu.year || '';
                    const grade = edu.grade || edu.result || '';
                    return (
                      <div key={edu.id || idx} className="p-4 rounded-xl border theme-border bg-slate-50/40 dark:bg-slate-900/40 space-y-1">
                        <h3 className="text-sm font-extrabold theme-text">{deg}</h3>
                        {edu.institution && (
                          <p className="text-xs font-bold text-indigo-600 dark:text-indigo-400">{edu.institution}</p>
                        )}
                        <p className="text-[11px] theme-muted">
                          {edu.fieldOfStudy ? `${edu.fieldOfStudy} • ` : ''}
                          {edu.startYear ? `${edu.startYear} – ` : ''}
                          {yr || 'Completed'}
                          {grade ? ` • Grade: ${grade}` : ''}
                        </p>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <p className="text-xs theme-muted italic">No education records provided.</p>
              )}
            </div>

            {/* Projects */}
            <div className="p-6 rounded-2xl border theme-border theme-surface space-y-4">
              <h2 className="text-xs font-black uppercase tracking-wider text-indigo-600 dark:text-indigo-400 flex items-center gap-1.5">
                <FolderGit2 className="w-4 h-4" /> Projects ({projectsList.length})
              </h2>
              {projectsList.length > 0 ? (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {projectsList.map((p: any, i: number) => {
                    const pTitle = p.projectTitle || p.title || p.name || `Project ${i + 1}`;
                    const pDesc = p.projectDescription || p.description || '';
                    const pTechs = parseSkillsSafe(p.technologies);
                    const pUrl = p.projectUrl || p.url || '';
                    return (
                      <div key={p.id || i} className="p-4 rounded-xl border theme-border bg-slate-50/40 dark:bg-slate-900/40 space-y-2">
                        <div>
                          <div className="font-extrabold text-sm theme-text">{pTitle}</div>
                          {(p.role || p.client) && (
                            <div className="text-[11px] font-bold text-indigo-600 dark:text-indigo-400">
                              {[p.role, p.client].filter(Boolean).join(' • ')}
                            </div>
                          )}
                        </div>
                        {pDesc && <p className="theme-muted text-xs leading-relaxed whitespace-pre-line">{pDesc}</p>}
                        {pTechs.length > 0 && (
                          <div className="flex flex-wrap gap-1.5">
                            {pTechs.map((t: string, tIdx: number) => (
                              <span
                                key={tIdx}
                                className="px-2 py-0.5 rounded-md bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 border border-indigo-500/20 text-[10px] font-bold"
                              >
                                {t}
                              </span>
                            ))}
                          </div>
                        )}
                        {pUrl && (
                          <a
                            href={pUrl.startsWith('http') ? pUrl : `https://${pUrl}`}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1 text-[11px] font-bold text-indigo-600 dark:text-indigo-400 hover:underline"
                          >
                            <ExternalLink className="w-3 h-3" /> View Project
                          </a>
                        )}
                      </div>
                    );
                  })}
                </div>
              ) : (
                <p className="text-xs theme-muted italic">No projects added by candidate yet.</p>
              )}
            </div>

            {/* Certifications & Languages */}
            {(certificationsList.length > 0 || languagesList.length > 0) && (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {certificationsList.length > 0 && (
                  <div className="p-5 rounded-2xl border theme-border theme-surface space-y-3">
                    <h2 className="text-xs font-black uppercase tracking-wider text-indigo-600 dark:text-indigo-400 flex items-center gap-1.5">
                      <Award className="w-4 h-4" /> Certifications ({certificationsList.length})
                    </h2>
                    <div className="space-y-2 text-xs">
                      {certificationsList.map((c: any, i: number) => (
                        <div key={c.id || i} className="p-3 rounded-xl border theme-border bg-slate-50/40 dark:bg-slate-900/40 space-y-1">
                          <div className="font-bold theme-text">{c.title || c.name}</div>
                          <div className="theme-muted text-[11px]">
                            {c.issuingOrganization || c.issuingOrg}
                            {c.issueDate ? ` • Issued ${c.issueDate}` : ''}
                            {c.expiryDate ? ` – ${c.expiryDate}` : ''}
                          </div>
                          {c.credentialUrl && (
                            <a
                              href={c.credentialUrl.startsWith('http') ? c.credentialUrl : `https://${c.credentialUrl}`}
                              target="_blank"
                              rel="noreferrer"
                              className="inline-flex items-center gap-1 text-[11px] font-bold text-indigo-600 dark:text-indigo-400 hover:underline"
                            >
                              <ExternalLink className="w-3 h-3" /> Verify Credential
                            </a>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {languagesList.length > 0 && (
                  <div
                    className={`p-5 rounded-2xl border theme-border theme-surface space-y-3 ${
                      certificationsList.length === 0 ? 'md:col-span-2' : ''
                    }`}
                  >
                    <h2 className="text-xs font-black uppercase tracking-wider text-indigo-600 dark:text-indigo-400 flex items-center gap-1.5">
                      <Languages className="w-4 h-4" /> Languages ({languagesList.length})
                    </h2>
                    <div className="flex flex-wrap gap-2 text-xs">
                      {languagesList.map((l: any, i: number) => (
                        <span key={i} className="px-3 py-1.5 rounded-xl border theme-border bg-slate-50/40 dark:bg-slate-900/40 font-bold theme-text">
                          {typeof l === 'string'
                            ? l
                            : `${l.language || l.name}${l.proficiency ? ` (${l.proficiency})` : ''}`}
                        </span>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* LAST SECTION: INLINE RESUME PREVIEW */}
            <div className="p-6 rounded-2xl border theme-border theme-surface space-y-4 shadow-sm">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b theme-border pb-3">
                <div>
                  <h2 className="text-xs font-black uppercase tracking-wider text-indigo-600 dark:text-indigo-400 flex items-center gap-1.5">
                    <Eye className="w-4 h-4" /> Resume Preview
                  </h2>
                  <p className="text-[11px] theme-muted mt-0.5">
                    {activePreviewResume
                      ? `Previewing attached CV: ${activePreviewResume.title}`
                      : 'Formatted executive resume generated from candidate profile'}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {activePreviewResume && (
                    <div className="inline-flex rounded-xl border theme-border p-0.5 bg-slate-100 dark:bg-slate-900 text-[11px] font-bold">
                      <button
                        type="button"
                        onClick={() => setPreviewMode('file')}
                        className={`px-3 py-1 rounded-lg transition-colors cursor-pointer ${
                          previewMode === 'file'
                            ? 'bg-indigo-600 text-white shadow-xs'
                            : 'theme-muted hover:theme-text'
                        }`}
                      >
                        Uploaded File
                      </button>
                      <button
                        type="button"
                        onClick={() => setPreviewMode('formatted')}
                        className={`px-3 py-1 rounded-lg transition-colors cursor-pointer ${
                          previewMode === 'formatted'
                            ? 'bg-indigo-600 text-white shadow-xs'
                            : 'theme-muted hover:theme-text'
                        }`}
                      >
                        Formatted Profile
                      </button>
                    </div>
                  )}

                  <button
                    type="button"
                    onClick={handleDownloadResume}
                    className="px-3.5 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs flex items-center gap-1.5 cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>Download Resume</span>
                  </button>
                </div>
              </div>

              {resumesList.length > 1 && previewMode === 'file' && (
                <div className="flex flex-wrap items-center gap-2">
                  {resumesList.map((r: any, idx: number) => (
                    <button
                      key={r.id || idx}
                      type="button"
                      onClick={() => setSelectedResumeIdx(idx)}
                      className={`px-3 py-1.5 rounded-xl border text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer ${
                        selectedResumeIdx === idx
                          ? 'bg-indigo-50 dark:bg-indigo-950/50 border-indigo-500 text-indigo-700 dark:text-indigo-300'
                          : 'theme-border theme-text hover:bg-slate-50 dark:hover:bg-slate-800'
                      }`}
                    >
                      <FileText className="w-3.5 h-3.5" />
                      <span>{r.title}</span>
                      {r.isDefault && (
                        <span className="text-[10px] px-1.5 py-0.5 rounded bg-emerald-500/15 text-emerald-600 dark:text-emerald-400">
                          Default
                        </span>
                      )}
                    </button>
                  ))}
                </div>
              )}

              {activePreviewResume && previewMode === 'file' ? (
                previewState.loading ? (
                  <div className="py-16 flex flex-col items-center justify-center rounded-xl border border-dashed theme-border gap-2">
                    <Loader2 className="w-6 h-6 animate-spin text-indigo-500" />
                    <p className="text-xs theme-muted font-semibold">Loading secure resume document...</p>
                  </div>
                ) : previewState.data?.isPdf ? (
                  <iframe
                    src={previewState.data.blobUrl}
                    title={`${fullName} Resume Preview`}
                    className="w-full h-[840px] rounded-xl border theme-border bg-white"
                  />
                ) : previewState.data?.isImage ? (
                  <div className="p-4 rounded-xl border theme-border bg-slate-50 dark:bg-slate-950 flex justify-center overflow-auto max-h-[840px]">
                    <img
                      src={previewState.data.blobUrl}
                      alt={`${fullName} Resume`}
                      className="max-w-full h-auto rounded-lg shadow-md"
                    />
                  </div>
                ) : (
                  <div className="p-5 rounded-xl border border-dashed theme-border bg-slate-50/50 dark:bg-slate-900/40 space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div>
                        <p className="text-xs font-bold theme-text">
                          {previewState.error
                            ? `File preview unavailable (${previewState.error}). Showing profile summary below.`
                            : `Document format (${previewState.data?.filename || activePreviewResume.title}) cannot be embedded directly in browser — click Download Resume above, or review the formatted resume below.`}
                        </p>
                      </div>
                    </div>
                    <div className="p-6 rounded-xl bg-white dark:bg-slate-950 border theme-border space-y-4 text-xs">
                      <div className="border-b theme-border pb-3">
                        <h3 className="text-lg font-black theme-text">{fullName}</h3>
                        <p className="text-indigo-600 dark:text-indigo-400 font-bold">
                          {candidate.headline || candidate.currentTitle || 'Professional'}
                        </p>
                        <p className="theme-muted mt-1">
                          {candidate.user?.email || 'No email'} &bull; {candidate.user?.phoneNumber || 'No phone'}
                        </p>
                      </div>
                      {candidate.summary && <p className="theme-text leading-relaxed whitespace-pre-line">{candidate.summary}</p>}
                      {skillsList.length > 0 && (
                        <div>
                          <span className="font-black uppercase text-[10px] tracking-wider text-indigo-600 dark:text-indigo-400 block mb-1">
                            Skills
                          </span>
                          <p className="theme-text">{skillsList.join(' • ')}</p>
                        </div>
                      )}
                    </div>
                  </div>
                )
              ) : (
                <div className="p-6 sm:p-8 rounded-xl bg-white dark:bg-slate-950 border theme-border space-y-5 text-xs">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b theme-border pb-4">
                    <div>
                      <h3 className="text-xl font-black theme-text">{fullName}</h3>
                      <p className="text-sm font-bold text-indigo-600 dark:text-indigo-400">
                        {candidate.headline || candidate.currentTitle || 'Experienced Professional'}
                      </p>
                    </div>
                    <div className="theme-muted space-y-0.5 sm:text-right">
                      <div>{candidate.user?.email || 'Email not provided'}</div>
                      <div>{candidate.user?.phoneNumber || 'Phone not provided'}</div>
                      {Array.isArray(candidate.preferredLocations) && candidate.preferredLocations.length > 0 && (
                        <div>{candidate.preferredLocations.join(', ')}</div>
                      )}
                    </div>
                  </div>

                  {candidate.summary && (
                    <div>
                      <h4 className="font-black uppercase text-[10px] tracking-wider text-indigo-600 dark:text-indigo-400 mb-1">
                        Profile Summary
                      </h4>
                      <p className="theme-text leading-relaxed whitespace-pre-line">{candidate.summary}</p>
                    </div>
                  )}

                  {skillsList.length > 0 && (
                    <div>
                      <h4 className="font-black uppercase text-[10px] tracking-wider text-indigo-600 dark:text-indigo-400 mb-1.5">
                        Technical Skills
                      </h4>
                      <div className="flex flex-wrap gap-1.5">
                        {skillsList.map((s: string, i: number) => (
                          <span key={i} className="px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 theme-text font-semibold">
                            {s}
                          </span>
                        ))}
                      </div>
                    </div>
                  )}

                  {experienceList.length > 0 && (
                    <div className="space-y-2">
                      <h4 className="font-black uppercase text-[10px] tracking-wider text-indigo-600 dark:text-indigo-400">
                        Experience
                      </h4>
                      {experienceList.map((e: any, i: number) => (
                        <div key={i} className="border-l-2 border-indigo-500/40 pl-3 space-y-0.5">
                          <div className="font-bold theme-text">
                            {e.designation || e.title} — {e.companyName || e.company}
                          </div>
                          <div className="theme-muted text-[11px]">
                            {e.startDate || 'Start'} – {e.isCurrentJob || e.isCurrent ? 'Present' : e.endDate || 'End'}
                          </div>
                          {(e.rolesAndResponsibilities || e.jobSummary || e.description) && (
                            <p className="theme-muted whitespace-pre-line">{e.rolesAndResponsibilities || e.jobSummary || e.description}</p>
                          )}
                        </div>
                      ))}
                    </div>
                  )}

                  {educationList.length > 0 && (
                    <div className="space-y-1.5">
                      <h4 className="font-black uppercase text-[10px] tracking-wider text-indigo-600 dark:text-indigo-400">
                        Education
                      </h4>
                      {educationList.map((ed: any, i: number) => (
                        <div key={i} className="theme-text">
                          <strong>{ed.degree || ed.degree_title}</strong>
                          {ed.institution ? ` — ${ed.institution}` : ''}
                          {ed.endYear || ed.year ? ` (${ed.endYear || ed.year})` : ''}
                        </div>
                      ))}
                    </div>
                  )}

                  {projectsList.length > 0 && (
                    <div className="space-y-2">
                      <h4 className="font-black uppercase text-[10px] tracking-wider text-indigo-600 dark:text-indigo-400">
                        Projects
                      </h4>
                      {projectsList.map((p: any, i: number) => (
                        <div key={i} className="border-l-2 border-indigo-500/40 pl-3 space-y-0.5">
                          <div className="font-bold theme-text">{p.projectTitle || p.title || p.name}</div>
                          {(p.projectDescription || p.description) && (
                            <p className="theme-muted whitespace-pre-line">{p.projectDescription || p.description}</p>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        )}

        {/* Print / Formatted Resume Modal */}
        {candidate && (
          <ProfileResumeModal
            isOpen={showResumeModal}
            onClose={() => setShowResumeModal(false)}
            candidate={candidate}
          />
        )}

        {/* Quick Candidate Invite Modal */}
        {isInviteOpen && candidate && (
          <div className="fixed inset-0 z-50 bg-slate-950/75 backdrop-blur-sm flex items-center justify-center p-4">
            <div className="w-full max-w-lg theme-surface border theme-border rounded-2xl shadow-2xl overflow-hidden">
              <div className="p-4 border-b theme-border flex items-center justify-between">
                <div>
                  <h3 className="text-sm font-black theme-text flex items-center gap-2">
                    <Send className="w-4 h-4 text-indigo-500" /> Invite {fullName}
                  </h3>
                  {inviteRemaining !== undefined && (
                    <p className="text-[11px] theme-muted mt-0.5">
                      Email Invite Quota: <strong>{inviteRemaining}</strong> / {inviteLimit} remaining
                    </p>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => setIsInviteOpen(false)}
                  className="p-1.5 rounded-lg theme-muted hover:theme-text cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <form onSubmit={handleSendInvite} className="p-5 space-y-4 text-xs">
                {inviteResult && (
                  <div
                    className={`p-3 rounded-xl font-bold flex items-center gap-2 ${
                      inviteResult.type === 'success'
                        ? 'bg-emerald-500/10 text-emerald-600 border border-emerald-500/20'
                        : 'bg-rose-500/10 text-rose-600 border border-rose-500/20'
                    }`}
                  >
                    <span>{inviteResult.message}</span>
                  </div>
                )}

                {employerJobs.length > 0 && (
                  <div>
                    <label className="block font-bold theme-text mb-1">Attach Active Job Opening</label>
                    <select
                      value={selectedJobId}
                      onChange={(e) => {
                        setSelectedJobId(e.target.value);
                        const j = employerJobs.find((item) => item.id === e.target.value);
                        if (j) {
                          const compName = user?.tenantName || subscription?.tenantName || 'Our Hiring Team';
                          setInviteSubject(`Invitation to Apply: ${j.title} at ${compName}`);
                        }
                      }}
                      className="w-full px-3 py-2 rounded-xl border theme-border theme-surface theme-text font-semibold"
                    >
                      {employerJobs.map((j) => (
                        <option key={j.id} value={j.id}>
                          {j.title} ({j.locationCity || 'Remote'})
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                <div>
                  <label className="block font-bold theme-text mb-1">Email Subject</label>
                  <input
                    type="text"
                    required
                    value={inviteSubject}
                    onChange={(e) => setInviteSubject(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border theme-border theme-surface theme-text font-semibold"
                  />
                </div>

                <div>
                  <label className="block font-bold theme-text mb-1">Message Body</label>
                  <textarea
                    rows={5}
                    required
                    value={inviteMessage}
                    onChange={(e) => setInviteMessage(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border theme-border theme-surface theme-text leading-relaxed"
                  />
                </div>

                <div className="flex justify-end gap-2 pt-2 border-t theme-border">
                  <button
                    type="button"
                    onClick={() => setIsInviteOpen(false)}
                    className="px-4 py-2 rounded-xl border theme-border theme-text font-bold cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={sendingInvite || (inviteRemaining !== undefined && inviteRemaining <= 0)}
                    className="px-5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white font-bold flex items-center gap-1.5 cursor-pointer"
                  >
                    {sendingInvite ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Send className="w-3.5 h-3.5" />}
                    <span>Send Invite (-1 Quota)</span>
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}
      </div>
    </DashboardLayout>
  );
}

export default function EmployerCandidateProfilePage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen flex items-center justify-center">
          <Loader2 className="w-6 h-6 animate-spin text-indigo-600" />
        </div>
      }
    >
      <EmployerCandidateProfileContent />
    </Suspense>
  );
}
