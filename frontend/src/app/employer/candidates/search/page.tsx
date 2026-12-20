'use client';

import React, { useEffect, useState, useMemo } from 'react';
import Link from 'next/link';
import { DashboardLayout } from '../../../../components/DashboardLayout';
import { useTheme } from '../../../../context/ThemeContext';
import {
  Search, Filter, MapPin, IndianRupee, Clock, FileText, Download, Briefcase,
  ShieldCheck, Sparkles, User, ExternalLink, Loader2, Award, ChevronRight, Check, Eye,
  Phone, Mail, MessageSquare, Bookmark, BookmarkCheck, Calendar, Building2,
  GraduationCap, X, ChevronDown, ChevronUp, RotateCcw, SlidersHorizontal, Layers,
  Send, Copy, CheckSquare, Square, EyeOff, Tag, HelpCircle, ArrowUpRight, Globe,
  CheckCircle2, RefreshCw, Edit3, AtSign, Users
} from 'lucide-react';
import { ProfileResumeModal } from '../../../../components/ProfileResumeModal';
import { LocationSearchDropdown } from '../../../../components/LocationSearchDropdown';
import { MultiSkillSearchInput } from '../../../../components/MultiSkillSearchInput';
import { downloadResumeDirect } from '../../../../utils/media';

// Sample pre-configured searches for instant 1-click recruiter recall
const RECENT_SEARCHES = [
  { label: 'Java & Spring Boot (3-8 Yrs)', query: 'Java, Spring Boot, Microservices', minExp: 3, maxExp: 8 },
  { label: '.NET & Angular Full Stack (2-6 Yrs)', query: '.NET, C#, Angular, SQL', minExp: 2, maxExp: 6 },
  { label: 'Cloud & DevOps (AWS/Docker)', query: 'AWS, Docker, Kubernetes, CI/CD', minExp: 3, maxExp: 10 },
  { label: 'Python & Data Engineering', query: 'Python, SQL, ETL, Spark', minExp: 2, maxExp: 8 },
  { label: 'React & Frontend Specialists', query: 'React, TypeScript, Next.js', minExp: 2, maxExp: 7 },
];

