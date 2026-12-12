'use client';

import React, { useEffect, useState, useRef, Suspense } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { DashboardLayout } from '../../../../components/DashboardLayout';
import { useTheme } from '../../../../context/ThemeContext';
import { ProfileResumeModal } from '../../../../components/ProfileResumeModal';
import { downloadResumeDirect } from '../../../../utils/media';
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
  X,
} from 'lucide-react';

function resolveResumeUrl(rawUrl?: string) {
  if (!rawUrl || rawUrl.includes('example.com')) {
    return null;
  }
  if (rawUrl.startsWith('/uploads')) {
    const base =
      process.env.NEXT_PUBLIC_API_URL?.replace(/\/api\/v1\/?$/, '') ||
      (typeof window !== 'undefined' && window.location.hostname === 'jobs.camzytech.com'
        ? 'https://api.jobs.camzytech.com'
        : 'http://localhost:4000');
    return `${base}${rawUrl}`;
  }
  return rawUrl;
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
                      <img src={candidate.user.avatarUrl} alt={fullName} className="w-full h-full object-cover" />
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
                    title="Downloads attached CV and deducts 1 Resume DB credit"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>Download Resume (-1)</span>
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
            {Array.isArray(candidate.skills) && candidate.skills.length > 0 && (
              <div className="p-6 rounded-2xl border theme-border theme-surface space-y-3">
                <h2 className="text-xs font-black uppercase tracking-wider text-indigo-600 dark:text-indigo-400 flex items-center gap-1.5">
                  <Sparkles className="w-4 h-4" /> Key Technical Skills & Competencies
                </h2>
                <div className="flex flex-wrap gap-2">
                  {candidate.skills.map((skill: string, idx: number) => (
                    <span
                      key={idx}
                      className="px-3 py-1.5 rounded-xl text-xs font-bold bg-indigo-50 dark:bg-indigo-950/40 text-indigo-700 dark:text-indigo-300 border border-indigo-500/20"
                    >
                      {skill}
                    </span>
                  ))}
                </div>
              </div>
            )}

            {/* Work Experience */}
            <div className="p-6 rounded-2xl border theme-border theme-surface space-y-4">
              <h2 className="text-xs font-black uppercase tracking-wider text-indigo-600 dark:text-indigo-400 flex items-center gap-1.5">
                <Briefcase className="w-4 h-4" /> Work Experience ({candidate.experience?.length || 0})
              </h2>
              {Array.isArray(candidate.experience) && candidate.experience.length > 0 ? (
                <div className="space-y-3">
                  {candidate.experience.map((exp: any, idx: number) => (
                    <div key={idx} className="p-4 rounded-xl border theme-border bg-slate-50/40 dark:bg-slate-900/40 space-y-1.5">
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div>
                          <h3 className="text-sm font-extrabold theme-text">{exp.designation || exp.title}</h3>
                          <p className="text-xs font-bold text-indigo-600 dark:text-indigo-400">
                            {exp.companyName || exp.company}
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
                <GraduationCap className="w-4 h-4" /> Education & Qualifications
              </h2>
              {Array.isArray(candidate.education) && candidate.education.length > 0 ? (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {candidate.education.map((edu: any, idx: number) => (
                    <div key={idx} className="p-4 rounded-xl border theme-border bg-slate-50/40 dark:bg-slate-900/40 space-y-1">
                      <h3 className="text-sm font-extrabold theme-text">{edu.degree}</h3>
                      <p className="text-xs font-bold text-indigo-600 dark:text-indigo-400">{edu.institution}</p>
                      <p className="text-[11px] theme-muted">
                        {edu.fieldOfStudy ? `${edu.fieldOfStudy} • ` : ''}
                        Year: {edu.endYear || 'Completed'}
                        {edu.grade ? ` • Grade: ${edu.grade}` : ''}
                      </p>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-xs theme-muted italic">No education records provided.</p>
              )}
            </div>

            {/* Certifications, Projects & Languages */}
            {(candidate.certifications?.length > 0 || candidate.projects?.length > 0 || candidate.languages?.length > 0) && (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {candidate.certifications?.length > 0 && (
                  <div className="p-5 rounded-2xl border theme-border theme-surface space-y-3">
                    <h2 className="text-xs font-black uppercase tracking-wider text-indigo-600 dark:text-indigo-400 flex items-center gap-1.5">
                      <Award className="w-4 h-4" /> Certifications
                    </h2>
                    <div className="space-y-2 text-xs">
                      {candidate.certifications.map((c: any, i: number) => (
                        <div key={i} className="p-3 rounded-xl border theme-border">
                          <div className="font-bold theme-text">{c.name}</div>
                          <div className="theme-muted text-[11px]">{c.issuingOrg} {c.issueDate ? `• ${c.issueDate}` : ''}</div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {candidate.projects?.length > 0 && (
                  <div className="p-5 rounded-2xl border theme-border theme-surface space-y-3">
                    <h2 className="text-xs font-black uppercase tracking-wider text-indigo-600 dark:text-indigo-400 flex items-center gap-1.5">
                      <FolderGit2 className="w-4 h-4" /> Projects
                    </h2>
                    <div className="space-y-2 text-xs">
                      {candidate.projects.map((p: any, i: number) => (
                        <div key={i} className="p-3 rounded-xl border theme-border space-y-1">
                          <div className="font-bold theme-text">{p.title || p.name}</div>
                          {p.description && <p className="theme-muted text-[11px]">{p.description}</p>}
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {candidate.languages?.length > 0 && (
                  <div className="p-5 rounded-2xl border theme-border theme-surface space-y-3 md:col-span-2">
                    <h2 className="text-xs font-black uppercase tracking-wider text-indigo-600 dark:text-indigo-400 flex items-center gap-1.5">
                      <Languages className="w-4 h-4" /> Languages
                    </h2>
                    <div className="flex flex-wrap gap-2 text-xs">
                      {candidate.languages.map((l: any, i: number) => (
                        <span key={i} className="px-3 py-1 rounded-xl border theme-border font-bold theme-text">
                          {l.language || l.name} {l.proficiency ? `(${l.proficiency})` : ''}
                        </span>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}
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
