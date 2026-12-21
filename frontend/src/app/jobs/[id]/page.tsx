'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams, useRouter, useSearchParams } from 'next/navigation';
import { useTheme } from '../../../context/ThemeContext';
import { JobListing } from '@job-portal/sdk';
import { resolveMediaUrl } from '../../../utils/media';
import { ShareJobModal } from '../../../components/ShareJobModal';
import { FormattedSalaryInput, formatIndianSalary } from '../../../components/FormattedSalaryInput';
import { 
  Building2, MapPin, IndianRupee, ArrowLeft, CheckCircle2, ShieldCheck, 
  AlertCircle, Loader2, Sparkles, FileText, Send, User, Upload, Clock, X, ChevronRight, AlertTriangle, Briefcase, Check, Share2, Mail, Gift, Bookmark, Search
} from 'lucide-react';

export default function JobDetailPage() {
  const { id } = useParams();
  const router = useRouter();
  const searchParams = useSearchParams();
  const { theme, sdk, user } = useTheme();

  const [job, setJob] = useState<JobListing | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isApplied, setIsApplied] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [applyError, setApplyError] = useState<string | null>(null);

  // Bookmark / Save Job State
  const [isSaved, setIsSaved] = useState(false);
  const [isSavingBookmark, setIsSavingBookmark] = useState(false);

  // CamzyJobs Apply Modal State
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [showSuccessScreen, setShowSuccessScreen] = useState(false);

  // Share Job Modal State
  const [isShareModalOpen, setIsShareModalOpen] = useState(false);

  // Candidate Profile & Resume Completeness State
  const [candidateProfile, setCandidateProfile] = useState<{
    headline?: string;
    skills?: string[];
    resumeUrl?: string;
    experienceYears?: number;
    currentSalary?: number;
    expectedSalary?: number;
    noticePeriod?: string;
    preferredLocations?: string[];
  } | null>(null);
  const [isLoadingProfile, setIsLoadingProfile] = useState(false);

  // Resume File & Inline Profile Edit State
  const [resumeFileName, setResumeFileName] = useState<string>('');
  const [inlineHeadline, setInlineHeadline] = useState<string>('');
  const [inlineSkills, setInlineSkills] = useState<string>('');
  const [isSavingInlineProfile, setIsSavingInlineProfile] = useState(false);

  // Application Questionnaire State
  const [noticePeriod, setNoticePeriod] = useState('Immediate / 15 Days');
  const [currentCtc, setCurrentCtc] = useState('');
  const [expectedCtc, setExpectedCtc] = useState('');
  const [currentLocation, setCurrentLocation] = useState('');
  const [willingToRelocate, setWillingToRelocate] = useState(true);
  const [coverLetter, setCoverLetter] = useState('');
  const [customAnswers, setCustomAnswers] = useState<Record<string, string>>({});

  const formatSalaryHint = (raw: string) => {
    const num = Number(String(raw).replace(/[^0-9.]/g, ''));
    if (!raw || isNaN(num) || num <= 0) return null;
    if (num < 100) return `${num} LPA`;
    const lpa = num / 100000;
    return `₹${num.toLocaleString('en-IN')} (${lpa.toFixed(2).replace(/\.00$/, '')} LPA)`;
  };

  useEffect(() => {
    async function loadJob() {
      setIsLoading(true);
      try {
        const data = await sdk.request<JobListing>(`/jobs/${id}`);
        setJob(data);
      } catch (err) {
        console.error('Error loading job details:', err);
        setJob(null);
      } finally {
        setIsLoading(false);
      }
    }

    if (id) loadJob();
  }, [id, sdk]);

  // Check URL query param ?apply=true
  useEffect(() => {
    if (searchParams.get('apply') === 'true') {
      if (!user) {
        router.push(`/auth/login?redirect=/jobs/${id}?apply=true`);
      } else {
        handleOpenApplyModal();
      }
    }
  }, [searchParams, user, id]);

  // Check if job is saved by current candidate
  useEffect(() => {
    async function checkSavedStatus() {
      if (!user || !id || user.role !== 'CANDIDATE') return;
      try {
        const candidateId = user.candidateId || user.id;
        const [profile, apps] = await Promise.all([
          sdk.getCandidateProfile(candidateId).catch(() => null),
          sdk.request<any[]>(`/applications?candidateId=${candidateId}`).catch(() => []),
        ]);
        if (profile?.savedJobIds?.includes(id as string)) {
          setIsSaved(true);
        }
        if (Array.isArray(apps) && apps.some((a) => a.jobId === id)) {
          setIsApplied(true);
        }
      } catch (err) {
        console.warn('Could not check saved job status:', err);
      }
    }
    checkSavedStatus();
  }, [user, id, sdk]);

  const handleToggleSaveJob = async () => {
    if (!user) {
      router.push(`/auth/login?redirect=/jobs/${id}`);
      return;
    }
    setIsSavingBookmark(true);
    const prev = isSaved;
    setIsSaved(!prev);
    try {
      const candidateId = user.candidateId || user.id;
      const res = await sdk.toggleSaveJob(candidateId, id as string);
      if (res && typeof res.saved === 'boolean') {
        setIsSaved(res.saved);
      }
    } catch (err) {
      console.error('Failed to toggle save job:', err);
      setIsSaved(prev);
    } finally {
      setIsSavingBookmark(false);
    }
  };

  // Load Candidate Profile to check completeness & resume
  useEffect(() => {
    async function loadCandidateProfile() {
      if (!user || user.role !== 'CANDIDATE') return;
      setIsLoadingProfile(true);
      try {
        const profile = await sdk.request<any>(`/candidates/${user.candidateId || user.id}`);
        setCandidateProfile(profile);
        if (profile) {
          if (profile.resumeUrl) {
            const parts = profile.resumeUrl.split('/');
            setResumeFileName(parts[parts.length - 1] || 'resume.pdf');
          } else {
            setResumeFileName('');
          }
          setInlineHeadline(profile.headline || `${user.firstName} ${user.lastName} - Professional Candidate`);
          setInlineSkills(Array.isArray(profile.skills) ? profile.skills.join(', ') : profile.skills || '');

          if (profile.currentSalary != null && Number(profile.currentSalary) > 0) {
            setCurrentCtc(String(profile.currentSalary));
          } else {
            setCurrentCtc('');
          }
          if (profile.expectedSalary != null && Number(profile.expectedSalary) > 0) {
            setExpectedCtc(String(profile.expectedSalary));
          }
          if (profile.noticePeriod) {
            setNoticePeriod(profile.noticePeriod);
          }
          if (Array.isArray(profile.preferredLocations) && profile.preferredLocations.length > 0) {
            setCurrentLocation(profile.preferredLocations[0]);
          }
        }
      } catch (err) {
        console.log('Candidate profile not found or endpoint empty:', err);
      } finally {
        setIsLoadingProfile(false);
      }
    }

    if (user && user.role === 'CANDIDATE' && isModalOpen) {
      loadCandidateProfile();
    }
  }, [user, isModalOpen, sdk]);

  const calculateProfileScore = () => {
    let score = 0;
    if (resumeFileName || candidateProfile?.resumeUrl) score += 40; // Mandatory resume
    if (inlineHeadline || candidateProfile?.headline) score += 25;
    if (inlineSkills || (candidateProfile?.skills && candidateProfile.skills.length > 0)) score += 20;
    if (user?.email && user?.firstName) score += 15;
    return score;
  };

  const profileScore = calculateProfileScore();
  const isResumePresent = Boolean(resumeFileName || candidateProfile?.resumeUrl);
  const isProfileComplete = profileScore >= 60 && isResumePresent;

  const handleOpenApplyModal = async () => {
    setApplyError(null);

    // 0. Expiry check - prevent applying to expired jobs
    const isJobExpired = Boolean(
      job?.isExpired ||
      job?.status === 'EXPIRED' ||
      (job?.expiresAt && new Date(job.expiresAt).getTime() <= Date.now())
    );
    if (isJobExpired) {
      setApplyError('This job posting has expired and is no longer accepting applications.');
      return;
    }

    // External Apply URL Mode: track click (identified or unknown guest) and redirect immediately
    if (job?.applyType === 'EXTERNAL' && job?.applyUrl) {
      sdk.request('/applications/external-click', {
        method: 'POST',
        body: JSON.stringify({ jobId: id, targetUrl: job.applyUrl }),
      }).catch(() => {});
      setIsApplied(true);
      window.open(job.applyUrl, '_blank');
      return;
    }

    // 1. Unauthenticated check - redirect immediately to login page
    if (!user) {
      router.push(`/auth/login?redirect=/jobs/${id}?apply=true`);
      return;
    }

    // 2. Candidate role check
    if (user.role !== 'CANDIDATE') {
      setApplyError('Only Candidate accounts can apply for positions. Please sign in with a candidate account.');
      return;
    }

    // 3. External Apply URL Mode
    if (job?.applyType === 'EXTERNAL' && job?.applyUrl) {
      try {
        const resumeSnapshot = candidateProfile?.resumeUrl 
          ? (candidateProfile.resumeUrl.includes('example.com') ? 'http://localhost:4000/uploads/resumes/sample-resume.pdf' : candidateProfile.resumeUrl)
          : 'http://localhost:4000/uploads/resumes/sample-resume.pdf';

        await sdk.request('/applications', {
          method: 'POST',
          body: JSON.stringify({
            jobId: id,
            candidateId: user.candidateId || user.id,
            candidateName: `${user.firstName} ${user.lastName}`,
            candidateEmail: user.email,
            resumeUrlSnapshot: resumeSnapshot,
            answersJson: { externalRedirect: true, applyUrl: job.applyUrl },
          }),
        });
      } catch (err) {
        console.log('External app log error:', err);
      }
      setIsApplied(true);
      window.open(job.applyUrl, '_blank');
      return;
    }

    // Open CamzyJobs internal apply modal
    setIsModalOpen(true);
  };

  const handleSaveInlineProfile = async () => {
    if (!user) return;
    setIsSavingInlineProfile(true);
    setApplyError(null);

    try {
      const updatedResumeName = resumeFileName || `${user.firstName?.toLowerCase() || 'candidate'}-resume-2026.pdf`;
      const updatedResumeUrl = `https://example.com/resumes/${updatedResumeName}`;
      setResumeFileName(updatedResumeName);

      const updated = await sdk.request<any>(`/candidates/${user.candidateId || user.id}`, {
        method: 'PUT',
        body: JSON.stringify({
          headline: inlineHeadline,
          skills: inlineSkills.split(',').map((s) => s.trim()).filter(Boolean),
          resumeUrl: updatedResumeUrl,
        }),
      });

      setCandidateProfile(updated);
    } catch (err: any) {
      console.error('Failed to update candidate profile:', err);
      setApplyError(err.message || 'Failed to save profile. Please try again.');
    } finally {
      setIsSavingInlineProfile(false);
    }
  };

  const handleFinalSubmitApplication = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!job || !user) return;

    if (!isProfileComplete) {
      setApplyError('Your candidate profile is incomplete! Please upload a resume and fill required details to submit application.');
      return;
    }

    if (!expectedCtc.trim()) {
      setApplyError('Please enter your Expected Annual CTC before submitting.');
      return;
    }

    const recruiterQuestions = Array.isArray(job.screeningQuestions) ? job.screeningQuestions : [];
    for (const q of recruiterQuestions) {
      const val = (customAnswers[q.id] || '').trim();
      if (q.isRequired && !val) {
        setApplyError(`Please answer the required question: "${q.questionText}"`);
        return;
      }
    }

    setIsSubmitting(true);
    setApplyError(null);

    try {
      const readableScreeningAnswers: Record<string, string> = {};
      for (const q of recruiterQuestions) {
        const val = (customAnswers[q.id] || '').trim();
        if (val) {
          readableScreeningAnswers[q.questionText] = val;
        }
      }

      const formattedCurCtc = formatIndianSalary(currentCtc);
      const formattedExpCtc = formatIndianSalary(expectedCtc);

      const answersJson = {
        noticePeriod,
        currentCtc: formattedCurCtc ? `₹${formattedCurCtc}` : 'Not specified',
        expectedCtc: formattedExpCtc ? `₹${formattedExpCtc}` : expectedCtc.trim(),
        currentLocation: currentLocation.trim() || 'Not specified',
        willingToRelocate: willingToRelocate ? 'Yes' : 'No',
        ...readableScreeningAnswers,
      };

      await sdk.request('/applications', {
        method: 'POST',
        body: JSON.stringify({
          jobId: id,
          candidateId: user.candidateId || user.id,
          candidateName: `${user.firstName} ${user.lastName}`,
          candidateEmail: user.email,
          coverLetter,
          resumeUrlSnapshot: candidateProfile?.resumeUrl && !candidateProfile.resumeUrl.includes('example.com')
            ? candidateProfile.resumeUrl
            : 'http://localhost:4000/uploads/resumes/sample-resume.pdf',
          answersJson,
        }),
      });

      setIsApplied(true);
      setShowSuccessScreen(true);
    } catch (err: any) {
      console.error('Error submitting application:', err);
      setApplyError(err.message || 'Failed to submit job application. Please try again.');
    } finally {
      setIsSubmitting(false);
    }
  };

  if (isLoading) {
    return (
      <div className="max-w-4xl mx-auto px-4 py-24 text-center space-y-3">
        <Loader2 className="w-8 h-8 text-indigo-600 animate-spin mx-auto" />
        <p className="text-xs text-slate-500 font-medium animate-pulse">Loading job posting details...</p>
      </div>
    );
  }

  if (!job) {
    return (
      <div className="max-w-2xl mx-auto px-4 py-20 text-center space-y-6">
        <div className="w-16 h-16 rounded-2xl bg-amber-50 dark:bg-amber-950/40 text-amber-600 dark:text-amber-400 border border-amber-200 dark:border-amber-800 flex items-center justify-center mx-auto shadow-sm">
          <Briefcase className="w-8 h-8" />
        </div>

        <div className="space-y-2">
          <h2 className="text-xl sm:text-2xl font-black theme-text tracking-tight">
            Job Posting Not Found
          </h2>
          <p className="text-xs sm:text-sm theme-muted max-w-md mx-auto leading-relaxed">
            The job listing you are looking for is either no longer available, has expired, or has been removed by the employer.
          </p>
          <div className="pt-2 text-[11px] font-mono theme-muted">
            Job Reference ID: <span className="font-semibold text-slate-700 dark:text-slate-300">{String(id)}</span>
          </div>
        </div>

        <div className="pt-4 flex flex-wrap items-center justify-center gap-3">
          <Link
            href="/jobs"
            className="px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-extrabold text-xs shadow-md transition-all flex items-center gap-2 cursor-pointer"
          >
            <Search className="w-3.5 h-3.5" />
            <span>Browse All Active Jobs</span>
          </Link>
          <button
            type="button"
            onClick={() => window.history.back()}
            className="px-5 py-2.5 rounded-xl border theme-border theme-text font-bold text-xs hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
          >
            Go Back
          </button>
        </div>
      </div>
    );
  }

  const isJobExpired = Boolean(
    job.isExpired ||
    job.status === 'EXPIRED' ||
    (job.expiresAt && new Date(job.expiresAt).getTime() <= Date.now())
  );

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 py-12 space-y-8">
      {/* Back Button */}
      <Link href="/jobs" className="inline-flex items-center gap-2 text-xs font-semibold text-slate-500 hover:text-indigo-600 dark:hover:text-indigo-400 transition-colors">
        <ArrowLeft className="w-4 h-4" /> Back to All Job Listings
      </Link>

      {/* Expired Job Alert Banner */}
      {isJobExpired && (
        <div className="p-4 sm:p-5 rounded-2xl bg-amber-500/10 border border-amber-500/30 text-amber-800 dark:text-amber-300 flex items-start gap-3 shadow-sm">
          <Clock className="w-5 h-5 text-amber-600 dark:text-amber-400 flex-shrink-0 mt-0.5" />
          <div className="space-y-1">
            <h4 className="text-xs font-black uppercase tracking-wider text-amber-700 dark:text-amber-300">
              Position Expired & Closed
            </h4>
            <p className="text-xs text-amber-800/90 dark:text-amber-300/90 leading-relaxed">
              This job posting has reached its 30-day listing timeline or was marked expired. It is no longer accepting new applications or candidate submissions.
            </p>
          </div>
        </div>
      )}

      {applyError && (
        <div className="p-4 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-600 dark:text-rose-400 text-xs font-bold flex items-center gap-2">
          <AlertCircle className="w-4 h-4 flex-shrink-0" />
          <span>{applyError}</span>
        </div>
      )}

      {/* Main Header Card */}
      <div className="theme-surface border theme-border rounded-3xl p-8 space-y-6 shadow-sm">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-6">
          <div className="flex items-start gap-4">
            <div className="w-16 h-16 rounded-2xl bg-slate-100 dark:bg-slate-800/90 border border-slate-200 dark:border-slate-700 flex items-center justify-center overflow-hidden flex-shrink-0 shadow-sm">
              {job.companyLogoUrl ? (
                <img
                  src={resolveMediaUrl(job.companyLogoUrl)}
                  alt={job.companyName}
                  className="w-full h-full object-cover"
                  onError={(e) => {
                    (e.target as HTMLElement).style.display = 'none';
                  }}
                />
              ) : (
                <Building2 className="w-8 h-8 text-indigo-500" />
              )}
            </div>

            <div className="space-y-1">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="text-sm font-bold text-slate-800 dark:text-slate-200">{job.companyName}</span>
                <span title="Verified Employer" className="inline-flex items-center">
                  <CheckCircle2 className="w-4 h-4 text-emerald-500" />
                </span>
                {isJobExpired && (
                  <span className="text-[10px] px-2.5 py-0.5 rounded-full bg-rose-500/10 text-rose-600 dark:text-rose-400 font-bold border border-rose-500/20">
                    Expired
                  </span>
                )}
              </div>
              <h1 className="text-2xl font-extrabold text-slate-900 dark:text-white tracking-tight">{job.title}</h1>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <button
              onClick={handleToggleSaveJob}
              disabled={isSavingBookmark}
              className={`px-4 py-3 rounded-xl border font-bold text-xs transition-all flex items-center gap-1.5 ${
                isSaved
                  ? 'bg-amber-500/10 border-amber-500/30 text-amber-600 dark:text-amber-400'
                  : 'theme-border theme-text hover:bg-slate-100 dark:hover:bg-slate-800'
              }`}
              title={isSaved ? 'Job Bookmarked' : 'Save Job'}
            >
              <Bookmark className={`w-4 h-4 ${isSaved ? 'fill-amber-500 text-amber-500' : 'text-slate-400'}`} />
              <span>{isSaved ? 'Saved' : 'Save Job'}</span>
            </button>

            <button
              onClick={() => setIsShareModalOpen(true)}
              className="px-4 py-3 rounded-xl border theme-border font-bold text-xs theme-text hover:bg-slate-100 dark:hover:bg-slate-800 transition-all flex items-center gap-1.5"
            >
              <Share2 className="w-4 h-4 text-indigo-500" /> Share Job
            </button>

            {isJobExpired ? (
              <button
                disabled
                className="px-6 py-3.5 rounded-xl font-extrabold text-xs bg-slate-200 dark:bg-slate-800/90 text-slate-500 dark:text-slate-400 border border-slate-300 dark:border-slate-700 flex items-center gap-2 cursor-not-allowed opacity-80"
              >
                <Clock className="w-4 h-4" /> Position Closed
              </button>
            ) : (
              <button
                onClick={handleOpenApplyModal}
                disabled={isApplied}
                className="px-8 py-3.5 rounded-xl font-extrabold text-xs text-white shadow-lg theme-transition hover:opacity-90 active:scale-95 flex items-center gap-2 disabled:opacity-60 cursor-pointer"
                style={{ backgroundColor: isApplied ? '#10b981' : theme.primaryColor }}
              >
                {isApplied ? (
                  <>
                    <CheckCircle2 className="w-4.5 h-4.5" /> Already Applied
                  </>
                ) : job.applyType === 'EXTERNAL' ? (
                  <>
                    <Send className="w-4 h-4" /> Apply on Company Site ↗
                  </>
                ) : (
                  <>
                    <Send className="w-4 h-4" /> Apply Now
                  </>
                )}
              </button>
            )}
          </div>
        </div>

        {applyError && !isModalOpen && (
          <div className="p-3.5 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-600 dark:text-rose-400 text-xs font-bold flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 shrink-0" />
            <span>{applyError}</span>
          </div>
        )}

        {/* Key Job Details Pill Grid */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 p-4 rounded-2xl bg-slate-50 dark:bg-slate-900/90 border border-slate-200 dark:border-slate-800 text-xs">
          <div>
            <span className="text-[11px] text-slate-400 block mb-0.5">Location</span>
            <span className="font-semibold text-slate-900 dark:text-white flex items-center gap-1">
              <MapPin className="w-3.5 h-3.5 text-slate-400" /> {job.location} {job.isRemote && '(Remote)'}
            </span>
          </div>

          <div>
            <span className="text-[11px] text-slate-400 block mb-0.5">Salary Disclosure</span>
            <span className="font-semibold text-slate-900 dark:text-white flex items-center gap-1">
              {job.isSalaryVisible && job.salaryMin
                ? `₹${Number(job.salaryMin).toLocaleString('en-IN')}${job.salaryMax ? ` - ₹${Number(job.salaryMax).toLocaleString('en-IN')}` : ''}`
                : 'Salary Hidden / Negotiable'}
            </span>
          </div>

          <div>
            <span className="text-[11px] text-slate-400 block mb-0.5">Employment Type</span>
            <span className="font-semibold text-slate-900 dark:text-white">{job.employmentType}</span>
          </div>

          <div>
            <span className="text-[11px] text-slate-400 block mb-0.5">Experience Level</span>
            <span className="font-semibold text-slate-900 dark:text-white">{job.experienceLevel}</span>
          </div>
        </div>

        {/* Required Skills & Benefits */}
        {((job.skills && job.skills.length > 0) || (job.benefits && job.benefits.length > 0)) && (
          <div className="space-y-3 pt-2 border-t theme-border">
            {job.skills && job.skills.length > 0 && (
              <div>
                <span className="text-[11px] font-bold theme-muted uppercase tracking-wider block mb-1.5">Required Skills & Tech Stack:</span>
                <div className="flex flex-wrap gap-2">
                  {job.skills.map((skill, idx) => (
                    <span key={idx} className="px-3 py-1 rounded-xl bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 border border-indigo-500/20 text-xs font-bold">
                      {skill}
                    </span>
                  ))}
                </div>
              </div>
            )}

            {job.benefits && job.benefits.length > 0 && (
              <div>
                <span className="text-[11px] font-bold theme-muted uppercase tracking-wider block mb-1.5 flex items-center gap-1">
                  <Gift className="w-3.5 h-3.5 text-emerald-500" /> Key Perks & Job Benefits:
                </span>
                <div className="flex flex-wrap gap-2">
                  {job.benefits.map((benefit, idx) => (
                    <span key={idx} className="px-3 py-1 rounded-xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20 text-xs font-semibold">
                      ✓ {benefit}
                    </span>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Description Content Card */}
      <div className="theme-surface border theme-border rounded-3xl p-8 space-y-6 shadow-sm">
        <h2 className="text-lg font-bold text-slate-900 dark:text-white">Job Description & Requirements</h2>
        <div className="text-xs text-slate-700 dark:text-slate-300 leading-relaxed whitespace-pre-line">
          {job.description}
        </div>

        {((job as any).showRecruiterPhone || (job as any).showRecruiterEmail) && (
          <div className="mt-6 pt-5 border-t theme-border">
            <h3 className="text-xs font-black uppercase tracking-wider text-indigo-600 dark:text-indigo-400 mb-3">
              Recruiter Contact Details
            </h3>
            {user ? (
              <div className="flex flex-wrap gap-4 text-xs">
                {(job as any).showRecruiterPhone && (
                  <div className="px-4 py-2.5 rounded-xl border theme-border bg-slate-50/70 dark:bg-slate-900/50">
                    <span className="theme-muted block text-[10px]">Contact Number</span>
                    <span className="font-bold theme-text">{(job as any).recruiterPhone || 'Not provided'}</span>
                  </div>
                )}
                {(job as any).showRecruiterEmail && (
                  <div className="px-4 py-2.5 rounded-xl border theme-border bg-slate-50/70 dark:bg-slate-900/50">
                    <span className="theme-muted block text-[10px]">Email Address</span>
                    <span className="font-bold theme-text">{(job as any).recruiterEmail || 'Not provided'}</span>
                  </div>
                )}
              </div>
            ) : (
              <div className="p-4 rounded-xl bg-amber-500/10 border border-amber-500/20 flex flex-wrap items-center justify-between gap-3">
                <p className="text-xs font-semibold text-amber-700 dark:text-amber-300">
                  Please log in as a candidate to view the recruiter&apos;s contact details.
                </p>
                <Link
                  href={`/auth/login?redirect=/jobs/${id}`}
                  className="px-4 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold transition-all"
                >
                  Login to View
                </Link>
              </div>
            )}
          </div>
        )}
      </div>

      {/* SHARE JOB MODAL (Email to Friend) */}
      <ShareJobModal
        isOpen={isShareModalOpen}
        onClose={() => setIsShareModalOpen(false)}
        job={job ? { id: job.id, title: job.title, companyName: job.companyName } : null}
      />

      {/* CAMZYJOBS QUICK APPLY MODAL */}
      {isModalOpen && user && (
        <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-md flex items-center justify-center p-3 sm:p-4 md:p-6 overflow-y-auto">
          <div className="relative w-full max-w-2xl max-h-[90vh] my-auto flex flex-col bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl sm:rounded-3xl shadow-2xl overflow-hidden animate-in fade-in zoom-in-95 duration-200">
            {showSuccessScreen ? (
              <div className="flex-1 overflow-y-auto p-6 sm:p-8 text-center space-y-5 my-auto">
                <div className="w-16 h-16 rounded-full bg-emerald-500/10 text-emerald-500 flex items-center justify-center mx-auto border border-emerald-500/20 animate-bounce">
                  <CheckCircle2 className="w-10 h-10" />
                </div>
                <div className="space-y-1">
                  <h3 className="text-2xl font-black theme-text">Application Sent Successfully!</h3>
                  <p className="text-xs theme-muted max-w-md mx-auto leading-relaxed">
                    Your candidate profile, attached resume, and recruiter screening answers have been delivered directly to <strong className="theme-text">{job.companyName}</strong>.
                  </p>
                </div>

                <div className="pt-4 flex flex-col sm:flex-row items-center justify-center gap-3">
                  <Link
                    href="/candidate/applications"
                    className="px-6 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-extrabold text-xs flex items-center gap-2 shadow-md transition-all"
                  >
                    Track Application Status <ChevronRight className="w-4 h-4" />
                  </Link>
                  <button
                    onClick={() => {
                      setIsModalOpen(false);
                      setShowSuccessScreen(false);
                    }}
                    className="px-5 py-2.5 rounded-xl border theme-border font-bold text-xs theme-text hover:bg-slate-100 dark:hover:bg-slate-800 transition-all cursor-pointer"
                  >
                    Back to Job Listing
                  </button>
                </div>
              </div>
            ) : (
              <form onSubmit={handleFinalSubmitApplication} className="flex flex-col flex-1 min-h-0 overflow-hidden">
                <div className="flex-shrink-0 p-4 sm:p-5 border-b border-slate-200 dark:border-slate-800 flex items-start justify-between gap-3 bg-white dark:bg-slate-900">
                  <div className="min-w-0 flex-1">
                    <span className="text-[10px] font-black px-2.5 py-0.5 rounded-full bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 uppercase tracking-wider inline-block">
                      Quick Apply
                    </span>
                    <h3 className="text-base sm:text-lg font-black theme-text mt-1 truncate">{job.title}</h3>
                    <p className="text-xs theme-muted truncate">{job.companyName} • {job.location}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setIsModalOpen(false)}
                    className="flex-shrink-0 p-1.5 rounded-xl text-slate-400 hover:text-slate-600 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                    aria-label="Close modal"
                  >
                    <X className="w-5 h-5" />
                  </button>
                </div>

                {/* Candidate Profile Score & Completeness Card */}
                <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-5">
                  {applyError && (
                    <div className="p-3.5 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-600 dark:text-rose-400 text-xs font-bold flex items-center gap-2">
                      <AlertTriangle className="w-4 h-4 shrink-0" />
                      <span>{applyError}</span>
                    </div>
                  )}

                  <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border theme-border space-y-3">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center space-x-3">
                        <div className="w-10 h-10 rounded-full bg-indigo-600 text-white font-extrabold flex items-center justify-center text-sm shadow-sm">
                          {user?.firstName ? user.firstName[0] : 'C'}
                        </div>
                        <div>
                          <p className="text-xs font-extrabold theme-text">{user?.firstName} {user?.lastName}</p>
                          <p className="text-[11px] theme-muted">{user?.email}</p>
                        </div>
                      </div>

                      <div className="text-right">
                        <span className={`text-[10px] font-extrabold px-2.5 py-0.5 rounded-full ${
                          profileScore >= 80 ? 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20' : 'bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/20'
                        }`}>
                          Profile {profileScore}% Complete
                        </span>
                      </div>
                    </div>

                    <div className="w-full bg-slate-200 dark:bg-slate-700 h-1.5 rounded-full overflow-hidden">
                      <div
                        className={`h-full transition-all duration-500 ${profileScore >= 80 ? 'bg-emerald-500' : 'bg-amber-500'}`}
                        style={{ width: `${profileScore}%` }}
                      />
                    </div>

                    {resumeFileName ? (
                      <div className="flex items-center justify-between text-[11px] pt-1">
                        <span className="theme-muted flex items-center gap-1.5">
                          <FileText className="w-3.5 h-3.5 text-emerald-500" />
                          Attached Resume: <strong className="theme-text">{resumeFileName}</strong>
                        </span>
                        <Link href="/candidate/profile" className="text-indigo-600 dark:text-indigo-400 font-bold hover:underline">
                          Update Profile
                        </Link>
                      </div>
                    ) : (
                      <div className="p-3 rounded-xl bg-amber-500/10 border border-amber-500/30 space-y-2 text-xs">
                        <p className="font-bold text-amber-700 dark:text-amber-300">
                          Complete headline, skills &amp; attach resume to apply:
                        </p>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                          <input
                            type="text"
                            placeholder="Headline (e.g. Senior Java Developer)"
                            value={inlineHeadline}
                            onChange={(e) => setInlineHeadline(e.target.value)}
                            className="px-3 py-2 rounded-lg theme-surface border theme-border text-xs theme-text"
                          />
                          <input
                            type="text"
                            placeholder="Skills (comma-separated)"
                            value={inlineSkills}
                            onChange={(e) => setInlineSkills(e.target.value)}
                            className="px-3 py-2 rounded-lg theme-surface border theme-border text-xs theme-text"
                          />
                        </div>
                        <button
                          type="button"
                          onClick={handleSaveInlineProfile}
                          disabled={isSavingInlineProfile}
                          className="px-3 py-1.5 rounded-lg bg-amber-600 hover:bg-amber-700 text-white font-bold text-xs cursor-pointer"
                        >
                          {isSavingInlineProfile ? 'Saving...' : 'Save Quick Profile & Attach Resume'}
                        </button>
                      </div>
                    )}
                  </div>

                  {/* Compensation & Availability Questionnaire */}
                  <div className="space-y-4 pt-1">
                    <h4 className="text-xs font-black theme-text uppercase tracking-wider flex items-center gap-1.5">
                      <Clock className="w-4 h-4 text-indigo-500" /> Compensation &amp; Availability Details
                    </h4>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                      <div>
                        <label className="block font-bold theme-text mb-1">
                          Current Annual CTC (₹ / INR)
                        </label>
                        <FormattedSalaryInput
                          placeholder="e.g. 3,50,000"
                          value={currentCtc}
                          onChangeValue={setCurrentCtc}
                          hintPrefix="From your profile / entered"
                          className="w-full px-3 py-2 rounded-xl theme-surface border theme-border theme-text focus:ring-2 focus:ring-indigo-500 focus:outline-none"
                        />
                      </div>

                      <div>
                        <label className="block font-bold theme-text mb-1">
                          Expected Annual CTC (₹ / INR) <span className="text-rose-500">*</span>
                        </label>
                        <FormattedSalaryInput
                          required
                          placeholder="e.g. 6,50,000"
                          value={expectedCtc}
                          onChangeValue={setExpectedCtc}
                          hintPrefix="Expected"
                          className="w-full px-3 py-2 rounded-xl theme-surface border theme-border theme-text focus:ring-2 focus:ring-indigo-500 focus:outline-none"
                        />
                      </div>

                      <div>
                        <label className="block font-bold theme-text mb-1">Notice Period / Availability</label>
                        <select
                          value={noticePeriod}
                          onChange={(e) => setNoticePeriod(e.target.value)}
                          className="w-full px-3 py-2 rounded-xl theme-surface border theme-border theme-text focus:ring-2 focus:ring-indigo-500 focus:outline-none font-bold"
                        >
                          <option value="Immediate / 15 Days">Immediate / 15 Days</option>
                          <option value="15 Days">15 Days</option>
                          <option value="30 Days">30 Days</option>
                          <option value="60 Days">60 Days</option>
                          <option value="90 Days">90 Days</option>
                          <option value="Currently Serving Notice">Currently Serving Notice</option>
                        </select>
                      </div>

                      <div>
                        <label className="block font-bold theme-text mb-1">Current City / Location</label>
                        <input
                          type="text"
                          placeholder="e.g. Bengaluru, India"
                          value={currentLocation}
                          onChange={(e) => setCurrentLocation(e.target.value)}
                          className="w-full px-3 py-2 rounded-xl theme-surface border theme-border theme-text focus:ring-2 focus:ring-indigo-500 focus:outline-none"
                        />
                      </div>
                    </div>

                    <label className="inline-flex items-center gap-2 text-xs font-semibold theme-text cursor-pointer">
                      <input
                        type="checkbox"
                        checked={willingToRelocate}
                        onChange={(e) => setWillingToRelocate(e.target.checked)}
                        className="rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
                      />
                      Willing to relocate for this role
                    </label>
                  </div>

                  {/* Recruiter Added Custom Screening Questions */}
                  {Array.isArray(job.screeningQuestions) && job.screeningQuestions.length > 0 && (
                    <div className="space-y-3 pt-3 border-t theme-border">
                      <h4 className="text-xs font-black theme-text uppercase tracking-wider flex items-center gap-1.5">
                        <AlertCircle className="w-4 h-4 text-indigo-500" /> Recruiter Screening Questions ({job.screeningQuestions.length})
                      </h4>

                      <div className="space-y-3 text-xs">
                        {job.screeningQuestions.map((q, qIdx) => {
                          const answerVal = customAnswers[q.id] || '';
                          return (
                            <div key={q.id || qIdx} className="p-3.5 rounded-xl bg-slate-50/70 dark:bg-slate-800/40 border theme-border space-y-2">
                              <label className="block font-bold theme-text">
                                {qIdx + 1}. {q.questionText}
                                {q.isRequired && <span className="text-rose-500 ml-1">*</span>}
                              </label>

                              {q.questionType === 'YES_NO' ? (
                                <div className="flex items-center gap-3">
                                  {['Yes', 'No'].map((opt) => (
                                    <button
                                      key={opt}
                                      type="button"
                                      onClick={() => setCustomAnswers((prev) => ({ ...prev, [q.id]: opt }))}
                                      className={`px-4 py-1.5 rounded-lg border text-xs font-bold transition-all cursor-pointer ${
                                        answerVal === opt
                                          ? 'bg-indigo-600 text-white border-indigo-600 shadow-sm'
                                          : 'theme-surface theme-border theme-text hover:bg-slate-100 dark:hover:bg-slate-800'
                                      }`}
                                    >
                                      {opt}
                                    </button>
                                  ))}
                                </div>
                              ) : q.questionType === 'CHOICE' && Array.isArray(q.options) && q.options.length > 0 ? (
                                <select
                                  required={Boolean(q.isRequired)}
                                  value={answerVal}
                                  onChange={(e) => setCustomAnswers((prev) => ({ ...prev, [q.id]: e.target.value }))}
                                  className="w-full px-3 py-2 rounded-xl theme-surface border theme-border theme-text focus:ring-2 focus:ring-indigo-500 focus:outline-none"
                                >
                                  <option value="">Select an option...</option>
                                  {q.options.map((opt) => (
                                    <option key={opt} value={opt}>
                                      {opt}
                                    </option>
                                  ))}
                                </select>
                              ) : (
                                <input
                                  type="text"
                                  required={Boolean(q.isRequired)}
                                  placeholder="Enter your answer..."
                                  value={answerVal}
                                  onChange={(e) => setCustomAnswers((prev) => ({ ...prev, [q.id]: e.target.value }))}
                                  className="w-full px-3 py-2 rounded-xl theme-surface border theme-border theme-text focus:ring-2 focus:ring-indigo-500 focus:outline-none"
                                />
                              )}
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {/* Cover Letter */}
                  <div className="space-y-1.5 pt-2 border-t theme-border text-xs">
                    <label className="block font-bold theme-text">Cover Note / Additional Details (Optional)</label>
                    <textarea
                      rows={2}
                      placeholder="Briefly highlight relevant projects or why you're a great fit..."
                      value={coverLetter}
                      onChange={(e) => setCoverLetter(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl theme-surface border theme-border theme-text focus:ring-2 focus:ring-indigo-500 focus:outline-none"
                    />
                  </div>
                </div>

                {/* Modal Actions */}
                <div className="flex-shrink-0 p-4 sm:p-5 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3 bg-slate-50 dark:bg-slate-900/80">
                  <span className="text-[11px] theme-muted truncate">
                    {!isProfileComplete ? '⚠️ Resume required to submit' : '✓ Ready to apply'}
                  </span>

                  <div className="flex items-center gap-3 flex-shrink-0">
                    <button
                      type="button"
                      onClick={() => setIsModalOpen(false)}
                      className="px-4 py-2.5 rounded-xl border theme-border font-bold text-xs theme-text hover:bg-slate-100 dark:hover:bg-slate-800 transition-all cursor-pointer"
                    >
                      Cancel
                    </button>

                    <button
                      type="submit"
                      disabled={isSubmitting}
                      className="px-6 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-extrabold text-xs flex items-center gap-2 shadow-md transition-all disabled:opacity-50 cursor-pointer"
                    >
                      {isSubmitting ? (
                        <>
                          <Loader2 className="w-4 h-4 animate-spin" /> Submitting...
                        </>
                      ) : (
                        <>
                          <Send className="w-4 h-4" /> Submit Application
                        </>
                      )}
                    </button>
                  </div>
                </div>
              </form>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