export default function CandidateSearchPage() {
  const { theme, sdk, user, isLoadingUser } = useTheme();

  // Search Mode: Standard vs Boolean Advanced
  const [searchMode, setSearchMode] = useState<'standard' | 'boolean'>('standard');
  const [isBooleanOn, setIsBooleanOn] = useState(false);
  const [searchInOption, setSearchInOption] = useState<'all' | 'skills' | 'title'>('all');
  const [isMandatoryKeywords, setIsMandatoryKeywords] = useState(false);
  const [showAdvancedFilters, setShowAdvancedFilters] = useState(false);
  const [showSavedSearchesModal, setShowSavedSearchesModal] = useState(false);

  // Core Search State
  const [selectedSkills, setSelectedSkills] = useState<string[]>([]);
  const [keywordQuery, setKeywordQuery] = useState('');
  const [excludeKeywords, setExcludeKeywords] = useState('');
  const [locationQuery, setLocationQuery] = useState('');
  const [includeRelocation, setIncludeRelocation] = useState(true);
  const [minExp, setMinExp] = useState<string>('');
  const [maxExp, setMaxExp] = useState<string>('');
  const [minSalaryLacs, setMinSalaryLacs] = useState<string>('');
  const [maxSalaryLacs, setMaxSalaryLacs] = useState<string>('');
  const [noticePeriodFilter, setNoticePeriodFilter] = useState<string>('Any');
  const [activeInFilter, setActiveInFilter] = useState<string>('all');
  const [companyFilter, setCompanyFilter] = useState('');
  const [excludeCompanyFilter, setExcludeCompanyFilter] = useState('');
  const [designationFilter, setDesignationFilter] = useState('');
  const [sortBy, setSortBy] = useState<string>('relevance');

  // Pagination & Layout State
  const [currentPage, setCurrentPage] = useState<number>(1);
  const [pageSize, setPageSize] = useState<number>(20);
  const [viewLayout, setViewLayout] = useState<'card' | 'compact'>('card');

  // Candidate Data State
  const [candidates, setCandidates] = useState<any[]>([]);
  const [totalCount, setTotalCount] = useState<number>(0);
  const [totalPages, setTotalPages] = useState<number>(1);
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [hasSearched, setHasSearched] = useState<boolean>(false);

  // Multi-Select & Bulk Actions
  const [selectedCandidateIds, setSelectedCandidateIds] = useState<string[]>([]);
  const [revealedContacts, setRevealedContacts] = useState<Record<string, boolean>>({});
  const [bookmarkedCandidates, setBookmarkedCandidates] = useState<Record<string, boolean>>({});
  const [subscription, setSubscription] = useState<any | null>(null);
  const [quotaAlert, setQuotaAlert] = useState<string | null>(null);
  const [processingCandActionId, setProcessingCandActionId] = useState<string | null>(null);

  // Slideout Drawer & Resume Modal State
  const [selectedCand, setSelectedCand] = useState<any | null>(null);
  const [activeDrawerTab, setActiveDrawerTab] = useState<'profile' | 'cv'>('profile');
  const [resumePreviewCand, setResumePreviewCand] = useState<any | null>(null);

  // Saved Searches in LocalStorage
  const [savedSearches, setSavedSearches] = useState<any[]>([]);

  // Candidate Invite Modal & Inbox Composer State
  const [isInviteModalOpen, setIsInviteModalOpen] = useState(false);
  const [inviteTargets, setInviteTargets] = useState<any[]>([]);
  const [employerJobs, setEmployerJobs] = useState<any[]>([]);
  const [loadingJobs, setLoadingJobs] = useState(false);
  const [selectedJobId, setSelectedJobId] = useState<string>('');
  const [inviteSubject, setInviteSubject] = useState<string>('');
  const [inviteMessage, setInviteMessage] = useState<string>('');
  const [customJobRole, setCustomJobRole] = useState<string>('');
  const [inviteCc, setInviteCc] = useState<string>('');
  const [inviteBcc, setInviteBcc] = useState<string>('');
  const [showCc, setShowCc] = useState(false);
  const [showBcc, setShowBcc] = useState(false);
  const [activeTemplateType, setActiveTemplateType] = useState<'standard' | 'shortlist' | 'executive' | 'casual'>('standard');
  const [composeTab, setComposeTab] = useState<'compose' | 'preview'>('compose');
  const [sendingInvite, setSendingInvite] = useState(false);
  const [inviteFeedback, setInviteFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

  // Recruiter and company info
  const recruiterName = user
    ? `${user.firstName || ''} ${user.lastName || ''}`.trim() || 'Hiring Team'
    : 'Hiring Team';
  const companyName = (user as any)?.tenant?.name || (user as any)?.companyName || 'Camzy Infotech Pvt Ltd';

  // Preloaded Email Template Builder
  const buildInviteTemplate = (
    job: any,
    candidate: any,
    rName: string,
    cName: string,
    templateType: 'standard' | 'shortlist' | 'executive' | 'casual' = 'standard',
    customRole: string = ''
  ) => {
    const candName = candidate?.user
      ? `${candidate.user.firstName || ''} ${candidate.user.lastName || ''}`.trim()
      : candidate?.name || 'Candidate';
    const roleTitle = job?.title || customRole.trim() || 'Software Engineer';
    const comp = job?.tenant?.name || job?.companyName || cName || 'Camzy Infotech';
    const location = job?.locationCity
      ? `${job.locationCity}${job.locationCountry ? `, ${job.locationCountry}` : ''}`
      : job?.isRemote
        ? 'Remote'
        : 'India';
    const salary =
      job?.salaryMin && job?.salaryMax
        ? `₹${Number(job.salaryMin).toLocaleString('en-IN')} - ₹${Number(job.salaryMax).toLocaleString('en-IN')}`
        : '';

    switch (templateType) {
      case 'shortlist':
        return {
          subject: `Shortlisted for ${roleTitle} at ${comp} - Interview Invitation`,
          message: `Hi ${candName},

Great news! We reviewed your profile and verified background on Camzy Jobs and believe your skills are a strong match for our ${roleTitle} position at ${comp}.

Role Snapshot:
• Position: ${roleTitle}
• Location: ${location}${salary ? `\n• Compensation: ${salary}` : ''}

We would like to fast-track your profile and invite you to apply directly so our hiring team can review your details and schedule an introductory conversation.

Looking forward to connecting with you!

Warm regards,
${rName}
Talent Acquisition Team | ${comp}`,
        };

      case 'executive':
        return {
          subject: `Confidential Leadership Opportunity: ${roleTitle} at ${comp}`,
          message: `Dear ${candName},

I hope this message finds you well. I lead senior and executive talent sourcing at ${comp}.

Having evaluated your career progression and leadership background on Camzy Jobs, we are very keen to invite you to consider our ${roleTitle} position based in ${location}.

Key Highlights:
• Strategic role at ${comp} leading impactful product and engineering initiatives.
• Highly competitive package and leadership benefits${salary ? ` (${salary})` : ''}.
• High degree of autonomy and flexible working model.

Please review the opportunity and apply at your convenience, or reply directly to this invitation so we can coordinate a confidential discussion.

Best regards,
${rName}
Leadership Hiring | ${comp}`,
        };

      case 'casual':
        return {
          subject: `Exciting opening for ${roleTitle} at ${comp} - Let's connect!`,
          message: `Hey ${candName},

I stumbled across your profile on Camzy Jobs and was really impressed by your background and work.

We're currently scaling our team at ${comp} and looking for a passionate ${roleTitle} (${location})${salary ? ` offering around ${salary}` : ''}. We think you'd be a great cultural and technical fit!

Check out the job link and apply if you're open to exploring new opportunities. We'd love to chat!

Cheers,
${rName}
Hiring Team | ${comp}`,
        };

      case 'standard':
      default:
        return {
          subject: `Job Opportunity Invitation: ${roleTitle} at ${comp}`,
          message: `Dear ${candName},

We came across your profile on Camzy Jobs and were impressed with your technical expertise and professional experience.

We currently have an active opening for ${roleTitle} at ${comp} (${location})${salary ? ` with compensation ${salary}` : ''} that aligns closely with your skillset.

We would love to invite you to explore this opportunity and submit your application so we can connect. Please click below to review the job opening details and apply.

If you have any questions, feel free to reply directly to this invitation.

Best regards,
${rName}
Hiring Team | ${comp}`,
        };
    }
  };

  const handleOpenInviteModal = async (candidatesToInvite: any[]) => {
    if (!candidatesToInvite || candidatesToInvite.length === 0) return;
    setInviteTargets(candidatesToInvite);
    setInviteFeedback(null);
    setSendingInvite(false);
    setComposeTab('compose');
    setShowCc(false);
    setShowBcc(false);
    setInviteCc('');
    setInviteBcc('');

    const firstCand = candidatesToInvite[0];
    setIsInviteModalOpen(true);

    let jobsList = employerJobs;
    if (jobsList.length === 0) {
      setLoadingJobs(true);
      try {
        const res: any = await sdk.getJobs();
        jobsList = res?.data || res?.jobs || (Array.isArray(res) ? res : []);
        setEmployerJobs(jobsList);
      } catch (e) {
        console.error('Failed to load employer jobs:', e);
      } finally {
        setLoadingJobs(false);
      }
    }

    const currentJob = jobsList.find((j) => j.id === selectedJobId) || jobsList[0];
    if (currentJob) {
      setSelectedJobId(currentJob.id);
      const tmpl = buildInviteTemplate(currentJob, firstCand, recruiterName, companyName, activeTemplateType, customJobRole);
      setInviteSubject(tmpl.subject);
      setInviteMessage(tmpl.message);
    } else {
      const tmpl = buildInviteTemplate(null, firstCand, recruiterName, companyName, activeTemplateType, customJobRole);
      setInviteSubject(tmpl.subject);
      setInviteMessage(tmpl.message);
    }
  };

  const handleSelectJob = (jobId: string) => {
    setSelectedJobId(jobId);
    const targetJob = employerJobs.find((j) => j.id === jobId);
    const firstCand = inviteTargets[0];
    const tmpl = buildInviteTemplate(
      targetJob || null,
      firstCand,
      recruiterName,
      companyName,
      activeTemplateType,
      customJobRole
    );
    setInviteSubject(tmpl.subject);
    setInviteMessage(tmpl.message);
  };

  const handleSwitchTemplate = (type: 'standard' | 'shortlist' | 'executive' | 'casual') => {
    setActiveTemplateType(type);
    const targetJob = employerJobs.find((j) => j.id === selectedJobId);
    const firstCand = inviteTargets[0];
    const tmpl = buildInviteTemplate(
      targetJob || null,
      firstCand,
      recruiterName,
      companyName,
      type,
      customJobRole
    );
    setInviteSubject(tmpl.subject);
    setInviteMessage(tmpl.message);
  };

  const insertMergeTag = (tag: string) => {
    setInviteMessage((prev) => `${prev} ${tag}`);
  };

  const handleSendInvite = async (e: React.FormEvent) => {
    e.preventDefault();
    if (inviteTargets.length === 0) return;
    setSendingInvite(true);
    setInviteFeedback(null);

    const targetJob = employerJobs.find((j) => j.id === selectedJobId);
    const jobTitle = targetJob?.title || customJobRole.trim() || 'Key Career Opening';

    try {
      const payload: any = {
        tenantId: user?.tenantId,
        candidateIds: inviteTargets.map((c) => c.id),
        candidateEmails: inviteTargets.map((c) => c.user?.email || c.email).filter(Boolean),
        jobId: targetJob ? targetJob.id : undefined,
        jobTitle,
        companyName: targetJob?.tenant?.name || targetJob?.companyName || companyName,
        location: targetJob?.locationCity
          ? `${targetJob.locationCity}${targetJob.locationCountry ? `, ${targetJob.locationCountry}` : ''}`
          : targetJob?.isRemote
            ? 'Remote'
            : undefined,
        salary: targetJob?.salaryMin && targetJob?.salaryMax
          ? `₹${Number(targetJob.salaryMin).toLocaleString()} - ₹${Number(targetJob.salaryMax).toLocaleString()}`
          : undefined,
        message: inviteMessage.trim(),
        subject: inviteSubject.trim(),
        cc: inviteCc.trim() ? inviteCc.split(',').map((s) => s.trim()).filter(Boolean) : undefined,
        bcc: inviteBcc.trim() ? inviteBcc.split(',').map((s) => s.trim()).filter(Boolean) : undefined,
      };

      const res = await sdk.inviteCandidate(payload);
      await loadSubscription();
      setInviteFeedback({
        type: 'success',
        message: res.message || `Invitation successfully sent to ${inviteTargets.length} candidate(s)!`,
      });
      setTimeout(() => {
        setIsInviteModalOpen(false);
        setInviteFeedback(null);
        setSelectedCandidateIds([]);
      }, 2000);
    } catch (err: any) {
      await loadSubscription();
      setInviteFeedback({
        type: 'error',
        message: err.message || 'Failed to dispatch candidate invitation email. Please check your network and mail settings.',
      });
    } finally {
      setSendingInvite(false);
    }
  };

  const loadSubscription = async () => {
    try {
      const sub = await sdk.getCurrentSubscription(user?.tenantId);
      setSubscription(sub);
      return sub;
    } catch {
      return null;
    }
  };

  const unlockedMap = useMemo(() => {
    const map: Record<string, { unlockedAt: string; expiresAt: string; daysRemaining: number }> = {};
    const list = subscription?.unlockedCandidates || [];
    const nowMs = Date.now();
    for (const item of list) {
      if (!item?.candidateId || !item?.expiresAt) continue;
      const expMs = new Date(item.expiresAt).getTime();
      if (expMs > nowMs) {
        map[item.candidateId] = {
          unlockedAt: item.unlockedAt,
          expiresAt: item.expiresAt,
          daysRemaining: Math.min(30, Math.max(1, Math.ceil((expMs - nowMs) / 86400000))),
        };
      }
    }
    return map;
  }, [subscription?.unlockedCandidates]);

  useEffect(() => {
    try {
      const stored = localStorage.getItem('camzy_saved_searches');
      if (stored) setSavedSearches(JSON.parse(stored));
    } catch (e) { }
    if (!isLoadingUser) {
      loadSubscription();
    }
  }, [sdk, user?.tenantId, isLoadingUser]);

  const resolveResumeUrl = (rawUrl?: string) => {
    if (!rawUrl || rawUrl.includes('example.com')) {
      return 'http://localhost:4000/uploads/resumes/sample-resume.pdf';
    }
    if (rawUrl.startsWith('/uploads')) {
      const apiHost = typeof window !== 'undefined' && window.location.hostname === 'jobs.camzytech.com'
        ? 'https://api.jobs.camzytech.com'
        : 'http://localhost:4000';
      return `${apiHost}${rawUrl}`;
    }
    return rawUrl;
  };

  // Convert Lacs to standard integer for backend
  const parseSalary = (lacsStr: string) => {
    if (!lacsStr) return undefined;
    const num = parseFloat(lacsStr);
    return isNaN(num) ? undefined : num * 100000;
  };

  // Main Candidate Fetch Function
  const fetchCandidates = async (pageToFetch: number = 1) => {
    setIsLoading(true);
    setHasSearched(true);
    try {
      const combinedQuery = isBooleanOn
        ? keywordQuery.trim()
        : [...selectedSkills, ...(keywordQuery.trim() ? [keywordQuery.trim()] : [])]
            .filter(Boolean)
            .join(', ');

      const params: any = {
        query: combinedQuery || undefined,
        excludeKeywords: excludeKeywords.trim() || undefined,
        city: locationQuery.trim() || undefined,
        minExp: minExp ? Number(minExp) : undefined,
        maxExp: maxExp ? Number(maxExp) : undefined,
        minSalary: parseSalary(minSalaryLacs),
        maxSalary: parseSalary(maxSalaryLacs),
        noticePeriod: noticePeriodFilter !== 'Any' ? noticePeriodFilter : undefined,
        activeIn: activeInFilter !== 'all' ? activeInFilter : undefined,
        company: companyFilter.trim() || undefined,
        designation: designationFilter.trim() || undefined,
        sortBy: sortBy,
        page: pageToFetch,
        limit: pageSize,
      };

      const res: any = await sdk.searchCandidates(params);

      if (res && res.candidates) {
        setCandidates(res.candidates);
        setTotalCount(res.total || res.candidates.length);
        setCurrentPage(res.page || 1);
        setTotalPages(res.totalPages || Math.ceil((res.total || res.candidates.length) / pageSize) || 1);
      } else if (Array.isArray(res)) {
        setCandidates(res);
        setTotalCount(res.length);
        setCurrentPage(1);
        setTotalPages(Math.ceil(res.length / pageSize) || 1);
      } else {
        setCandidates([]);
        setTotalCount(0);
      }
    } catch (err) {
      console.error('Failed to search candidate database:', err);
      setCandidates([]);
      setTotalCount(0);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    if (hasSearched) {
      fetchCandidates(1);
    }
  }, [pageSize, sortBy]);

  const handleApplySearch = (e: React.FormEvent) => {
    e.preventDefault();
    fetchCandidates(1);
  };

  const handleResetFilters = () => {
    setSelectedSkills([]);
    setKeywordQuery('');
    setExcludeKeywords('');
    setLocationQuery('');
    setMinExp('');
    setMaxExp('');
    setMinSalaryLacs('');
    setMaxSalaryLacs('');
    setNoticePeriodFilter('Any');
    setActiveInFilter('all');
    setCompanyFilter('');
    setExcludeCompanyFilter('');
    setDesignationFilter('');
    setIsBooleanOn(false);
    setSelectedCandidateIds([]);
    setCurrentPage(1);
    setCandidates([]);
    setTotalCount(0);
    setHasSearched(false);
    setIsLoading(false);
  };

  const handleQuickSearchClick = (preset: typeof RECENT_SEARCHES[0]) => {
    const presetSkills = preset.query.split(',').map((s) => s.trim()).filter(Boolean);
    setSelectedSkills(presetSkills);
    setKeywordQuery('');
    setMinExp(String(preset.minExp));
    setMaxExp(String(preset.maxExp));
    setHasSearched(true);
    setIsLoading(true);
    sdk.searchCandidates({
      query: preset.query,
      minExp: preset.minExp,
      maxExp: preset.maxExp,
      page: 1,
      limit: pageSize,
    }).then((res: any) => {
      if (res?.candidates) {
        setCandidates(res.candidates);
        setTotalCount(res.total || res.candidates.length);
        setCurrentPage(1);
        setTotalPages(res.totalPages || Math.ceil((res.total || res.candidates.length) / pageSize) || 1);
      } else if (Array.isArray(res)) {
        setCandidates(res);
        setTotalCount(res.length);
        setCurrentPage(1);
        setTotalPages(Math.ceil(res.length / pageSize) || 1);
      } else {
        setCandidates([]);
        setTotalCount(0);
      }
    }).catch(() => {
      setCandidates([]);
      setTotalCount(0);
    }).finally(() => {
      setIsLoading(false);
    });
  };

  const handleSaveSearch = () => {
    const activeTerms = [...selectedSkills, ...(keywordQuery.trim() ? [keywordQuery.trim()] : [])].join(', ');
    if (!activeTerms && !locationQuery) {
      alert('Please select or enter a skill/keyword or location to save this search.');
      return;
    }
    const newSaved = {
      id: Date.now(),
      name: activeTerms ? `${activeTerms} (${minExp || 0}-${maxExp || 'Any'} Yrs)` : `Location: ${locationQuery}`,
      keyword: activeTerms,
      location: locationQuery,
      minExp,
      maxExp,
      noticePeriod: noticePeriodFilter,
      date: new Date().toLocaleDateString(),
    };
    const updated = [newSaved, ...savedSearches.slice(0, 9)];
    setSavedSearches(updated);
    localStorage.setItem('camzy_saved_searches', JSON.stringify(updated));
    alert('Search saved successfully! You can recall it anytime from "Saved Searches".');
  };

  // Toggle reveal candidate contact info (-1 once per candidate for 30 days)
  const handleToggleRevealContact = async (candId: string) => {
    if (revealedContacts[candId]) {
      setRevealedContacts((prev) => ({
        ...prev,
        [candId]: false,
      }));
      return;
    }

    setQuotaAlert(null);
    const isAlreadyUnlocked = Boolean(unlockedMap[candId]);
    const remaining = subscription?.quotas?.resumeDownloads?.remaining;
    const limit = subscription?.quotas?.resumeDownloads?.limit;
    if (limit !== -1 && !isAlreadyUnlocked && remaining !== undefined && remaining <= 0) {
      setQuotaAlert(
        `Resume DB download quota reached (0 / ${limit ?? 0} left). Please upgrade your plan or purchase an add-on pack.`
      );
      return;
    }

    setProcessingCandActionId(candId);
    try {
      const res = await sdk.trackResumeDownload(candId, user?.tenantId, 'view_contact', user?.id);
      await loadSubscription();
      if (res?.quotaExceeded || res?.success === false) {
        setQuotaAlert(
          res?.message ||
            'Resume DB download quota reached. Please upgrade your plan or buy a top-up add-on in Billing.'
        );
        return;
      }
      setRevealedContacts((prev) => ({
        ...prev,
        [candId]: true,
      }));
    } catch (err: any) {
      setQuotaAlert(err?.message || 'Unable to verify Resume DB quota to reveal contact details.');
    } finally {
      setProcessingCandActionId(null);
    }
  };

  // Open full candidate profile in a new tab (-1 once per candidate for 30 days)
  const handleViewProfileInNewTab = async (cand: any) => {
    if (!cand?.id) return;
    setQuotaAlert(null);

    const isAlreadyUnlocked = Boolean(unlockedMap[cand.id]);
    const remaining = subscription?.quotas?.resumeDownloads?.remaining;
    const limit = subscription?.quotas?.resumeDownloads?.limit;
    if (limit !== -1 && !isAlreadyUnlocked && remaining !== undefined && remaining <= 0) {
      setQuotaAlert(
        `Resume DB download quota reached (0 / ${limit ?? 0} left). Please upgrade your plan or purchase an add-on pack.`
      );
      return;
    }

    const newTab = typeof window !== 'undefined' ? window.open('about:blank', '_blank') : null;
    setProcessingCandActionId(cand.id);
    try {
      const res = await sdk.trackResumeDownload(cand.id, user?.tenantId, 'view_profile', user?.id);
      await loadSubscription();
      if (res?.quotaExceeded || res?.success === false) {
        if (newTab) newTab.close();
        setQuotaAlert(
          res?.message ||
            'Resume DB download quota reached. Please upgrade your plan or purchase an add-on pack.'
        );
        return;
      }

      const targetUrl = `/employer/candidates/${cand.id}?unlocked=1`;
      if (newTab && !newTab.closed) {
        newTab.location.href = targetUrl;
      } else {
        const opened = window.open(targetUrl, '_blank', 'noopener,noreferrer');
        if (!opened) {
          window.location.href = targetUrl;
        }
      }
    } catch (err: any) {
      if (newTab) newTab.close();
      setQuotaAlert(err?.message || 'Unable to verify Resume DB quota to open candidate profile.');
    } finally {
      setProcessingCandActionId(null);
    }
  };

  // Download or preview candidate resume (-1 once per candidate for 30 days)
  const handleDownloadResume = async (cand: any) => {
    if (!cand?.id) return;
    setQuotaAlert(null);

    const isAlreadyUnlocked = Boolean(unlockedMap[cand.id]);
    const remaining = subscription?.quotas?.resumeDownloads?.remaining;
    const limit = subscription?.quotas?.resumeDownloads?.limit;
    if (limit !== -1 && !isAlreadyUnlocked && remaining !== undefined && remaining <= 0) {
      setQuotaAlert(
        `Resume DB download quota reached (0 / ${limit ?? 0} left). Please upgrade your plan or purchase an add-on pack.`
      );
      return;
    }

    const hasExternalResume = Boolean(cand.resumeUrl && !cand.resumeUrl.includes('example.com'));

    setProcessingCandActionId(cand.id);
    try {
      const res = await sdk.trackResumeDownload(cand.id, user?.tenantId, 'download_resume', user?.id);
      await loadSubscription();
      if (res?.quotaExceeded || res?.success === false) {
        setQuotaAlert(
          res?.message ||
            'Resume DB download quota reached. Please upgrade your plan or purchase an add-on pack.'
        );
        return;
      }

      if (hasExternalResume) {
        const candidateName = cand.user
          ? `${cand.user.firstName || ''} ${cand.user.lastName || ''}`.trim()
          : 'Candidate';
        await downloadResumeDirect(cand.resumeUrl, `${candidateName || 'Candidate'}_Resume`);
      } else {
        setResumePreviewCand(cand);
      }
    } catch (err: any) {
      setQuotaAlert(err?.message || 'Unable to verify Resume DB quota for resume download.');
    } finally {
      setProcessingCandActionId(null);
    }
  };

  // Expanded Skills State
  const [expandedSkillsMap, setExpandedSkillsMap] = useState<Record<string, boolean>>({});
  const toggleSkillExpand = (candId: string) => {
    setExpandedSkillsMap((prev) => ({
      ...prev,
      [candId]: !prev[candId],
    }));
  };

  // Format Date for Card Footer ("22 March 2025" style)
  const formatCardDate = (dateVal?: string | Date | null) => {
    if (!dateVal) return '22 March 2025';
    const d = new Date(dateVal);
    if (isNaN(d.getTime())) return '22 March 2025';
    return d.toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' });
  };

  // Get Skills array safely
  const getCandidateSkills = (cand: any): string[] => {
    if (Array.isArray(cand.skills) && cand.skills.length > 0) {
      return cand.skills.map((s: any) => String(s).trim()).filter(Boolean);
    }
    if (typeof cand.skills === 'string' && cand.skills.trim()) {
      try {
        const parsed = JSON.parse(cand.skills);
        if (Array.isArray(parsed)) return parsed.map((s: any) => String(s).trim()).filter(Boolean);
      } catch { }
      return cand.skills.split(',').map((s: string) => s.trim()).filter(Boolean);
    }
    return [];
  };

  // Toggle Bookmark
  const handleToggleBookmark = (candId: string) => {
    setBookmarkedCandidates((prev) => ({
      ...prev,
      [candId]: !prev[candId],
    }));
  };

  // Multi-Select Handling
  const handleSelectAll = () => {
    if (selectedCandidateIds.length === candidates.length) {
      setSelectedCandidateIds([]);
    } else {
      setSelectedCandidateIds(candidates.map((c) => c.id));
    }
  };

  const handleToggleSelectOne = (id: string) => {
    setSelectedCandidateIds((prev) =>
      prev.includes(id) ? prev.filter((i) => i !== id) : [...prev, id]
    );
  };

  // Format INR Lacs
  const formatSalary = (val?: number | string | null) => {
    if (!val) return '00';
    const num = Number(val);
    if (isNaN(num) || num <= 0) return '00';
    if (num >= 100000) {
      return `₹${(num / 100000).toFixed(1)} Lacs`;
    }
    return `₹${num.toLocaleString()}`;
  };

  return (
    <DashboardLayout role="EMPLOYER">
      <div className="space-y-5 max-w-[1500px] mx-auto pb-16">

        {/* ========================================================= */}
        {/* TOP BAR / RESDEX BRANDED HEADER */}
        {/* ========================================================= */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 p-5 rounded-2xl border theme-border theme-surface shadow-sm bg-gradient-to-r from-indigo-50/50 via-slate-50/50 to-purple-50/50 dark:from-indigo-950/20 dark:via-slate-900/50 dark:to-purple-950/20">
          <div>
            {/* <div className="flex items-center space-x-2">
              <span className="px-2.5 py-1 rounded-full text-[10px] font-black uppercase tracking-wider bg-indigo-600 text-white shadow-sm flex items-center gap-1">
                <Sparkles className="w-3 h-3 text-amber-300" /> CamzyJobs Talent Search
              </span>
              <span className="text-xs font-bold theme-muted">Resume Sourcing & Candidate Database</span>
            </div> */}
            <h1 className="text-2xl font-black theme-text tracking-tight mt-1 flex items-center gap-2">
              <Search className="w-6 h-6 text-indigo-600 dark:text-indigo-400" />
              Talent Sourcing & Candidate Search Engine
            </h1>
            <p className="text-xs theme-muted mt-0.5">
              {/* Source from over <strong>11,750+ verified resumes</strong>.  */}
              Search by skills, designations, notice periods, locations, and Boolean expressions.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {subscription?.quotas?.resumeDownloads && (
              <Link
                href="/employer/billing"
                className="px-3 py-2 rounded-xl bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border border-emerald-500/20 text-xs font-extrabold flex items-center gap-1.5 shadow-sm hover:bg-emerald-500/15"
                title="Each View Contact, View Profile, or Download CV deducts 1 credit"
              >
                <Download className="w-3.5 h-3.5" />
                <span>
                  Resume DB Quota: {subscription.quotas.resumeDownloads.remaining} / {subscription.quotas.resumeDownloads.limit} left
                </span>
              </Link>
            )}
            {subscription?.quotas?.candidateInvites && (
              <Link
                href="/employer/billing"
                className="px-3 py-2 rounded-xl bg-indigo-500/10 text-indigo-700 dark:text-indigo-300 border border-indigo-500/20 text-xs font-extrabold flex items-center gap-1.5 shadow-sm hover:bg-indigo-500/15"
              >
                <Send className="w-3.5 h-3.5" />
                <span>
                  Invites: {subscription.quotas.candidateInvites.remaining} / {subscription.quotas.candidateInvites.limit} left
                </span>
              </Link>
            )}
            <button
              type="button"
              onClick={() => setShowSavedSearchesModal(true)}
              className="px-3.5 py-2 rounded-xl border theme-border theme-text hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer shadow-sm"
            >
              <Bookmark className="w-3.5 h-3.5 text-indigo-500" />
              <span>Saved Searches ({savedSearches.length})</span>
            </button>
          </div>
        </div>

        {quotaAlert && (
          <div className="p-3.5 rounded-2xl bg-rose-500/10 border border-rose-500/30 text-rose-700 dark:text-rose-300 text-xs font-bold flex flex-wrap items-center justify-between gap-3">
            <span>{quotaAlert}</span>
            <div className="flex items-center gap-3">
              <Link href="/employer/billing" className="underline font-black">
                Upgrade Plan / Buy Add-on →
              </Link>
              <button
                type="button"
                onClick={() => setQuotaAlert(null)}
                className="p-1 rounded-lg hover:bg-rose-500/20 cursor-pointer"
                aria-label="Dismiss quota alert"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        )}

        {/* ========================================================= */}
        {/* CAMZYJOBS TALENT SEARCH BUILDER FORM */}
        {/* ========================================================= */}
        <form onSubmit={handleApplySearch} className="theme-surface border theme-border rounded-2xl p-5 shadow-sm space-y-4">

          {/* Top Row: Search Mode Selector & Boolean Switch */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-3 border-b theme-border gap-3">
            <div className="flex items-center space-x-4">
              <button
                type="button"
                onClick={() => {
                  setSearchMode('standard');
                  setIsBooleanOn(false);
                }}
                className={`text-xs font-black pb-1 border-b-2 transition-all flex items-center gap-1.5 cursor-pointer ${searchMode === 'standard'
                  ? 'border-indigo-600 text-indigo-600 dark:text-indigo-400'
                  : 'border-transparent theme-muted hover:theme-text'
                  }`}
              >
                <Search className="w-3.5 h-3.5" />
                <span>Search Candidates</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setSearchMode('boolean');
                  setIsBooleanOn(true);
                }}
                className={`text-xs font-black pb-1 border-b-2 transition-all flex items-center gap-1.5 cursor-pointer ${searchMode === 'boolean'
                  ? 'border-indigo-600 text-indigo-600 dark:text-indigo-400'
                  : 'border-transparent theme-muted hover:theme-text'
                  }`}
              >
                <SlidersHorizontal className="w-3.5 h-3.5" />
                <span>Advanced Boolean Search (AND / OR / NOT)</span>
              </button>
            </div>

            <div className="flex items-center space-x-3 text-xs">
              <label className="flex items-center space-x-1.5 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={isBooleanOn}
                  onChange={(e) => {
                    setIsBooleanOn(e.target.checked);
                    if (e.target.checked) setSearchMode('boolean');
                    else setSearchMode('standard');
                  }}
                  className="rounded text-indigo-600 focus:ring-indigo-500"
                />
                <span className="font-bold theme-text">Boolean Mode</span>
              </label>

              <label className="flex items-center space-x-1.5 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={isMandatoryKeywords}
                  onChange={(e) => setIsMandatoryKeywords(e.target.checked)}
                  className="rounded text-indigo-600 focus:ring-indigo-500"
                />
                <span className="font-bold theme-text">Mark all keywords as mandatory</span>
              </label>

              <select
                value={searchInOption}
                onChange={(e: any) => setSearchInOption(e.target.value)}
                className="px-2.5 py-1 rounded-lg border theme-border theme-surface text-xs theme-text font-bold focus:outline-none"
              >
                <option value="all">Search in Entire Resume</option>
                <option value="skills">Search in Key Skills Only</option>
                <option value="title">Search in Headline & Title</option>
              </select>
            </div>
          </div>

          {/* Core Keywords Input Box */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <label className="text-xs font-black uppercase tracking-wider theme-text flex items-center gap-1.5">
                <Tag className="w-3.5 h-3.5 text-indigo-500" />
                <span>Keywords / IT Skills / Role</span>
                <span className="text-rose-500">*</span>
              </label>
              {isBooleanOn && (
                <span className="text-[11px] text-indigo-600 dark:text-indigo-400 font-semibold">
                  Supports boolean logic: (Java AND Spring Boot) OR (Python AND Django) NOT Intern
                </span>
              )}
            </div>

            {isBooleanOn ? (
              <div className="relative">
                <Search className="absolute left-3.5 top-3.5 w-4 h-4 theme-muted" />
                <input
                  type="text"
                  placeholder="e.g. (Java AND Spring Boot) AND (Microservices OR Docker) NOT Fresher"
                  value={keywordQuery}
                  onChange={(e) => setKeywordQuery(e.target.value)}
                  className="w-full pl-10 pr-28 py-3 rounded-xl border theme-border theme-surface theme-text text-xs font-mono focus:outline-none focus:ring-2 focus:ring-indigo-500 shadow-inner"
                />
                {keywordQuery && (
                  <button
                    type="button"
                    onClick={() => setKeywordQuery('')}
                    className="absolute right-3 top-3 text-[11px] font-bold text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
                  >
                    Clear all
                  </button>
                )}
              </div>
            ) : (
              <MultiSkillSearchInput
                selectedSkills={selectedSkills}
                onChangeSkills={setSelectedSkills}
                inputValue={keywordQuery}
                onChangeInput={setKeywordQuery}
                placeholder="Click to pick skills from skillset or type keywords (Java, React, Python...)"
                maxSkills={15}
                onSearch={() => fetchCandidates(1)}
              />
            )}
          </div>

          {/* Quick Filter Inputs: Experience, Location */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs pt-1">

            {/* Total Experience */}
            <div className="space-y-1">
              <label className="block font-bold theme-text flex items-center gap-1">
                <Briefcase className="w-3.5 h-3.5 text-indigo-500" />
                <span>Experience (Years)</span>
              </label>
              <div className="flex items-center space-x-1.5">
                <select
                  value={minExp}
                  onChange={(e) => setMinExp(e.target.value)}
                  className="w-full px-2.5 py-2 rounded-xl border theme-border theme-surface theme-text focus:outline-none font-bold"
                >
                  <option value="">Min Exp</option>
                  <option value="0">0 Yrs (Fresher)</option>
                  <option value="1">1 Yr</option>
                  <option value="2">2 Yrs</option>
                  <option value="3">3 Yrs</option>
                  <option value="5">5 Yrs</option>
                  <option value="8">8 Yrs</option>
                  <option value="10">10+ Yrs</option>
                  <option value="15">15+ Yrs</option>
                </select>
                <span className="theme-muted font-bold">to</span>
                <select
                  value={maxExp}
                  onChange={(e) => setMaxExp(e.target.value)}
                  className="w-full px-2.5 py-2 rounded-xl border theme-border theme-surface theme-text focus:outline-none font-bold"
                >
                  <option value="">Max Exp</option>
                  <option value="2">2 Yrs</option>
                  <option value="4">4 Yrs</option>
                  <option value="6">6 Yrs</option>
                  <option value="8">8 Yrs</option>
                  <option value="10">10 Yrs</option>
                  <option value="15">15 Yrs</option>
                  <option value="25">25+ Yrs</option>
                </select>
              </div>
            </div>

            {/* Current & Preferred Location */}
            <div className="space-y-1">
              <label className="block font-bold theme-text flex items-center gap-1">
                <MapPin className="w-3.5 h-3.5 text-indigo-500" />
                <span>Candidate City / Location</span>
              </label>
              <LocationSearchDropdown
                value=""
                onChange={(val, details) => {
                  const picked = (details?.city || val || '').trim();
                  if (!picked) return;
                  const existing = locationQuery.split(',').map((s) => s.trim()).filter(Boolean);
                  if (!existing.some((e) => e.toLowerCase() === picked.toLowerCase())) {
                    setLocationQuery([...existing, picked].join(', '));
                  }
                }}
                placeholder="Add city, state, or country..."
              />
              {locationQuery.trim() && (
                <div className="flex flex-wrap gap-1.5 pt-1">
                  {locationQuery.split(',').map((s) => s.trim()).filter(Boolean).map((locItem) => (
                    <span
                      key={locItem}
                      className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 border border-indigo-500/20 text-[11px] font-bold"
                    >
                      {locItem}
                      <button
                        type="button"
                        onClick={() => {
                          const next = locationQuery.split(',').map((s) => s.trim()).filter((s) => s && s !== locItem);
                          setLocationQuery(next.join(', '));
                        }}
                        className="hover:text-rose-500 cursor-pointer"
                      >
                        ×
                      </button>
                    </span>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Notice Period Chips Row (Resdex 1-click selectable chips as seen in Image 2) */}
          <div className="space-y-1.5 pt-1">
            <span className="text-[11px] font-black uppercase tracking-wider theme-text block">
              Notice Period / Availability to Join
            </span>
            <div className="flex flex-wrap gap-1.5">
              {[
                { label: 'Any', val: 'Any' },
                { label: '0-15 Days (Immediate)', val: 'Immediate' },
                { label: '1 Month (30 Days)', val: '30 Days' },
                { label: '2 Months (60 Days)', val: '60 Days' },
                { label: '3 Months (90 Days)', val: '90 Days' },
                { label: 'Currently Serving Notice', val: 'serving' },
              ].map((chip) => {
                const selectedList = noticePeriodFilter === 'Any' ? [] : noticePeriodFilter.split(',').map((s) => s.trim()).filter(Boolean);
                const isSelected = chip.val === 'Any' ? noticePeriodFilter === 'Any' : selectedList.includes(chip.val);
                const toggleChip = () => {
                  if (chip.val === 'Any') {
                    setNoticePeriodFilter('Any');
                    return;
                  }
                  const next = isSelected
                    ? selectedList.filter((v) => v !== chip.val)
                    : [...selectedList, chip.val];
                  setNoticePeriodFilter(next.length > 0 ? next.join(', ') : 'Any');
                };
                return (
                <button
                  type="button"
                  key={chip.val}
                  onClick={toggleChip}
                  className={`px-3 py-1.5 rounded-full text-xs font-bold transition-all cursor-pointer border ${isSelected
                    ? 'bg-indigo-600 text-white border-indigo-600 shadow-sm'
                    : 'theme-surface border-slate-200 dark:border-slate-800 theme-text hover:bg-slate-100 dark:hover:bg-slate-800'
                    }`}
                >
                  {chip.label}
                </button>
                );
              })}
            </div>
          </div>

          {/* Collapsible More Criteria (Salary, Candidate Active In, Company, Designation, Exclude Keywords) */}
          {showAdvancedFilters && (
            <div className="p-4 rounded-xl border theme-border bg-slate-50/50 dark:bg-slate-900/40 space-y-4 text-xs animate-in fade-in duration-200">
              <div className="flex items-center justify-between pb-2 border-b theme-border">
                <span className="text-[11px] font-black uppercase tracking-wider theme-text flex items-center gap-1.5">
                  <SlidersHorizontal className="w-3.5 h-3.5 text-indigo-500" /> More Criteria & Additional Filters
                </span>
                {(minSalaryLacs || maxSalaryLacs || activeInFilter !== 'all' || companyFilter || designationFilter || excludeKeywords) && (
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 border border-indigo-500/20">
                    Additional criteria active
                  </span>
                )}
              </div>

              {/* Row 1: Salary / CTC Range & Candidate Active In */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {/* Annual CTC / Salary Range in Lacs */}
                <div className="space-y-1">
                  <label className="block font-bold theme-text flex items-center gap-1">
                    <IndianRupee className="w-3.5 h-3.5 text-indigo-500" />
                    <span>Salary / CTC Range (₹ Lacs)</span>
                  </label>
                  <div className="flex items-center space-x-1.5">
                    <input
                      type="number"
                      placeholder="Min (e.g. 6)"
                      value={minSalaryLacs}
                      onChange={(e) => setMinSalaryLacs(e.target.value)}
                      className="w-full px-2.5 py-2 rounded-xl border theme-border theme-surface theme-text focus:outline-none font-mono"
                    />
                    <span className="theme-muted font-bold">to</span>
                    <input
                      type="number"
                      placeholder="Max (e.g. 25)"
                      value={maxSalaryLacs}
                      onChange={(e) => setMaxSalaryLacs(e.target.value)}
                      className="w-full px-2.5 py-2 rounded-xl border theme-border theme-surface theme-text focus:outline-none font-mono"
                    />
                  </div>
                </div>

                {/* Candidate Active In Dropdown */}
                <div className="space-y-1">
                  <label className="block font-bold theme-text flex items-center gap-1">
                    <Clock className="w-3.5 h-3.5 text-indigo-500" />
                    <span>Candidate Active In</span>
                  </label>
                  <select
                    value={activeInFilter}
                    onChange={(e) => setActiveInFilter(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border theme-border theme-surface theme-text focus:outline-none font-bold"
                  >
                    <option value="all">All Candidates (Anytime)</option>
                    <option value="15d">Active in last 15 days</option>
                    <option value="30d">Active in last 30 days</option>
                    <option value="3m">Active in last 3 months</option>
                    <option value="6m">Active in last 6 months</option>
                    <option value="1y">Active in last 1 year</option>
                  </select>
                </div>
              </div>

              {/* Row 2: Company, Designation, Exclude Keywords */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-1">
                <div className="space-y-1">
                  <label className="font-bold theme-text flex items-center gap-1">
                    <Building2 className="w-3.5 h-3.5 text-indigo-500" />
                    <span>Current / Previous Company</span>
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. TCS, Infosys, Capgemini, Google"
                    value={companyFilter}
                    onChange={(e) => setCompanyFilter(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border theme-border theme-surface theme-text focus:outline-none"
                  />
                </div>

                <div className="space-y-1">
                  <label className="font-bold theme-text flex items-center gap-1">
                    <User className="w-3.5 h-3.5 text-indigo-500" />
                    <span>Candidate Designation</span>
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. Lead Developer, Solution Architect"
                    value={designationFilter}
                    onChange={(e) => setDesignationFilter(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border theme-border theme-surface theme-text focus:outline-none"
                  />
                </div>

                <div className="space-y-1">
                  <label className="font-bold theme-text flex items-center gap-1">
                    <EyeOff className="w-3.5 h-3.5 text-rose-500" />
                    <span>Exclude Keywords</span>
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. Intern, Trainee, Support"
                    value={excludeKeywords}
                    onChange={(e) => setExcludeKeywords(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border theme-border theme-surface theme-text focus:outline-none"
                  />
                </div>
              </div>
            </div>
          )}

          {/* Search Form Bottom Actions Bar */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-3 border-t theme-border">
            <div className="flex items-center space-x-2">
              <button
                type="button"
                onClick={() => setShowAdvancedFilters(!showAdvancedFilters)}
                className="text-xs font-bold text-indigo-600 dark:text-indigo-400 hover:underline flex items-center gap-1 cursor-pointer"
              >
                {showAdvancedFilters ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
                <span>
                  {showAdvancedFilters
                    ? 'Fewer Criteria'
                    : '+ More Criteria (Salary, Active In, Company, Designation, Exclude)'}
                </span>
                {(minSalaryLacs || maxSalaryLacs || activeInFilter !== 'all' || companyFilter || designationFilter || excludeKeywords) && (
                  <span className="w-2 h-2 rounded-full bg-indigo-600 animate-pulse ml-0.5" />
                )}
              </button>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleResetFilters}
                className="px-4 py-2.5 rounded-xl border theme-border font-bold text-xs theme-text hover:bg-slate-100 dark:hover:bg-slate-800 transition-all flex items-center gap-1.5 cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Reset Filters</span>
              </button>

              <button
                type="button"
                onClick={handleSaveSearch}
                className="px-4 py-2.5 rounded-xl border border-indigo-500/30 text-indigo-600 dark:text-indigo-400 hover:bg-indigo-50 dark:hover:bg-indigo-950/40 font-bold text-xs transition-all flex items-center gap-1.5 cursor-pointer"
                title="Save current search criteria for 1-click re-running"
              >
                <Bookmark className="w-3.5 h-3.5" />
                <span>Save Search</span>
              </button>

              <button
                type="submit"
                disabled={isLoading}
                className="px-6 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-extrabold text-xs shadow-md shadow-indigo-600/20 transition-all flex items-center gap-1.5 cursor-pointer"
              >
                {isLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Search className="w-4 h-4" />}
                <span>Search Candidates</span>
              </button>
            </div>
          </div>
        </form>

        {/* Quick Recent Search Presets Bar */}
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <span className="text-slate-400 font-bold flex items-center gap-1">
            <Clock className="w-3.5 h-3.5" /> Popular Searches:
          </span>
          {RECENT_SEARCHES.map((preset, idx) => (
            <button
              key={idx}
              type="button"
              onClick={() => handleQuickSearchClick(preset)}
              className="px-3 py-1 rounded-lg border theme-border theme-surface theme-text text-[11px] font-semibold hover:border-indigo-500 hover:text-indigo-600 transition-all cursor-pointer"
            >
              {preset.label}
            </button>
          ))}
        </div>

        {/* ========================================================= */}
        {/* RESULTS SUMMARY & TOOLBAR (Only shown after search) */}
        {/* ========================================================= */}
        {hasSearched && (
          <div className="theme-surface border theme-border rounded-2xl p-4 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-3 animate-in fade-in duration-200">

            {/* AI Found Stats Banner */}
            {/* <div className="flex items-center space-x-3">
              <div className="p-2.5 rounded-xl bg-indigo-600 text-white font-black">
                <User className="w-5 h-5" />
              </div>
              <div>
                <div className="text-xs font-black theme-text flex items-center gap-2">
                  <span>{isLoading ? 'Searching database...' : `Found ${totalCount.toLocaleString()} Candidates`}</span>
                  {keywordQuery && (
                    <span className="text-indigo-600 dark:text-indigo-400 font-bold truncate max-w-xs">
                      for &ldquo;{keywordQuery}&rdquo;
                    </span>
                  )}
                </div>
                <p className="text-[11px] theme-muted">
                  Displaying page {currentPage} of {totalPages} ({candidates.length} profiles loaded)
                </p>
              </div>
            </div> */}

            {/* Toolbar Right Controls: Sort, Multi-Select Info, View Switcher */}
            <div className="flex flex-wrap items-center gap-3 text-xs">
              {/* Multi-Select Select All */}
              <button
                type="button"
                onClick={handleSelectAll}
                className="flex items-center space-x-1.5 px-3 py-1.5 rounded-lg border theme-border font-bold theme-text hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                {selectedCandidateIds.length === candidates.length && candidates.length > 0 ? (
                  <CheckSquare className="w-4 h-4 text-indigo-600" />
                ) : (
                  <Square className="w-4 h-4 text-slate-400" />
                )}
                <span>Select All ({selectedCandidateIds.length})</span>
              </button>

              {/* Sort Dropdown */}
              <div className="flex items-center space-x-1.5">
                <span className="theme-muted font-bold text-[11px]">Sort:</span>
                <select
                  value={sortBy}
                  onChange={(e) => setSortBy(e.target.value)}
                  className="px-2.5 py-1.5 rounded-xl border theme-border theme-surface theme-text font-bold text-xs focus:outline-none"
                >
                  <option value="relevance">Relevance</option>
                  <option value="exp_desc">Experience: High to Low</option>
                  <option value="exp_asc">Experience: Low to High</option>
                  <option value="active">Recently Active</option>
                  <option value="salary_asc">Salary: Low to High</option>
                  <option value="salary_desc">Salary: High to Low</option>
                </select>
              </div>

              {/* Layout Toggle (Card vs Compact) */}
              <div className="border theme-border rounded-xl p-0.5 flex items-center">
                <button
                  type="button"
                  onClick={() => setViewLayout('card')}
                  className={`px-2.5 py-1 rounded-lg font-bold text-[11px] transition-all cursor-pointer ${viewLayout === 'card' ? 'bg-indigo-600 text-white' : 'theme-muted hover:theme-text'
                    }`}
                  title="Wide Card View"
                >
                  Card View
                </button>
                <button
                  type="button"
                  onClick={() => setViewLayout('compact')}
                  className={`px-2.5 py-1 rounded-lg font-bold text-[11px] transition-all cursor-pointer ${viewLayout === 'compact' ? 'bg-indigo-600 text-white' : 'theme-muted hover:theme-text'
                    }`}
                  title="Compact View"
                >
                  Compact
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Bulk Action Bar (When Candidates are Selected) */}
        {selectedCandidateIds.length > 0 && (
          <div className="p-3 rounded-xl bg-indigo-600 text-white shadow-lg flex items-center justify-between gap-3 text-xs animate-in slide-in-from-top-2 duration-200">
            <span className="font-extrabold flex items-center gap-1.5">
              <CheckSquare className="w-4 h-4" /> {selectedCandidateIds.length} candidate(s) selected
            </span>
            <div className="flex items-center space-x-2">
              <button
                type="button"
                onClick={() => {
                  const selectedList = candidates.filter((c) => selectedCandidateIds.includes(c.id));
                  handleOpenInviteModal(selectedList);
                }}
                className="px-3.5 py-1.5 rounded-lg bg-white/20 hover:bg-white/30 text-white font-bold transition-all cursor-pointer flex items-center gap-1.5 shadow-sm"
              >
                <Send className="w-3.5 h-3.5" /> Send NVite / Invite Email
              </button>
              <button
                type="button"
                onClick={() => alert(`Adding ${selectedCandidateIds.length} candidates to recruiting pipeline`)}
                className="px-3 py-1.5 rounded-lg bg-white text-indigo-700 font-bold hover:bg-slate-100 transition-all cursor-pointer flex items-center gap-1"
              >
                <BookmarkCheck className="w-3.5 h-3.5" /> Add to Pipeline
              </button>
            </div>
          </div>
        )}

        {/* ========================================================= */}
        {/* CANDIDATE CARDS (CAMZYJOBS TALENT SEARCH LAYOUT) */}
        {/* ========================================================= */}
        {isLoading ? (
          <div className="py-24 text-center space-y-3">
            <Loader2 className="w-9 h-9 animate-spin text-indigo-600 mx-auto" />
            <p className="text-xs font-bold theme-muted">Searching through verified candidate resumes...</p>
          </div>
        ) : !hasSearched ? (
          <div className="py-20 theme-surface border theme-border rounded-2xl text-center space-y-4 p-8 animate-in fade-in duration-200">
            <div className="w-16 h-16 rounded-2xl bg-indigo-500/10 text-indigo-600 flex items-center justify-center mx-auto shadow-sm">
              <Search className="w-8 h-8" />
            </div>
            <div className="space-y-1.5 max-w-md mx-auto">
              <h3 className="text-lg font-black theme-text">Search India&apos;s Verified Talent Network</h3>
              <p className="text-xs theme-muted">
                Enter target keywords, job designations, experience range, or preferred locations above and click <span className="font-extrabold text-indigo-600 dark:text-indigo-400">&ldquo;Search Candidates&rdquo;</span> to load profiles.
              </p>
            </div>
            {/* Quick 1-click popular search tags */}
            <div className="pt-2">
              <span className="text-[11px] font-bold theme-muted block mb-2">Or click a popular search preset:</span>
              <div className="flex flex-wrap items-center justify-center gap-2">
                {RECENT_SEARCHES.map((preset) => (
                  <button
                    key={preset.label}
                    type="button"
                    onClick={() => handleQuickSearchClick(preset)}
                    className="px-3.5 py-1.5 rounded-xl border theme-border theme-surface hover:border-indigo-500 text-xs font-bold theme-text hover:text-indigo-600 transition-all cursor-pointer shadow-sm"
                  >
                    {preset.label}
                  </button>
                ))}
              </div>
            </div>
          </div>
        ) : candidates.length === 0 ? (
          <div className="py-20 theme-surface border theme-border rounded-2xl text-center space-y-4 p-8">
            <div className="w-14 h-14 rounded-2xl bg-indigo-500/10 text-indigo-500 flex items-center justify-center mx-auto">
              <User className="w-7 h-7" />
            </div>
            <h3 className="text-base font-black theme-text">No Candidates Found</h3>
            <p className="text-xs theme-muted max-w-md mx-auto">
              We couldn&apos;t find candidates matching your specific criteria. Try loosening your keywords, widening your experience range, or removing notice period filters.
            </p>
            <button
              type="button"
              onClick={handleResetFilters}
              className="px-5 py-2.5 rounded-xl bg-indigo-600 text-white font-bold text-xs hover:bg-indigo-700 transition-all cursor-pointer"
            >
              Reset All Filters
            </button>
          </div>
        ) : (
          <div className="space-y-4">
            {candidates.map((cand) => {
              const isSelected = selectedCandidateIds.includes(cand.id);
              const isContactRevealed = revealedContacts[cand.id];
              const isBookmarked = bookmarkedCandidates[cand.id];
              const unlockInfo = unlockedMap[cand.id];
              const currentExp = cand.experience?.[0] || null;
              const prevExp = cand.experience?.[1] || null;
              const edu = cand.education?.[0] || null;
              const allSkills = getCandidateSkills(cand);
              const isSkillsExpanded = !!expandedSkillsMap[cand.id];
              const visibleSkills = isSkillsExpanded ? allSkills : allSkills.slice(0, 10);

              return (
                <div
                  key={cand.id}
                  className={`border rounded-xl p-6 shadow-sm hover:shadow transition-all space-y-4 relative ${isSelected ? 'border-indigo-600 ring-2 ring-indigo-500/20 bg-indigo-50/10' : 'theme-border theme-surface'
                    }`}
                >
                  {/* Card Main Grid: Left Candidate details & Skills + Right Resdex Box & Metrics (50/50 balance) */}
                  <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 xl:gap-8">

                    {/* LEFT 6 COLS (50%): CANDIDATE IDENTITY, LOCATION, EDUCATION, SKILLS */}
                    <div className="lg:col-span-6 space-y-4">

                      {/* Name, Designation, Company */}
                      <div className="flex items-start gap-3.5">
                        <input
                          type="checkbox"
                          checked={isSelected}
                          onChange={() => handleToggleSelectOne(cand.id)}
                          className="mt-1 h-4 w-4 rounded text-indigo-600 focus:ring-indigo-500 cursor-pointer border-slate-300"
                        />

                        {/* Avatar */}
                        <div className="w-12 h-12 rounded-lg bg-indigo-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 flex items-center justify-center flex-shrink-0 text-indigo-600 font-bold text-lg shadow-sm overflow-hidden">
                          {cand.user?.avatarUrl ? (
                            <img src={cand.user.avatarUrl} alt="" className="w-full h-full object-cover rounded-lg" />
                          ) : (
                            <User className="w-6 h-6 text-indigo-500" />
                          )}
                        </div>

                        {/* Identity Column */}
                        <div className="flex-1 min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <h3
                              onClick={() => handleViewProfileInNewTab(cand)}
                              className="text-base font-bold text-indigo-700 dark:text-indigo-400 hover:underline cursor-pointer transition-colors leading-snug inline-flex items-center gap-1.5"
                              title={
                                unlockInfo
                                  ? `Unlocked for ${unlockInfo.daysRemaining} more day(s) — 0 credit`
                                  : 'Open candidate profile in new tab (-1 Resume DB credit, unlocks for 30 days)'
                              }
                            >
                              <span>{cand.user ? `${cand.user.firstName} ${cand.user.lastName}` : 'Ravi Prakash'}</span>
                              <ExternalLink className="w-3.5 h-3.5 opacity-60" />
                            </h3>
                            {unlockInfo && (
                              <span
                                className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border border-emerald-500/20"
                                title="Already unlocked within 30 days: View Profile, View Contact & Download CV will not deduct extra credits"
                              >
                                <CheckCircle2 className="w-3 h-3" />
                                Unlocked ({unlockInfo.daysRemaining}d left)
                              </span>
                            )}
                          </div>

                          {/* Designation */}
                          <div className="text-xs font-black uppercase tracking-wider text-slate-800 dark:text-slate-100 mt-1">
                            {(currentExp?.designation || cand.currentTitle || cand.headline || 'SOFTWARE ENGINEER').toUpperCase()}
                          </div>

                          {/* Current Company */}
                          <div className="text-xs font-medium text-slate-700 dark:text-slate-300 mt-0.5">
                            {currentExp?.companyName || currentExp?.company || (cand as any).currentCompany || 'Company not specified'}
                          </div>
                        </div>
                      </div>

                      {/* Details Table: Job location, Pf. location, Education, Skills */}
                      <div className="space-y-2.5 text-xs text-slate-700 dark:text-slate-300 pl-7 sm:pl-9 pt-0.5">
                        {/* Job Location */}
                        <div className="flex items-baseline">
                          <span className="w-24 sm:w-28 flex-shrink-0 text-slate-500 dark:text-slate-400 font-medium">Job location:</span>
                          <span className="font-semibold text-slate-800 dark:text-slate-200">
                            {cand.preferredLocations && cand.preferredLocations[0]
                              ? cand.preferredLocations[0]
                              : 'Not specified'}
                          </span>
                        </div>

                        {/* Preferred Location */}
                        <div className="flex items-baseline">
                          <span className="w-24 sm:w-28 flex-shrink-0 text-slate-500 dark:text-slate-400 font-medium">Pf. location:</span>
                          <span className="text-slate-700 dark:text-slate-300 font-medium">
                            {cand.preferredLocations && cand.preferredLocations.length > 0
                              ? cand.preferredLocations.join(', ')
                              : 'Not specified'}
                          </span>
                        </div>

                        {/* Education */}
                        <div className="flex items-baseline">
                          <span className="w-24 sm:w-28 flex-shrink-0 text-slate-500 dark:text-slate-400 font-medium">Education:</span>
                          <span className="text-slate-700 dark:text-slate-300 font-medium truncate">
                            {edu?.degree || edu?.degree_title
                              ? `${edu.degree || edu.degree_title}${edu.institution ? ` (${edu.institution})` : ''}`
                              : 'Not specified'}
                          </span>
                        </div>

                        {/* Skills Pill Tags */}
                        <div className="flex items-start pt-1">
                          <span className="w-24 sm:w-28 flex-shrink-0 text-slate-500 dark:text-slate-400 font-medium pt-1">Skills:</span>
                          <div className="flex-1 flex flex-wrap gap-1.5 items-center">
                            {visibleSkills.length === 0 ? (
                              <span className="text-slate-400 italic pt-1">No skills listed</span>
                            ) : (
                              visibleSkills.map((sk: string, idx: number) => {
                                const lower = sk.toLowerCase();
                                const isMatched =
                                  selectedSkills.some((sel) => sel.toLowerCase() === lower || lower.includes(sel.toLowerCase())) ||
                                  (keywordQuery && keywordQuery.toLowerCase().includes(lower));
                                return (
                                  <span
                                    key={idx}
                                    className={`px-2 py-0.5 rounded text-[11px] font-medium tracking-wide uppercase border transition-colors ${isMatched
                                      ? 'bg-amber-100 text-amber-800 border-amber-300 font-bold'
                                      : 'bg-[#f1f3f5] dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700'
                                      }`}
                                  >
                                    {sk}
                                  </span>
                                );
                              })
                            )}
                            {allSkills.length > 10 && (
                              <button
                                type="button"
                                onClick={() => toggleSkillExpand(cand.id)}
                                className="text-indigo-600 dark:text-indigo-400 text-xs font-semibold hover:underline cursor-pointer ml-1"
                              >
                                {isSkillsExpanded ? 'View less' : 'View more'}
                              </button>
                            )}
                          </div>
                        </div>
                      </div>
                    </div>

                    {/* RIGHT 6 COLS (50%): SHADED SUMMARY BOX, STATS STRIP & METADATA */}
                    <div className="lg:col-span-6 flex flex-col justify-between space-y-4">

                      {/* Grey Shaded Summary & Metrics Box */}
                      <div className="rounded-xl bg-[#f4f6f8] dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 p-4 space-y-3 shadow-none">
                        {/* Summary Quote Text */}
                        <p className="text-[11px] leading-relaxed text-slate-600 dark:text-slate-300 line-clamp-4">
                          {cand.summary || currentExp?.rolesAndResponsibilities || `I have ${cand.experienceYears || 10} Years of experience in Software Development and Support started, make a list of your professional accomplishments. Look for keywords and consistent themes. Rank the themes in accordance to your strengths and the requirements of the job. Then draft your summary and revise until it resonates with you.`}
                        </p>

                        {/* Divider */}
                        <div className="border-t border-slate-300 dark:border-slate-700" />

                        {/* 3 Columns Metrics */}
                        <div className="grid grid-cols-3 gap-2 text-center divide-x divide-slate-200 dark:divide-slate-700">
                          <div className="px-1">
                            <div className="text-[11px] text-slate-500 dark:text-slate-400">Total experience</div>
                            <div className="text-xs font-bold text-slate-900 dark:text-slate-100 mt-0.5">
                              {cand.experienceYears ? `${cand.experienceYears} Year` : '10 Year'}
                            </div>
                          </div>
                          <div className="px-1">
                            <div className="text-[11px] text-slate-500 dark:text-slate-400">CTC Annually</div>
                            <div className="text-xs font-bold text-slate-900 dark:text-slate-100 mt-0.5">
                              ₹{cand.expectedSalary
                                ? Number(cand.expectedSalary).toLocaleString('en-IN')
                                : (cand.currentSalary && Number(cand.currentSalary) > 0 ? Number(cand.currentSalary).toLocaleString('en-IN') : '00')}
                            </div>
                          </div>
                          <div className="px-1">
                            <div className="text-[11px] text-slate-500 dark:text-slate-400">Notice period</div>
                            <div className="text-xs font-bold text-slate-900 dark:text-slate-100 mt-0.5 flex items-center gap-1.5">
                              <span>{cand.noticePeriod || '1 Month'}</span>
                              {cand.resumeUrl && !cand.resumeUrl.includes('example.com') && (
                                <span
                                  title="CV / Resume Attached"
                                  className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 text-[10px] font-bold"
                                >
                                  <FileText className="w-3 h-3" /> CV
                                </span>
                              )}
                            </div>
                          </div>
                        </div>
                      </div>

                      {/* Attributes Grid: 2 per row across 2 rows */}
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-2 text-xs px-1">
                        <div className="flex items-baseline gap-2 min-w-0">
                          <span className="text-slate-500 dark:text-slate-400 font-medium shrink-0">Gender:</span>
                          <span className="text-slate-800 dark:text-slate-200 font-semibold truncate">
                            {cand.user?.gender || (cand as any).gender || 'Male'}
                          </span>
                        </div>
                        <div className="flex items-baseline gap-2 min-w-0">
                          <span className="text-slate-500 dark:text-slate-400 font-medium shrink-0">Nationality:</span>
                          <span className="text-slate-800 dark:text-slate-200 font-semibold truncate">
                            {cand.nationality || 'Indian'}
                          </span>
                        </div>
                        <div className="flex items-baseline gap-2 min-w-0">
                          <span className="text-slate-500 dark:text-slate-400 font-medium shrink-0">Current Industries:</span>
                          <span className="text-slate-700 dark:text-slate-300 font-medium truncate" title={cand.industry || 'IT Services & Consulting'}>
                            {cand.industry || 'IT Services & Consulting'}
                          </span>
                        </div>
                        <div className="flex items-baseline gap-2 min-w-0">
                          <span className="text-slate-500 dark:text-slate-400 font-medium shrink-0">Pf. role:</span>
                          <span className="text-slate-700 dark:text-slate-300 font-medium truncate" title={cand.currentTitle || cand.headline || 'Consultant'}>
                            {cand.currentTitle || cand.headline || 'Consultant'}
                          </span>
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Card Bottom Meta Bar: Active on, Updated & Actions */}
                  <div className="pt-3.5 border-t border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3 text-xs">
                    {/* Left: Active on & Updated timestamps */}
                    <div className="flex items-center gap-6">
                      <span className="flex items-center gap-1.5 font-medium text-slate-700 dark:text-slate-300">
                        <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 inline-block" />
                        <span>Active on: {formatCardDate(cand.user?.lastLoginAt || cand.updatedAt || cand.createdAt)}</span>
                      </span>

                      <span className="flex items-center gap-1.5 font-medium text-slate-700 dark:text-slate-300">
                        <Clock className="w-3.5 h-3.5 text-slate-400" />
                        <span>Updated: {formatCardDate(cand.updatedAt || cand.createdAt)}</span>
                      </span>
                    </div>

                    {/* Right: Actions */}
                    <div className="flex items-center gap-2.5">
                      {isContactRevealed && (
                        <div className="flex items-center gap-3 bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-300 dark:border-emerald-700 rounded px-2.5 py-1 text-xs text-emerald-800 dark:text-emerald-300 font-semibold animate-in fade-in">
                          <span className="flex items-center gap-1"><Mail className="w-3.5 h-3.5" /> {cand.user?.email || 'email@example.com'}</span>
                          <span className="flex items-center gap-1"><Phone className="w-3.5 h-3.5" /> {cand.user?.phoneNumber || '+91 98765 43210'}</span>
                        </div>
                      )}

                      {/* Bookmark */}
                      <button
                        type="button"
                        onClick={() => handleToggleBookmark(cand.id)}
                        className={`p-1.5 rounded border transition-colors ${isBookmarked
                          ? 'bg-amber-50 border-amber-300 text-amber-600'
                          : 'border-slate-200 dark:border-slate-700 text-slate-400 hover:text-slate-600'
                          }`}
                        title={isBookmarked ? 'Saved' : 'Save Candidate'}
                      >
                        {isBookmarked ? <BookmarkCheck className="w-4 h-4 text-amber-500" /> : <Bookmark className="w-4 h-4" />}
                      </button>

                      {/* View Profile (New Tab) */}
                      <button
                        type="button"
                        disabled={processingCandActionId === cand.id}
                        onClick={() => handleViewProfileInNewTab(cand)}
                        className="px-2.5 py-1.5 rounded text-xs text-slate-600 dark:text-slate-300 hover:text-indigo-600 font-medium flex items-center gap-1 border border-slate-200 dark:border-slate-700 hover:border-indigo-300 cursor-pointer disabled:opacity-50"
                        title={
                          unlockInfo
                            ? `Open full profile (${unlockInfo.daysRemaining}d left in 30-day unlock — no extra credit)`
                            : 'Open full profile in new tab (-1 Resume DB credit, unlocks for 30 days)'
                        }
                      >
                        <ExternalLink className="w-3.5 h-3.5" />
                        <span>View Profile</span>
                      </button>

                      {/* Download CV */}
                      <button
                        type="button"
                        disabled={processingCandActionId === cand.id}
                        onClick={() => handleDownloadResume(cand)}
                        className="px-2.5 py-1.5 rounded text-xs text-slate-600 dark:text-slate-300 hover:text-indigo-600 font-medium flex items-center gap-1 border border-slate-200 dark:border-slate-700 hover:border-indigo-300 cursor-pointer disabled:opacity-50"
                        title={
                          unlockInfo
                            ? `Download CV (${unlockInfo.daysRemaining}d left in 30-day unlock — no extra credit)`
                            : 'Download CV (-1 Resume DB credit, unlocks for 30 days)'
                        }
                      >
                        <Download className="w-3.5 h-3.5" />
                        <span>CV</span>
                      </button>

                      {/* View Contact Button */}
                      <button
                        type="button"
                        disabled={processingCandActionId === cand.id}
                        onClick={() => handleToggleRevealContact(cand.id)}
                        className="px-4 py-2 rounded border border-slate-300 dark:border-slate-700 hover:border-slate-400 theme-surface theme-text font-semibold text-xs transition-colors cursor-pointer disabled:opacity-50"
                        title={
                          isContactRevealed
                            ? 'Hide Contact'
                            : unlockInfo
                              ? `Reveal email & phone (${unlockInfo.daysRemaining}d left in 30-day unlock — no extra credit)`
                              : 'Reveal email & phone (-1 Resume DB credit, unlocks for 30 days)'
                        }
                      >
                        {isContactRevealed ? 'Hide Contact' : 'View Contact'}
                      </button>

                      {/* Invite Candidate Button */}
                      <button
                        type="button"
                        onClick={() => handleOpenInviteModal([cand])}
                        className="px-4 py-2 rounded bg-[#3b49df] hover:bg-[#2f3cb3] text-white font-semibold text-xs shadow-sm transition-colors cursor-pointer flex items-center gap-1.5"
                        title="Send Job Opening Invitation Email to Candidate"
                      >
                        <Send className="w-3 h-3" />
                        <span>Invite Candidate</span>
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}

            {/* Showing Pages and Pagination Controls */}
            <div className="pt-3 pb-2 flex flex-wrap items-center justify-between gap-4 text-xs font-medium text-slate-600 dark:text-slate-400 border-t theme-border">
              <div className="flex items-center gap-3">
                <span className="font-bold theme-text">
                  Showing Pages : {currentPage} - {totalPages} Total {totalCount.toLocaleString()}
                </span>
                <div className="flex items-center gap-1.5 text-[11px]">
                  <span>Per page:</span>
                  <select
                    value={pageSize}
                    onChange={(e) => {
                      const newSize = Number(e.target.value);
                      setPageSize(newSize);
                    }}
                    className="px-2 py-1 rounded-lg border theme-border theme-surface theme-text font-bold text-xs"
                  >
                    <option value={15}>15</option>
                    <option value={20}>20</option>
                    <option value={35}>35</option>
                    <option value={50}>50</option>
                  </select>
                </div>
              </div>

              {totalPages > 1 && (
                <div className="flex items-center space-x-1.5">
                  <button
                    type="button"
                    disabled={currentPage <= 1 || isLoading}
                    onClick={() => fetchCandidates(currentPage - 1)}
                    className="px-3 py-1.5 rounded-xl border theme-border theme-text hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-40 transition-all cursor-pointer font-bold"
                  >
                    &larr; Previous
                  </button>

                  <span className="px-3 py-1.5 rounded-xl bg-indigo-600 text-white font-extrabold text-xs">
                    Page {currentPage} of {totalPages}
                  </span>

                  <button
                    type="button"
                    disabled={currentPage >= totalPages || isLoading}
                    onClick={() => fetchCandidates(currentPage + 1)}
                    className="px-3 py-1.5 rounded-xl border theme-border theme-text hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-40 transition-all cursor-pointer font-bold"
                  >
                    Next &rarr;
                  </button>
                </div>
              )}
            </div>
          </div>
        )}

        {/* ========================================================= */}
        {/* RESDEX-STYLE CANDIDATE PROFILE SLIDEOUT DRAWER */}
        {/* ========================================================= */}
        {selectedCand && (
          <div className="fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-sm flex justify-end animate-fade-in">
            <div className="w-full max-w-4xl h-full theme-surface border-l theme-border shadow-2xl flex flex-col overflow-hidden animate-in slide-in-from-right duration-200">

              {/* Drawer Header Action Bar */}
              <div className="p-4 border-b theme-border flex items-center justify-between bg-slate-50/50 dark:bg-slate-900/50">
                <div className="flex items-center space-x-2">
                  <span className="px-2.5 py-1 rounded-full text-[10px] font-black uppercase tracking-wider bg-indigo-500/10 text-indigo-500 border border-indigo-500/20">
                    Candidate Profile Preview
                  </span>
                  <span className="text-xs font-bold theme-muted">CamzyJobs Standard Format</span>
                </div>

                <div className="flex items-center space-x-2">
                  <button
                    type="button"
                    onClick={() => handleOpenInviteModal([selectedCand])}
                    className="px-3 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-extrabold text-xs shadow-md transition-all flex items-center gap-1.5 cursor-pointer"
                  >
                    <Send className="w-3.5 h-3.5" />
                    <span>Invite Candidate</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => void handleDownloadResume(selectedCand)}
                    className="px-3 py-1.5 rounded-xl border border-indigo-500/30 text-indigo-600 dark:text-indigo-400 font-extrabold text-xs hover:bg-indigo-50 dark:hover:bg-indigo-950/40 transition-all flex items-center gap-1.5 cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>Download CV</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setSelectedCand(null)}
                    className="p-1.5 rounded-xl theme-muted hover:theme-text hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                  >
                    <X className="w-5 h-5" />
                  </button>
                </div>
              </div>

              {/* Drawer Body */}
              <div className="flex-1 overflow-y-auto p-6 space-y-6">

                {/* Candidate Banner Card */}
                <div className="p-5 rounded-2xl border theme-border bg-gradient-to-r from-indigo-50/40 to-slate-50 dark:from-indigo-950/20 dark:to-slate-900/40 space-y-4">
                  <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
                    <div className="flex items-center space-x-4">
                      <div className="w-16 h-16 rounded-2xl bg-indigo-600 text-white font-black text-2xl flex items-center justify-center shadow-lg border-2 border-indigo-400 overflow-hidden flex-shrink-0">
                        {selectedCand.user?.avatarUrl ? (
                          <img src={selectedCand.user.avatarUrl} alt="" className="w-full h-full object-cover" />
                        ) : (
                          <User className="w-8 h-8 text-white" />
                        )}
                      </div>
                      <div>
                        <div className="flex items-center gap-2">
                          <h2 className="text-xl font-black theme-text">
                            {selectedCand.user ? `${selectedCand.user.firstName} ${selectedCand.user.lastName}` : 'Candidate Profile'}
                          </h2>
                          <span className="px-2 py-0.5 rounded-md text-[10px] font-bold bg-emerald-500/10 text-emerald-600 border border-emerald-500/20">
                            Verified Profile
                          </span>
                        </div>
                        <p className="text-xs font-bold text-indigo-600 dark:text-indigo-400 mt-0.5">
                          {selectedCand.headline || selectedCand.currentTitle || 'Experienced Professional'}
                        </p>
                        <div className="flex flex-wrap items-center gap-3 text-xs theme-muted mt-2">
                          <span className="flex items-center gap-1">
                            <Mail className="w-3.5 h-3.5 text-indigo-500" />
                            <span>{selectedCand.user?.email || 'Candidate Email'}</span>
                          </span>
                          <span className="flex items-center gap-1">
                            <Phone className="w-3.5 h-3.5 text-emerald-500" />
                            <span>{selectedCand.user?.phoneNumber || '+91 98765 43210'}</span>
                          </span>
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center flex-wrap gap-2">
                      {selectedCand.socialLinks?.linkedin && (
                        <a
                          href={selectedCand.socialLinks.linkedin.startsWith('http') ? selectedCand.socialLinks.linkedin : `https://${selectedCand.socialLinks.linkedin}`}
                          target="_blank"
                          rel="noreferrer"
                          className="px-2.5 py-1.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs flex items-center gap-1.5 transition-colors shadow-sm"
                          title="LinkedIn Profile"
                        >
                          <span className="font-black text-xs">in</span>
                          <span>LinkedIn</span>
                        </a>
                      )}
                      {selectedCand.socialLinks?.github && (
                        <a
                          href={selectedCand.socialLinks.github.startsWith('http') ? selectedCand.socialLinks.github : `https://${selectedCand.socialLinks.github}`}
                          target="_blank"
                          rel="noreferrer"
                          className="px-2.5 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-900 text-white font-bold text-xs flex items-center gap-1.5 transition-colors shadow-sm"
                          title="GitHub Profile"
                        >
                          <span className="font-black text-xs">gh</span>
                          <span>GitHub</span>
                        </a>
                      )}
                      {selectedCand.socialLinks?.website && (
                        <a
                          href={selectedCand.socialLinks.website.startsWith('http') ? selectedCand.socialLinks.website : `https://${selectedCand.socialLinks.website}`}
                          target="_blank"
                          rel="noreferrer"
                          className="px-2.5 py-1.5 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white font-bold text-xs flex items-center gap-1.5 transition-colors shadow-sm"
                          title="Portfolio Website"
                        >
                          <Globe className="w-3.5 h-3.5" />
                          <span>Portfolio</span>
                        </a>
                      )}
                      <a
                        href={`https://wa.me/?text=Hello%20${selectedCand.user?.firstName || 'Candidate'}`}
                        target="_blank"
                        rel="noreferrer"
                        className="px-3 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs flex items-center gap-1.5 transition-colors shadow-sm"
                      >
                        <MessageSquare className="w-3.5 h-3.5" />
                        <span>WhatsApp</span>
                      </a>
                    </div>
                  </div>

                  {/* 4 Metrics Strip */}
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-3 border-t theme-border text-xs">
                    <div className="p-2.5 rounded-xl theme-surface border theme-border">
                      <span className="theme-muted text-[10px] font-bold block">Experience</span>
                      <span className="font-black theme-text">{selectedCand.experienceYears || 0} Years</span>
                    </div>

                    <div className="p-2.5 rounded-xl theme-surface border theme-border">
                      <span className="theme-muted text-[10px] font-bold block">Notice Period</span>
                      <span className="font-black text-amber-600 dark:text-amber-400">
                        {selectedCand.noticePeriod || 'Immediate'}
                      </span>
                    </div>

                    <div className="p-2.5 rounded-xl theme-surface border theme-border">
                      <span className="theme-muted text-[10px] font-bold block">Current CTC</span>
                      <span className="font-black theme-text">{formatSalary(selectedCand.currentSalary)}</span>
                    </div>

                    <div className="p-2.5 rounded-xl theme-surface border theme-border">
                      <span className="theme-muted text-[10px] font-bold block">Expected CTC</span>
                      <span className="font-black text-emerald-600 dark:text-emerald-400">
                        {formatSalary(selectedCand.expectedSalary)}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Drawer Tab Navigation */}
                <div className="border-b theme-border flex items-center space-x-6">
                  <button
                    type="button"
                    onClick={() => setActiveDrawerTab('profile')}
                    className={`pb-3 text-xs font-black transition-all flex items-center gap-1.5 border-b-2 cursor-pointer ${activeDrawerTab === 'profile'
                      ? 'border-indigo-600 text-indigo-600 dark:text-indigo-400'
                      : 'border-transparent theme-muted hover:theme-text'
                      }`}
                  >
                    <User className="w-3.5 h-3.5" />
                    <span>Profile Details</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setActiveDrawerTab('cv')}
                    className={`pb-3 text-xs font-black transition-all flex items-center gap-1.5 border-b-2 cursor-pointer ${activeDrawerTab === 'cv'
                      ? 'border-indigo-600 text-indigo-600 dark:text-indigo-400'
                      : 'border-transparent theme-muted hover:theme-text'
                      }`}
                  >
                    <FileText className="w-3.5 h-3.5" />
                    <span>Attached CV Document</span>
                  </button>
                </div>

                {/* TAB 1: PROFILE DETAILS */}
                {activeDrawerTab === 'profile' && (
                  <div className="space-y-5 text-xs">

                    {/* Executive Summary */}
                    <div className="space-y-1.5">
                      <h4 className="text-[11px] font-black uppercase tracking-wider text-indigo-600 dark:text-indigo-400">
                        Executive Career Summary
                      </h4>
                      <div className="p-4 rounded-xl theme-surface border theme-border leading-relaxed whitespace-pre-line theme-text">
                        {selectedCand.summary || 'No detailed summary provided.'}
                      </div>
                    </div>

                    {/* Key Skills Matrix */}
                    {selectedCand.skills && selectedCand.skills.length > 0 && (
                      <div className="space-y-2">
                        <h4 className="text-[11px] font-black uppercase tracking-wider text-indigo-600 dark:text-indigo-400">
                          Key Technical Skills & Competencies
                        </h4>
                        <div className="flex flex-wrap gap-1.5">
                          {selectedCand.skills.map((skill: string, idx: number) => (
                            <span
                              key={idx}
                              className="px-3 py-1 rounded-lg text-xs font-bold bg-indigo-50 dark:bg-indigo-950/40 text-indigo-600 dark:text-indigo-400 border border-indigo-500/20"
                            >
                              {skill}
                            </span>
                          ))}
                        </div>
                      </div>
                    )}

                    {/* Work Experience */}
                    <div className="space-y-3">
                      <h4 className="text-[11px] font-black uppercase tracking-wider text-indigo-600 dark:text-indigo-400">
                        Work Experience & Career History ({selectedCand.experience?.length || 0})
                      </h4>
                      {selectedCand.experience && selectedCand.experience.length > 0 ? (
                        <div className="space-y-3">
                          {selectedCand.experience.map((exp: any, idx: number) => (
                            <div key={idx} className="p-4 rounded-xl theme-surface border theme-border space-y-1.5 shadow-sm">
                              <div className="flex items-start justify-between">
                                <div>
                                  <h5 className="font-extrabold text-sm theme-text">{exp.designation || exp.title}</h5>
                                  <span className="text-indigo-600 dark:text-indigo-400 font-bold">{exp.companyName || exp.company}</span>
                                </div>
                                <span className="text-[10px] px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 theme-muted font-bold">
                                  {exp.startDate || 'Start'} &ndash; {exp.isCurrentJob ? 'Present' : exp.endDate || 'End'}
                                </span>
                              </div>
                              {exp.rolesAndResponsibilities && (
                                <p className="theme-muted leading-relaxed whitespace-pre-line pt-1 text-[11px]">
                                  {exp.rolesAndResponsibilities}
                                </p>
                              )}
                            </div>
                          ))}
                        </div>
                      ) : (
                        <p className="theme-muted italic">No formal employment history recorded.</p>
                      )}
                    </div>

                    {/* Education */}
                    <div className="space-y-3">
                      <h4 className="text-[11px] font-black uppercase tracking-wider text-indigo-600 dark:text-indigo-400">
                        Education & Qualifications
                      </h4>
                      {selectedCand.education && selectedCand.education.length > 0 ? (
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                          {selectedCand.education.map((edu: any, idx: number) => (
                            <div key={idx} className="p-3.5 rounded-xl theme-surface border theme-border space-y-1">
                              <h5 className="font-extrabold theme-text">{edu.degree}</h5>
                              <p className="text-indigo-600 dark:text-indigo-400 font-semibold">{edu.institution}</p>
                              <p className="theme-muted text-[10px]">
                                Year: {edu.endYear || 'Completed'} {edu.grade ? `&bull; Grade: ${edu.grade}` : ''}
                              </p>
                            </div>
                          ))}
                        </div>
                      ) : (
                        <p className="theme-muted italic">No educational records provided.</p>
                      )}
                    </div>
                  </div>
                )}

                {/* TAB 2: ATTACHED CV DOCUMENT VIEW */}
                {activeDrawerTab === 'cv' && (
                  <div className="p-6 rounded-2xl border theme-border theme-surface space-y-4 font-sans text-xs">
                    <div className="flex items-center justify-between pb-3 border-b theme-border">
                      <div>
                        <h4 className="font-black text-sm theme-text">Formatted Resume Document</h4>
                        <p className="text-[10px] theme-muted">Rendered directly from parsed resume profile</p>
                      </div>
                      <button
                        type="button"
                        onClick={() => void handleDownloadResume(selectedCand)}
                        className="px-3.5 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold flex items-center gap-1.5 transition-colors cursor-pointer"
                      >
                        <Download className="w-3.5 h-3.5" />
                        <span>Download Document</span>
                      </button>
                    </div>

                    <div className="space-y-4 leading-relaxed theme-text">
                      <div className="text-center pb-3 border-b theme-border space-y-1">
                        <h3 className="text-lg font-black theme-text">
                          {selectedCand.user ? `${selectedCand.user.firstName} ${selectedCand.user.lastName}` : 'Candidate Resume'}
                        </h3>
                        <p className="text-xs font-bold text-indigo-600 dark:text-indigo-400">{selectedCand.headline}</p>
                        <p className="text-[11px] theme-muted">
                          {selectedCand.user?.email} &bull; {selectedCand.user?.phoneNumber || '+91 9876543210'}
                        </p>
                      </div>

                      <div className="space-y-1">
                        <h5 className="font-bold uppercase tracking-wider text-[11px] text-indigo-600">Summary</h5>
                        <p className="theme-muted">{selectedCand.summary || 'Senior professional with proven track record.'}</p>
                      </div>

                      <div className="space-y-2">
                        <h5 className="font-bold uppercase tracking-wider text-[11px] text-indigo-600">Technical Skills</h5>
                        <p className="theme-text font-medium">{Array.isArray(selectedCand.skills) ? selectedCand.skills.join(', ') : 'Software Engineering'}</p>
                      </div>

                      <div className="space-y-2">
                        <h5 className="font-bold uppercase tracking-wider text-[11px] text-indigo-600">Experience</h5>
                        {selectedCand.experience?.map((exp: any, idx: number) => (
                          <div key={idx} className="space-y-0.5">
                            <div className="font-bold theme-text">{exp.designation} &ndash; {exp.companyName}</div>
                            <div className="text-[10px] theme-muted">{exp.startDate} to {exp.isCurrentJob ? 'Present' : exp.endDate}</div>
                            <p className="theme-muted text-[11px] pt-0.5">{exp.rolesAndResponsibilities}</p>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        {/* Saved Searches Modal */}
        {showSavedSearchesModal && (
          <div className="fixed inset-0 z-50 bg-slate-950/75 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4 md:p-6 overflow-y-auto animate-fade-in">
            <div className="relative w-full max-w-lg max-h-[90vh] my-auto flex flex-col theme-surface border theme-border rounded-2xl shadow-2xl overflow-hidden">
              <div className="flex-shrink-0 p-4 sm:p-5 border-b theme-border flex items-center justify-between gap-3 bg-inherit">
                <h3 className="text-sm font-black theme-text flex items-center gap-1.5 truncate">
                  <Bookmark className="w-4 h-4 text-indigo-500 flex-shrink-0" />
                  <span>Saved Sourcing Searches ({savedSearches.length})</span>
                </h3>
                <button
                  type="button"
                  onClick={() => setShowSavedSearchesModal(false)}
                  className="flex-shrink-0 p-1.5 rounded-xl theme-muted hover:theme-text hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                  aria-label="Close modal"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-3">
                {savedSearches.length === 0 ? (
                  <p className="text-xs theme-muted py-6 text-center">No saved searches yet. Save your custom filters using the &quot;Save Search&quot; button.</p>
                ) : (
                  <div className="space-y-2 text-xs">
                    {savedSearches.map((s) => (
                      <div
                        key={s.id}
                        className="p-3 rounded-xl border theme-border hover:border-indigo-500 transition-colors flex items-center justify-between gap-3"
                      >
                        <div className="min-w-0 flex-1 truncate">
                          <h4 className="font-bold theme-text truncate">{s.name}</h4>
                          <p className="text-[11px] theme-muted truncate">Saved on {s.date}</p>
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            setKeywordQuery(s.keyword || '');
                            setLocationQuery(s.location || '');
                            setMinExp(s.minExp || '');
                            setMaxExp(s.maxExp || '');
                            setShowSavedSearchesModal(false);
                            fetchCandidates(1);
                          }}
                          className="flex-shrink-0 px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs cursor-pointer"
                        >
                          Load Search
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="flex-shrink-0 p-4 sm:p-5 border-t theme-border flex justify-end bg-slate-50/50 dark:bg-slate-900/50">
                <button
                  type="button"
                  onClick={() => setShowSavedSearchesModal(false)}
                  className="px-4 py-2 rounded-xl border theme-border theme-text text-xs font-bold hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                >
                  Close
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Candidate Opportunity Invitation (NVite) Inbox Composer Modal */}
        {isInviteModalOpen && (
          <div className="fixed inset-0 z-50 bg-slate-950/75 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4 md:p-6 overflow-y-auto animate-fade-in">
            <div className="relative w-full max-w-3xl max-h-[92vh] my-auto flex flex-col theme-surface border theme-border rounded-2xl shadow-2xl overflow-hidden animate-in fade-in zoom-in-95">

              {/* Inbox Header Bar */}
              <div className="flex-shrink-0 px-5 py-4 border-b theme-border flex items-center justify-between gap-3 bg-gradient-to-r from-indigo-50/70 via-slate-50/50 to-transparent dark:from-indigo-950/40 dark:via-slate-900/40">
                <div className="flex items-center space-x-3 min-w-0">
                  <div className="w-9 h-9 rounded-xl bg-indigo-600 text-white flex items-center justify-center flex-shrink-0 shadow-md">
                    <Send className="w-4.5 h-4.5" />
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <h3 className="text-sm font-black theme-text truncate">
                        NVite Candidate &bull; Opportunity Outreach
                      </h3>
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider bg-indigo-100 text-indigo-700 dark:bg-indigo-900/60 dark:text-indigo-300">
                        {inviteTargets.length} Recipient{inviteTargets.length > 1 ? 's' : ''}
                      </span>
                      {subscription?.quotas?.candidateInvites && (
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] font-black ${
                            subscription.quotas.candidateInvites.remaining < inviteTargets.length
                              ? 'bg-rose-500/15 text-rose-600'
                              : 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                          }`}
                        >
                          {subscription.quotas.candidateInvites.remaining} / {subscription.quotas.candidateInvites.limit} invites left
                        </span>
                      )}
                    </div>
                    <p className="text-[11px] theme-muted truncate">
                      Send personalized branded email invitations directly to verified candidate inboxes
                    </p>
                  </div>
                </div>

                {/* View Tabs & Close */}
                <div className="flex items-center gap-2 shrink-0">
                  <div className="flex items-center p-0.5 rounded-lg border theme-border bg-slate-100/80 dark:bg-slate-800/80 text-xs">
                    <button
                      type="button"
                      onClick={() => setComposeTab('compose')}
                      className={`px-3 py-1 rounded-md font-bold text-xs transition-all cursor-pointer flex items-center gap-1.5 ${composeTab === 'compose'
                        ? 'bg-indigo-600 text-white shadow-sm'
                        : 'theme-muted hover:theme-text'
                        }`}
                    >
                      <Edit3 className="w-3 h-3" />
                      <span>Compose</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setComposeTab('preview')}
                      className={`px-3 py-1 rounded-md font-bold text-xs transition-all cursor-pointer flex items-center gap-1.5 ${composeTab === 'preview'
                        ? 'bg-indigo-600 text-white shadow-sm'
                        : 'theme-muted hover:theme-text'
                        }`}
                    >
                      <Eye className="w-3 h-3" />
                      <span>Preview Email</span>
                    </button>
                  </div>

                  <button
                    type="button"
                    onClick={() => setIsInviteModalOpen(false)}
                    className="p-1.5 rounded-xl theme-muted hover:theme-text hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                  >
                    <X className="w-5 h-5" />
                  </button>
                </div>
              </div>

              {/* Form Body */}
              <form onSubmit={handleSendInvite} className="flex-1 overflow-y-auto flex flex-col">
                {/* Alert feedback */}
                {inviteFeedback && (
                  <div className="p-4 pb-0">
                    <div
                      className={`p-3 rounded-xl flex items-center space-x-2 font-bold text-xs ${inviteFeedback.type === 'success'
                        ? 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20'
                        : 'bg-rose-500/10 text-rose-600 dark:text-rose-400 border border-rose-500/20'
                        }`}
                    >
                      <span>{inviteFeedback.message}</span>
                    </div>
                  </div>
                )}

                {composeTab === 'compose' ? (
                  <div className="flex-1 flex flex-col text-xs">

                    {/* FROM Row */}
                    <div className="flex items-center gap-3 px-5 py-2.5 border-b theme-border bg-slate-50/40 dark:bg-slate-900/40">
                      <span className="w-16 text-slate-500 dark:text-slate-400 font-semibold shrink-0">From:</span>
                      <div className="flex-1 flex flex-wrap items-center gap-2 text-slate-800 dark:text-slate-200 min-w-0">
                        <span className="font-bold">{recruiterName}</span>
                        <span className="text-slate-500 font-medium">({companyName})</span>
                        <span className="px-2 py-0.5 rounded bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 text-[10px] font-bold border border-emerald-200 dark:border-emerald-800 flex items-center gap-1">
                          <CheckCircle2 className="w-3 h-3 text-emerald-600" /> Camzy Jobs Verified Sender
                        </span>
                      </div>
                    </div>

                    {/* TO Row */}
                    <div className="flex items-start gap-3 px-5 py-2.5 border-b theme-border">
                      <span className="w-16 text-slate-500 dark:text-slate-400 font-semibold pt-1 shrink-0">To:</span>
                      <div className="flex-1 flex flex-wrap gap-1.5 items-center min-w-0">
                        {inviteTargets.map((c) => {
                          const name = c.user ? `${c.user.firstName} ${c.user.lastName}`.trim() : (c.name || 'Candidate');
                          const email = c.user?.email || c.email || 'Verified Candidate';
                          return (
                            <span
                              key={c.id}
                              className="px-2.5 py-1 rounded-lg bg-indigo-50 dark:bg-indigo-950/50 text-indigo-700 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-800 text-[11px] font-bold flex items-center gap-1.5 shadow-xs"
                            >
                              <User className="w-3 h-3 text-indigo-500" />
                              <span>{name}</span>
                              <span className="opacity-60 text-[10px]">({email})</span>
                            </span>
                          );
                        })}
                      </div>

                      {/* CC & BCC Toggle Action Buttons */}
                      <div className="flex items-center gap-1.5 shrink-0 pt-0.5">
                        <button
                          type="button"
                          onClick={() => setShowCc(!showCc)}
                          className={`px-2 py-1 rounded-md text-[11px] font-bold transition-colors cursor-pointer ${showCc || inviteCc
                            ? 'bg-indigo-100 text-indigo-700 dark:bg-indigo-900/60 dark:text-indigo-300'
                            : 'text-slate-500 hover:text-slate-800 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800'
                            }`}
                        >
                          + Cc
                        </button>
                        <button
                          type="button"
                          onClick={() => setShowBcc(!showBcc)}
                          className={`px-2 py-1 rounded-md text-[11px] font-bold transition-colors cursor-pointer ${showBcc || inviteBcc
                            ? 'bg-indigo-100 text-indigo-700 dark:bg-indigo-900/60 dark:text-indigo-300'
                            : 'text-slate-500 hover:text-slate-800 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800'
                            }`}
                        >
                          + Bcc
                        </button>
                      </div>
                    </div>

                    {/* CC Row (Expandable) */}
                    {(showCc || inviteCc) && (
                      <div className="flex items-center gap-3 px-5 py-2 border-b theme-border bg-slate-50/20 dark:bg-slate-900/20 animate-in fade-in">
                        <span className="w-16 text-slate-500 dark:text-slate-400 font-semibold shrink-0">Cc:</span>
                        <input
                          type="text"
                          value={inviteCc}
                          onChange={(e) => setInviteCc(e.target.value)}
                          placeholder="Add team emails separated by comma (e.g. hr@camzytech.com, techlead@company.com)"
                          className="flex-1 px-2 py-1 bg-transparent text-xs theme-text focus:outline-none placeholder:text-slate-400"
                        />
                        <span className="text-[10px] theme-muted hidden sm:inline">Recruiter team copies</span>
                      </div>
                    )}

                    {/* BCC Row (Expandable) */}
                    {(showBcc || inviteBcc) && (
                      <div className="flex items-center gap-3 px-5 py-2 border-b theme-border bg-slate-50/20 dark:bg-slate-900/20 animate-in fade-in">
                        <span className="w-16 text-slate-500 dark:text-slate-400 font-semibold shrink-0">Bcc:</span>
                        <input
                          type="text"
                          value={inviteBcc}
                          onChange={(e) => setInviteBcc(e.target.value)}
                          placeholder="Add BCC emails separated by comma (e.g. audit@company.com)"
                          className="flex-1 px-2 py-1 bg-transparent text-xs theme-text focus:outline-none placeholder:text-slate-400"
                        />
                        <span className="text-[10px] theme-muted hidden sm:inline">Confidential archives</span>
                      </div>
                    )}

                    {/* Active Job Opening Selector */}
                    <div className="flex flex-col sm:flex-row sm:items-center gap-2 sm:gap-3 px-5 py-3 border-b theme-border bg-indigo-50/30 dark:bg-indigo-950/20">
                      <span className="w-16 text-indigo-700 dark:text-indigo-400 font-bold shrink-0 flex items-center gap-1.5">
                        <Briefcase className="w-3.5 h-3.5" />
                        <span>Job:</span>
                      </span>
                      <div className="flex-1 min-w-0">
                        <select
                          value={selectedJobId}
                          onChange={(e) => handleSelectJob(e.target.value)}
                          className="w-full px-3 py-2 rounded-xl border theme-border theme-surface theme-text text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-indigo-500 cursor-pointer shadow-sm"
                        >
                          {employerJobs.map((j) => (
                            <option key={j.id} value={j.id}>
                              {j.title} &bull; {j.locationCity || (j.isRemote ? 'Remote' : 'India')} {j.salaryMin && j.salaryMax ? `(₹${Number(j.salaryMin).toLocaleString('en-IN')} - ₹${Number(j.salaryMax).toLocaleString('en-IN')})` : ''}
                            </option>
                          ))}
                          <option value="">+ Custom / Other Job Opening</option>
                        </select>
                      </div>
                      {loadingJobs && (
                        <span className="text-[10px] theme-muted flex items-center gap-1 shrink-0">
                          <Loader2 className="w-3 h-3 animate-spin text-indigo-500" />
                          Loading company jobs...
                        </span>
                      )}
                    </div>

                    {/* Custom Position Role Input (When '+ Custom' is chosen) */}
                    {!selectedJobId && (
                      <div className="flex items-center gap-3 px-5 py-2.5 border-b theme-border animate-in fade-in bg-amber-50/30 dark:bg-amber-950/20">
                        <span className="w-16 text-amber-700 dark:text-amber-400 font-bold shrink-0">Role:</span>
                        <input
                          type="text"
                          required={!selectedJobId}
                          value={customJobRole}
                          onChange={(e) => {
                            setCustomJobRole(e.target.value);
                            const firstCand = inviteTargets[0];
                            const tmpl = buildInviteTemplate(null, firstCand, recruiterName, companyName, activeTemplateType, e.target.value);
                            setInviteSubject(tmpl.subject);
                            setInviteMessage(tmpl.message);
                          }}
                          placeholder="e.g. Senior Full Stack Engineer / Technical Lead"
                          className="flex-1 px-2 py-1 bg-transparent text-xs theme-text focus:outline-none placeholder:text-slate-400 font-semibold"
                        />
                      </div>
                    )}

                    {/* Templates Selector & Reset */}
                    <div className="px-5 py-2.5 border-b theme-border bg-slate-50/50 dark:bg-slate-900/50 flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5 overflow-x-auto py-0.5">
                        <span className="text-[11px] font-bold text-slate-500 mr-1 flex items-center gap-1 shrink-0">
                          <FileText className="w-3 h-3 text-indigo-500" /> Template:
                        </span>
                        {[
                          { id: 'standard', label: 'Standard Invitation' },
                          { id: 'shortlist', label: 'Direct Shortlist' },
                          { id: 'executive', label: 'Senior / Leadership' },
                          { id: 'casual', label: 'Casual Outreach' },
                        ].map((tmpl) => (
                          <button
                            key={tmpl.id}
                            type="button"
                            onClick={() => handleSwitchTemplate(tmpl.id as any)}
                            className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition-all cursor-pointer shrink-0 ${activeTemplateType === tmpl.id
                              ? 'bg-indigo-600 text-white shadow-sm'
                              : 'theme-surface theme-text border theme-border hover:bg-slate-100 dark:hover:bg-slate-800'
                              }`}
                          >
                            {tmpl.label}
                          </button>
                        ))}
                      </div>

                      <button
                        type="button"
                        onClick={() => {
                          const targetJob = employerJobs.find((j) => j.id === selectedJobId);
                          const firstCand = inviteTargets[0];
                          const tmpl = buildInviteTemplate(targetJob || null, firstCand, recruiterName, companyName, activeTemplateType, customJobRole);
                          setInviteSubject(tmpl.subject);
                          setInviteMessage(tmpl.message);
                        }}
                        className="text-[11px] text-indigo-600 dark:text-indigo-400 font-semibold hover:underline flex items-center gap-1 cursor-pointer shrink-0"
                        title="Reset message and subject to default for this template"
                      >
                        <RefreshCw className="w-3 h-3" /> Reset Template
                      </button>
                    </div>

                    {/* Subject Line */}
                    <div className="flex items-center gap-3 px-5 py-2.5 border-b theme-border">
                      <span className="w-16 text-slate-500 dark:text-slate-400 font-semibold shrink-0">Subject:</span>
                      <input
                        type="text"
                        required
                        value={inviteSubject}
                        onChange={(e) => setInviteSubject(e.target.value)}
                        placeholder="e.g. Job Opportunity Invitation for Senior Engineer"
                        className="flex-1 px-2 py-1 bg-transparent text-xs font-bold theme-text focus:outline-none placeholder:text-slate-400"
                      />
                    </div>

                    {/* Email Message Body & Merge Tags */}
                    <div className="p-5 flex-1 flex flex-col space-y-2">
                      <div className="flex items-center justify-between text-[11px]">
                        <span className="text-slate-500 font-semibold">Message Body:</span>
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span className="text-slate-400 text-[10px]">Insert token:</span>
                          {[
                            { label: '+ Candidate Name', tag: '{{candidateName}}' },
                            { label: '+ Job Title', tag: '{{jobTitle}}' },
                            { label: '+ Company', tag: '{{companyName}}' },
                            { label: '+ Location', tag: '{{location}}' },
                          ].map((t, idx) => (
                            <button
                              key={idx}
                              type="button"
                              onClick={() => insertMergeTag(t.tag)}
                              className="px-1.5 py-0.5 rounded border theme-border theme-text hover:bg-slate-100 dark:hover:bg-slate-800 text-[10px] font-medium cursor-pointer"
                            >
                              {t.label}
                            </button>
                          ))}
                        </div>
                      </div>

                      <textarea
                        rows={10}
                        required
                        value={inviteMessage}
                        onChange={(e) => setInviteMessage(e.target.value)}
                        placeholder="Write a personalized note introducing the opportunity..."
                        className="w-full flex-1 p-3.5 rounded-xl border theme-border theme-surface theme-text text-xs leading-relaxed focus:outline-none focus:ring-2 focus:ring-indigo-500 resize-none font-sans shadow-inner"
                      />
                    </div>
                  </div>
                ) : (
                  /* LIVE EMAIL PREVIEW TAB */
                  <div className="flex-1 p-5 overflow-y-auto bg-slate-100 dark:bg-slate-900/60 flex justify-center">
                    <div className="w-full max-w-xl bg-white text-slate-900 rounded-2xl shadow-xl border border-slate-200 overflow-hidden text-xs my-auto">

                      {/* Branded Header */}
                      <div className="bg-gradient-to-r from-indigo-700 to-indigo-900 text-white p-6">
                        <div className="flex items-center justify-between mb-2">
                          <span className="inline-block px-2.5 py-1 rounded bg-white/20 text-[10px] font-black uppercase tracking-wider">
                            Candidate Opportunity Invitation
                          </span>
                          <img src="/logo.png" alt="Camzy Jobs" className="h-6 w-auto object-contain brightness-0 invert opacity-90" />
                        </div>
                        <h4 className="text-lg font-extrabold leading-snug">
                          {companyName} is inviting you to apply!
                        </h4>
                      </div>

                      {/* Email Body */}
                      <div className="p-6 space-y-4">
                        <p className="font-semibold text-slate-800">
                          Dear {inviteTargets[0]?.user ? `${inviteTargets[0].user.firstName}` : 'Candidate'},
                        </p>

                        <p className="text-slate-600 leading-relaxed">
                          <strong>{recruiterName}</strong> from <strong>{companyName}</strong> reviewed your profile in the Camzy Jobs talent network and is inviting you to consider this exclusive opening:
                        </p>

                        {/* Job Card Box */}
                        {(() => {
                          const targetJob = employerJobs.find((j) => j.id === selectedJobId);
                          const title = targetJob?.title || customJobRole || 'Software Engineer';
                          const loc = targetJob?.locationCity ? `${targetJob.locationCity}, India` : (targetJob?.isRemote ? 'Remote' : 'India');
                          const sal = targetJob?.salaryMin && targetJob?.salaryMax ? `₹${Number(targetJob.salaryMin).toLocaleString('en-IN')} - ₹${Number(targetJob.salaryMax).toLocaleString('en-IN')}` : 'Best in Industry';
                          return (
                            <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 border-l-4 border-l-indigo-600 space-y-2">
                              <h5 className="text-sm font-extrabold text-slate-900">{title}</h5>
                              <p className="text-xs font-bold text-indigo-700">{companyName}</p>
                              <div className="text-[11px] text-slate-600 space-y-0.5 pt-1 border-t border-slate-200">
                                <div><span className="text-slate-400 font-medium">Location:</span> <span className="font-semibold text-slate-800">{loc}</span></div>
                                <div><span className="text-slate-400 font-medium">Compensation:</span> <span className="font-semibold text-slate-800">{sal}</span></div>
                              </div>
                            </div>
                          );
                        })()}

                        {/* Recruiter Custom Message Note */}
                        {inviteMessage && (
                          <div className="p-4 rounded-xl bg-indigo-50/70 border border-indigo-200 text-slate-800 space-y-1">
                            <span className="text-[10px] font-extrabold uppercase tracking-wider text-indigo-700 block">
                              Message from Recruiter:
                            </span>
                            <div className="text-xs whitespace-pre-line leading-relaxed text-slate-700">
                              {inviteMessage}
                            </div>
                          </div>
                        )}

                        {/* CTA Apply Button */}
                        <div className="text-center pt-2 pb-2">
                          <span className="inline-block px-6 py-3 rounded-xl bg-indigo-600 text-white font-extrabold text-xs shadow-md">
                            View Job & Apply on Camzy Jobs &rarr;
                          </span>
                        </div>
                      </div>

                      {/* Footer */}
                      <div className="bg-slate-50 px-6 py-3 border-t border-slate-200 text-center text-[10px] text-slate-400">
                        &copy; {new Date().getFullYear()} Camzy Jobs. All rights reserved.
                      </div>
                    </div>
                  </div>
                )}

                {/* Bottom Action Footer Bar */}
                <div className="flex-shrink-0 px-5 py-3 border-t theme-border flex flex-wrap items-center justify-between gap-3 bg-slate-50/60 dark:bg-slate-900/60">
                  <div className="flex items-center gap-2 text-xs theme-muted">
                    <span className="font-semibold theme-text flex items-center gap-1.5">
                      <Users className="w-3.5 h-3.5 text-indigo-500" />
                      {inviteTargets.length} Recipient{inviteTargets.length > 1 ? 's' : ''}
                    </span>
                    {(inviteCc || inviteBcc) && (
                      <span className="text-[11px] px-2 py-0.5 rounded bg-slate-200 dark:bg-slate-800 font-medium">
                        {inviteCc ? 'Cc added' : ''}{inviteCc && inviteBcc ? ' • ' : ''}{inviteBcc ? 'Bcc added' : ''}
                      </span>
                    )}
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setIsInviteModalOpen(false)}
                      className="px-4 py-2 rounded-xl border theme-border theme-text font-bold text-xs hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                    >
                      Discard
                    </button>

                    <button
                      type="submit"
                      disabled={
                        sendingInvite ||
                        (subscription?.quotas?.candidateInvites !== undefined &&
                          subscription.quotas.candidateInvites.remaining < inviteTargets.length)
                      }
                      className="px-5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-extrabold text-xs shadow-md shadow-indigo-600/20 transition-all flex items-center space-x-2 cursor-pointer disabled:opacity-50"
                    >
                      {sendingInvite ? (
                        <>
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          <span>Sending NVite Email...</span>
                        </>
                      ) : (
                        <>
                          <Send className="w-3.5 h-3.5" />
                          <span>Send Invitation ({inviteTargets.length})</span>
                        </>
                      )}
                    </button>
                  </div>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* Existing Profile Resume Document Modal */}
        <ProfileResumeModal
          isOpen={Boolean(resumePreviewCand)}
          onClose={() => setResumePreviewCand(null)}
          candidate={resumePreviewCand}
        />
      </div>
    </DashboardLayout>
  );
}
