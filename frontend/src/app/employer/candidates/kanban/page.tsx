'use client';

import React, { useEffect, useState, useMemo, Suspense } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { useTheme } from '../../../../context/ThemeContext';
import { DashboardLayout } from '../../../../components/DashboardLayout';
import { SearchableSelect } from '../../../../components/SearchableSelect';
import { downloadResumeDirect } from '../../../../utils/media';
import {
  Star,
  ArrowLeft,
  HelpCircle,
  Loader2,
  FileText,
  Briefcase,
  GraduationCap,
  Award,
  ExternalLink,
  X,
  LayoutGrid,
  List,
  Search,
  Filter,
  Mail,
  Phone,
  Calendar,
  ChevronDown,
  CheckCircle2,
  User,
  Download,
  Eye,
  Send,
  UserX,
  XCircle,
} from 'lucide-react';

function EmployerKanbanContent() {
  const { user, sdk } = useTheme();
  const searchParams = useSearchParams();
  const queryJobId = searchParams.get('jobId') || searchParams.get('job');

  const [selectedCandidate, setSelectedCandidate] = useState<any | null>(null);
  const [candidateProfileData, setCandidateProfileData] = useState<any | null>(null);
  const [loadingProfile, setLoadingProfile] = useState(false);
  const [candidates, setCandidates] = useState<any[]>([]);
  const [companyJobs, setCompanyJobs] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  // View & Filter States
  const [viewMode, setViewMode] = useState<'kanban' | 'list' | 'external'>('kanban');
  const [externalClicks, setExternalClicks] = useState<{ identified: any[]; unknown: any[] }>({ identified: [], unknown: [] });
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedJobFilter, setSelectedJobFilter] = useState(queryJobId || 'ALL');
  const [selectedStageFilter, setSelectedStageFilter] = useState('ALL');
  const [sortBy, setSortBy] = useState<'newest' | 'oldest' | 'rating' | 'name'>('newest');

  // Sync URL search param ?jobId=... to selectedJobFilter
  useEffect(() => {
    if (queryJobId) {
      setSelectedJobFilter(queryJobId);
    }
  }, [queryJobId]);

  // Candidate Email / Outreach State
  const [isEmailModalOpen, setIsEmailModalOpen] = useState(false);
  const [emailSubject, setEmailSubject] = useState('');
  const [emailMessage, setEmailMessage] = useState('');
  const [sendingEmail, setSendingEmail] = useState(false);
  const [emailFeedback, setEmailFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

  const handleOpenEmailModal = (cand: any) => {
    setEmailFeedback(null);
    setSendingEmail(false);
    setEmailSubject(`Next Steps regarding your application for ${cand.jobTitle || 'our opening'}`);
    setEmailMessage(
      `Dear ${cand.candidateName},\n\nThank you for applying to the ${cand.jobTitle} position. We reviewed your profile and would love to connect for the next stage of our recruitment process.\n\nPlease let us know your availability over the coming days.\n\nWarm regards,\nHiring Team`
    );
    setIsEmailModalOpen(true);
  };

  const handleSendCandidateEmail = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedCandidate) return;
    setSendingEmail(true);
    setEmailFeedback(null);

    try {
      const res = await sdk.inviteCandidate({
        tenantId: user?.tenantId,
        candidateId: selectedCandidate.candidateId,
        candidateEmail: selectedCandidate.candidateEmail,
        jobId: selectedCandidate.jobId,
        jobTitle: selectedCandidate.jobTitle,
        subject: emailSubject.trim(),
        message: emailMessage.trim(),
      });

      setEmailFeedback({
        type: 'success',
        message: res.message || `Email successfully delivered to ${selectedCandidate.candidateEmail || selectedCandidate.candidateName}!`,
      });
      setTimeout(() => {
        setIsEmailModalOpen(false);
        setEmailFeedback(null);
      }, 2000);
    } catch (err: any) {
      setEmailFeedback({
        type: 'error',
        message: err.message || 'Failed to dispatch email. Please try again.',
      });
    } finally {
      setSendingEmail(false);
    }
  };

  useEffect(() => {
    let isMounted = true;
    async function loadApplications() {
      setLoading(true);
      try {
        let targetId = user?.tenantId;
        if (!targetId) {
          const allTenants = await sdk.request<any[]>('/tenants').catch(() => []);
          if (allTenants && allTenants.length > 0 && allTenants[0].id) {
            targetId = allTenants[0].id;
          }
        }

        const [jobsData, appsData] = await Promise.all([
          targetId ? sdk.getJobs({ tenantId: targetId }).catch(() => []) : [],
          targetId
            ? sdk.getAtsApplications({ tenantId: targetId }).catch(() => [])
            : sdk.getAtsApplications().catch(() => []),
        ]);

        if (isMounted) {
          setCompanyJobs(jobsData || []);
          // Client-side safety filter: ensure candidate applications strictly belong to this company's tenant
          const scopedApps = (appsData || []).filter((a: any) => {
            if (!targetId) return true;
            return !a.tenantId || a.tenantId === targetId;
          });
          setCandidates(scopedApps);
        }
        const extRes = await sdk.request<{ identified: any[]; unknown: any[] }>('/applications/external-clicks').catch(() => null);
        if (extRes && isMounted) setExternalClicks({ identified: extRes.identified || [], unknown: extRes.unknown || [] });
      } catch (err) {
        console.error('Error fetching applications for Kanban:', err);
        if (isMounted) {
          setCandidates([]);
          setCompanyJobs([]);
        }
      } finally {
        if (isMounted) setLoading(false);
      }
    }
    loadApplications();
    return () => {
      isMounted = false;
    };
  }, [sdk, user?.tenantId]);

  const handleOpenInfoModal = async (c: any) => {
    setSelectedCandidate(c);
    setCandidateProfileData(null);
    setLoadingProfile(true);

    try {
      if (c.candidateId) {
        const prof = await sdk.request<any>(`/candidates/${c.candidateId}`);
        setCandidateProfileData(prof);
      }
    } catch (err) {
      console.log('Error fetching candidate detailed profile:', err);
    } finally {
      setLoadingProfile(false);
    }
  };

  const stages = [
    { code: 'APPLIED', title: 'Applied', color: 'bg-slate-500', badgeClass: 'bg-slate-500/10 text-slate-700 dark:text-slate-300 border-slate-500/20' },
    { code: 'UNDER_REVIEW', title: 'Under Review', color: 'bg-indigo-500', badgeClass: 'bg-indigo-500/10 text-indigo-700 dark:text-indigo-300 border-indigo-500/20' },
    { code: 'SHORTLISTED', title: 'Shortlisted', color: 'bg-emerald-500', badgeClass: 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border-emerald-500/20' },
    { code: 'INTERVIEW', title: 'Interview', color: 'bg-amber-500', badgeClass: 'bg-amber-500/10 text-amber-700 dark:text-amber-300 border-amber-500/20' },
    { code: 'OFFERED', title: 'Offered', color: 'bg-purple-500', badgeClass: 'bg-purple-500/10 text-purple-700 dark:text-purple-300 border-purple-500/20' },
    { code: 'REJECTED', title: 'Rejected', color: 'bg-rose-500', badgeClass: 'bg-rose-500/10 text-rose-700 dark:text-rose-400 border-rose-500/20' },
  ];

  const moveStage = async (appId: string, newStage: string) => {
    try {
      await sdk.request(`/applications/${appId}/stage`, {
        method: 'PATCH',
        body: JSON.stringify({ stage: newStage }),
      });
      setCandidates((prev) =>
        prev.map((c) => (c.id === appId ? { ...c, stage: newStage } : c)),
      );
    } catch (err) {
      console.error('Error updating stage:', err);
    }
  };

  // Distinct jobs for filter dropdown with candidate counts
  const jobOptions = useMemo(() => {
    const map = new Map<string, { id: string; title: string; count: number }>();
    companyJobs.forEach((j) => {
      if (j.id && j.title) {
        map.set(j.id, { id: j.id, title: j.title, count: 0 });
      }
    });
    candidates.forEach((c) => {
      if (c.jobId && map.has(c.jobId)) {
        map.get(c.jobId)!.count += 1;
      } else if (c.jobTitle) {
        const existing = Array.from(map.values()).find(
          (item) => item.title.toLowerCase() === c.jobTitle.toLowerCase()
        );
        if (existing) {
          existing.count += 1;
        } else {
          map.set(c.jobId || c.jobTitle, {
            id: c.jobId || c.jobTitle,
            title: c.jobTitle,
            count: 1,
          });
        }
      }
    });
    return Array.from(map.values());
  }, [companyJobs, candidates]);

  // Find active job details if a filter is active
  const activeJob = useMemo(() => {
    if (selectedJobFilter === 'ALL') return null;
    return jobOptions.find(
      (j) => j.id === selectedJobFilter || j.title.toLowerCase() === selectedJobFilter.toLowerCase()
    ) || null;
  }, [selectedJobFilter, jobOptions]);

  // Filtered and sorted candidates
  const filteredCandidates = useMemo(() => {
    return candidates
      .filter((c) => {
        // Search query
        if (searchQuery.trim()) {
          const q = searchQuery.toLowerCase().trim();
          const nameMatch = c.candidateName?.toLowerCase().includes(q);
          const headlineMatch = c.candidateHeadline?.toLowerCase().includes(q);
          const jobMatch = c.jobTitle?.toLowerCase().includes(q);
          const emailMatch = c.candidateEmail?.toLowerCase().includes(q);
          if (!nameMatch && !headlineMatch && !jobMatch && !emailMatch) {
            return false;
          }
        }
        // Job filter: match by jobId or jobTitle
        if (selectedJobFilter !== 'ALL') {
          const targetId = activeJob ? activeJob.id : selectedJobFilter;
          const targetTitle = activeJob ? activeJob.title.toLowerCase() : selectedJobFilter.toLowerCase();

          const matchesId = c.jobId && (c.jobId === targetId || c.jobId === selectedJobFilter);
          const matchesTitle = c.jobTitle && (c.jobTitle.toLowerCase() === targetTitle || c.jobTitle.toLowerCase() === selectedJobFilter.toLowerCase());

          if (!matchesId && !matchesTitle) {
            return false;
          }
        }
        // Stage filter: hide REJECTED bucket by default unless REJECTED is specifically selected
        if (selectedStageFilter === 'REJECTED') {
          if (c.stage !== 'REJECTED') return false;
        } else if (selectedStageFilter !== 'ALL') {
          if (c.stage !== selectedStageFilter) return false;
        } else {
          // Default 'ALL': Exclude rejected candidates from active recruitment pipeline
          if (c.stage === 'REJECTED') return false;
        }
        return true;
      })
      .sort((a, b) => {
        if (sortBy === 'newest') {
          return new Date(b.createdAt || 0).getTime() - new Date(a.createdAt || 0).getTime();
        }
        if (sortBy === 'oldest') {
          return new Date(a.createdAt || 0).getTime() - new Date(b.createdAt || 0).getTime();
        }
        if (sortBy === 'rating') {
          return (b.rating || 0) - (a.rating || 0);
        }
        if (sortBy === 'name') {
          return (a.candidateName || '').localeCompare(b.candidateName || '');
        }
        return 0;
      });
  }, [candidates, searchQuery, selectedJobFilter, selectedStageFilter, sortBy, activeJob]);

  // Hide rejected bucket by default; show it only if selectedStageFilter === 'REJECTED'
  const displayedStages = useMemo(() => {
    if (selectedStageFilter === 'REJECTED') {
      return stages.filter((s) => s.code === 'REJECTED');
    }
    if (selectedStageFilter !== 'ALL') {
      return stages.filter((s) => s.code === selectedStageFilter);
    }
    // Default 'ALL': Display active 5 pipeline stages, hiding REJECTED
    return stages.filter((s) => s.code !== 'REJECTED');
  }, [stages, selectedStageFilter]);

  const formatDate = (dateStr?: string) => {
    if (!dateStr) return 'Recently';
    try {
      const d = new Date(dateStr);
      return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
    } catch {
      return dateStr;
    }
  };

  return (
    <DashboardLayout role="EMPLOYER">
      <div className="space-y-6">
        {/* Top Breadcrumb */}
        <Link href="/employer/dashboard" className="inline-flex items-center gap-2 text-xs font-semibold theme-muted hover:text-indigo-500 transition-colors">
          <ArrowLeft className="w-4 h-4" /> Back to Employer Dashboard
        </Link>

        {/* Header with Title and View Switcher */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-extrabold theme-text tracking-tight">Applicant ATS Kanban Pipeline</h1>
            <p className="text-xs theme-muted mt-0.5">Track, evaluate, and transition applicants across recruitment stages</p>
          </div>

          {/* View Mode Toggle Switcher */}
          <div className="flex items-center gap-2">
            <div className="inline-flex p-1 rounded-xl bg-slate-100 dark:bg-slate-900 border theme-border">
              <button
                onClick={() => setViewMode('kanban')}
                className={`px-3.5 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 transition-all cursor-pointer ${
                  viewMode === 'kanban'
                    ? 'bg-indigo-600 text-white shadow-xs'
                    : 'theme-muted hover:theme-text'
                }`}
              >
                <LayoutGrid className="w-3.5 h-3.5" />
                <span>Kanban Board</span>
              </button>
              <button
                onClick={() => setViewMode('external')}
                className={`px-3.5 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 transition-all cursor-pointer ${
                  viewMode === 'external'
                    ? 'bg-indigo-600 text-white shadow-xs'
                    : 'theme-muted hover:theme-text'
                }`}
              >
                <LayoutGrid className="w-3.5 h-3.5" />
                <span>External Clicks ({externalClicks.identified.length + externalClicks.unknown.length})</span>
              </button>
              <button
                onClick={() => setViewMode('list')}
                className={`px-3.5 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 transition-all cursor-pointer ${
                  viewMode === 'list'
                    ? 'bg-indigo-600 text-white shadow-xs'
                    : 'theme-muted hover:theme-text'
                }`}
              >
                <List className="w-3.5 h-3.5" />
                <span>List View</span>
              </button>
            </div>
          </div>
        </div>

        {/* Quick Stage Metric Pills Strip */}
        <div className="flex items-center gap-2 overflow-x-auto pb-1 text-xs">
          <button
            onClick={() => setSelectedStageFilter('ALL')}
            className={`px-3 py-1.5 rounded-xl font-bold flex items-center gap-2 transition-all cursor-pointer whitespace-nowrap ${
              selectedStageFilter === 'ALL'
                ? 'bg-indigo-600 text-white shadow-xs'
                : 'bg-white dark:bg-slate-900 border theme-border theme-text hover:border-indigo-500'
            }`}
          >
            <span>Active Pipeline</span>
            <span className={`text-[10px] px-1.5 py-0.2 rounded-full font-extrabold ${
              selectedStageFilter === 'ALL' ? 'bg-white/20 text-white' : 'bg-slate-100 dark:bg-slate-800 theme-muted'
            }`}>
              {candidates.filter((c) => c.stage !== 'REJECTED').length}
            </span>
          </button>

          {stages.filter((s) => s.code !== 'REJECTED').map((stg) => {
            const count = candidates.filter((c) => c.stage === stg.code).length;
            const isSelected = selectedStageFilter === stg.code;
            return (
              <button
                key={stg.code}
                onClick={() => setSelectedStageFilter(isSelected ? 'ALL' : stg.code)}
                className={`px-3 py-1.5 rounded-xl font-bold flex items-center gap-2 transition-all cursor-pointer whitespace-nowrap ${
                  isSelected
                    ? 'bg-indigo-600 text-white shadow-xs'
                    : 'bg-white dark:bg-slate-900 border theme-border theme-text hover:border-indigo-500'
                }`}
              >
                <div className={`w-2 h-2 rounded-full ${stg.color}`} />
                <span>{stg.title}</span>
                <span className={`text-[10px] px-1.5 py-0.2 rounded-full font-extrabold ${
                  isSelected ? 'bg-white/20 text-white' : 'bg-slate-100 dark:bg-slate-800 theme-muted'
                }`}>
                  {count}
                </span>
              </button>
            );
          })}

          <div className="h-4 w-px bg-slate-200 dark:bg-slate-700 mx-1 flex-shrink-0" />

          {/* Rejected Pill - Click to reveal/hide Rejected Bucket */}
          {(() => {
            const count = candidates.filter((c) => c.stage === 'REJECTED').length;
            const isSelected = selectedStageFilter === 'REJECTED';
            return (
              <button
                type="button"
                onClick={() => setSelectedStageFilter(isSelected ? 'ALL' : 'REJECTED')}
                className={`px-3 py-1.5 rounded-xl font-bold flex items-center gap-2 transition-all cursor-pointer whitespace-nowrap flex-shrink-0 ${
                  isSelected
                    ? 'bg-rose-600 text-white shadow-xs'
                    : 'bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-900/60 text-rose-600 dark:text-rose-400 hover:bg-rose-100 dark:hover:bg-rose-900/40'
                }`}
                title="View Hidden Rejected Applicants"
              >
                <UserX className="w-3.5 h-3.5" />
                <span>Rejected</span>
                <span className={`text-[10px] px-1.5 py-0.2 rounded-full font-extrabold ${
                  isSelected ? 'bg-white/20 text-white' : 'bg-rose-200 dark:bg-rose-900 text-rose-800 dark:text-rose-200'
                }`}>
                  {count}
                </span>
              </button>
            );
          })()}
        </div>

        {/* Search, Filter, and Sort Toolbar */}
        <div className="glass-card rounded-2xl p-4 border-slate-200 dark:border-slate-800 flex flex-col md:flex-row items-center justify-between gap-3">
          <div className="relative w-full md:w-80">
            <Search className="absolute left-3 top-2.5 w-4 h-4 theme-muted" />
            <input
              type="text"
              placeholder="Search candidate, job, email, role..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-9 pr-3.5 py-2 rounded-xl border theme-border theme-input theme-text text-xs outline-none focus:border-indigo-500 font-medium"
            />
            {searchQuery && (
              <button onClick={() => setSearchQuery('')} className="absolute right-3 top-2.5 theme-muted hover:theme-text">
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2 w-full md:w-auto">
            {/* Job Filter Dropdown */}
            <div className="w-56">
              <SearchableSelect
                value={activeJob ? activeJob.id : selectedJobFilter}
                onChange={(val) => setSelectedJobFilter(val || 'ALL')}
                placeholder={`All Jobs (${candidates.length})`}
                searchPlaceholder="Search jobs..."
                icon={<Briefcase className="w-3.5 h-3.5 text-indigo-500" />}
                options={[
                  { value: 'ALL', label: `All Jobs (${candidates.length})` },
                  ...jobOptions.map((j) => ({
                    value: j.id,
                    label: `${j.title} (${j.count})`,
                  })),
                ]}
              />
            </div>

            {/* Stage Filter Dropdown */}
            <div className="flex items-center gap-1.5 text-xs">
              <Filter className="w-3.5 h-3.5 theme-muted hidden sm:block" />
              <select
                value={selectedStageFilter}
                onChange={(e) => setSelectedStageFilter(e.target.value)}
                className="px-2.5 py-2 rounded-xl border theme-border theme-input theme-text text-xs outline-none font-semibold cursor-pointer"
              >
                <option value="ALL">Active Pipeline ({candidates.filter((c) => c.stage !== 'REJECTED').length})</option>
                {stages.map((s) => (
                  <option key={s.code} value={s.code}>
                    {s.title} ({candidates.filter((c) => c.stage === s.code).length})
                  </option>
                ))}
              </select>
            </div>

            {selectedJobFilter !== 'ALL' && (
              <button
                type="button"
                onClick={() => {
                  const headers = [
                    'Name',
                    'Designation',
                    'Email',
                    'Mobile',
                    'Address',
                    'Current CTC',
                    'Expected CTC',
                    'Skills',
                    'Location',
                    'Year of Exp',
                    'Experience',
                    'Project',
                    'Current Company',
                    'Notice Period',
                  ];
                  const esc = (v: any) => `"${String(v ?? '').replace(/"/g, '""')}"`;
                  const rows = filteredCandidates.map((c: any) => [
                    c.candidateName || '',
                    c.candidateDesignation || c.candidateHeadline || '',
                    c.candidateEmail || '',
                    c.candidatePhone || '',
                    c.candidateAddress || '',
                    c.candidateCurrentSalary || c.answersJson?.currentCtc || '',
                    c.candidateExpectedSalary || c.answersJson?.expectedCtc || '',
                    c.candidateSkills || '',
                    c.candidateLocation || '',
                    c.candidateExperienceYears ?? '',
                    c.candidateExperience || '',
                    c.candidateProjects || '',
                    c.candidateCurrentCompany || '',
                    c.candidateNoticePeriod || '',
                  ].map(esc).join(','));
                  const csvContent = '\uFEFF' + [headers.map(esc).join(','), ...rows].join('\n');
                  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
                  const url = URL.createObjectURL(blob);
                  const a = document.createElement('a');
                  const jobName = (activeJob?.title || 'Job').replace(/[^a-zA-Z0-9_-]+/g, '_');
                  a.href = url;
                  a.download = `${jobName}_Candidates.csv`;
                  a.click();
                  URL.revokeObjectURL(url);
                }}
                className="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs shadow-sm transition-all cursor-pointer flex items-center gap-1.5"
              >
                <span>Export Excel ({filteredCandidates.length})</span>
              </button>
            )}

            {/* Sort Dropdown */}
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as any)}
              className="px-2.5 py-2 rounded-xl border theme-border theme-input theme-text text-xs outline-none font-semibold cursor-pointer"
            >
              <option value="newest">Newest First</option>
              <option value="oldest">Oldest First</option>
              <option value="rating">Highest Rated</option>
              <option value="name">Candidate Name A-Z</option>
            </select>
          </div>
        </div>

        {/* Active Job Filter Indicator Bar */}
        {selectedJobFilter !== 'ALL' && (
          <div className="flex flex-wrap items-center justify-between gap-3 p-3.5 rounded-2xl bg-indigo-50/90 dark:bg-indigo-950/40 border border-indigo-200/80 dark:border-indigo-800/80 text-xs shadow-xs animate-in fade-in">
            <div className="flex items-center gap-2.5">
              <div className="p-2 rounded-xl bg-indigo-600 text-white shadow-xs">
                <Briefcase className="w-3.5 h-3.5" />
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="theme-muted font-medium">Filtering applicants for:</span>
                <span className="font-extrabold text-indigo-700 dark:text-indigo-300">
                  {activeJob?.title || selectedJobFilter}
                </span>
                <span className="px-2 py-0.5 rounded-full bg-indigo-600 text-white text-[10px] font-black">
                  {filteredCandidates.length} applicant{filteredCandidates.length === 1 ? '' : 's'}
                </span>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setSelectedJobFilter('ALL')}
              className="inline-flex items-center gap-1.5 font-bold text-indigo-600 dark:text-indigo-400 hover:text-indigo-800 dark:hover:text-indigo-200 transition-colors cursor-pointer bg-white dark:bg-slate-900 px-3 py-1.5 rounded-xl border theme-border shadow-2xs hover:bg-slate-50 dark:hover:bg-slate-800"
            >
              <span>View all jobs ({candidates.length})</span>
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {/* Rejected Mode Banner Notice */}
        {selectedStageFilter === 'REJECTED' && (
          <div className="flex flex-wrap items-center justify-between gap-3 p-3.5 rounded-2xl bg-rose-50/90 dark:bg-rose-950/40 border border-rose-200/80 dark:border-rose-800/80 text-xs shadow-xs animate-in fade-in">
            <div className="flex items-center gap-2.5">
              <div className="p-2 rounded-xl bg-rose-600 text-white shadow-xs">
                <UserX className="w-3.5 h-3.5" />
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-extrabold text-rose-700 dark:text-rose-300">
                  Viewing Rejected Candidates Bucket
                </span>
                <span className="px-2 py-0.5 rounded-full bg-rose-600 text-white text-[10px] font-black">
                  {filteredCandidates.length} candidate{filteredCandidates.length === 1 ? '' : 's'}
                </span>
                <span className="theme-muted text-[11px] hidden sm:inline">
                  (Hidden from active pipeline by default)
                </span>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setSelectedStageFilter('ALL')}
              className="inline-flex items-center gap-1.5 font-bold text-rose-700 dark:text-rose-300 hover:text-rose-900 dark:hover:text-rose-100 transition-colors cursor-pointer bg-white dark:bg-slate-900 px-3 py-1.5 rounded-xl border theme-border shadow-2xs hover:bg-slate-50 dark:hover:bg-slate-800"
            >
              <span>Back to Active Pipeline</span>
              <ArrowLeft className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {/* Loading State */}
        {loading ? (
          <div className="py-20 text-center theme-muted text-xs flex items-center justify-center gap-2">
            <Loader2 className="w-5 h-5 animate-spin text-indigo-500" />
            <span>Loading candidates & recruitment pipeline...</span>
          </div>
        ) : filteredCandidates.length === 0 ? (
          <div className="glass-card rounded-2xl p-12 text-center space-y-3 border-slate-200 dark:border-slate-800">
            <User className="w-10 h-10 text-slate-400 mx-auto opacity-50" />
            <h3 className="text-sm font-bold theme-text">No applicants found matching criteria</h3>
            <p className="text-xs theme-muted max-w-sm mx-auto">
              Try adjusting your search query, selecting "All Jobs", or resetting the stage filters.
            </p>
            <button
              onClick={() => {
                setSearchQuery('');
                setSelectedJobFilter('ALL');
                setSelectedStageFilter('ALL');
              }}
              className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold transition-all cursor-pointer shadow-xs inline-flex items-center gap-1.5"
            >
              Reset Filters
            </button>
          </div>
        ) : viewMode === 'external' ? (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Bucket 1: Identified Candidate */}
            <div className="p-5 rounded-2xl border theme-border theme-surface space-y-4">
              <div className="flex items-center justify-between border-b theme-border pb-3">
                <div>
                  <h3 className="text-sm font-black theme-text">Identified Candidate</h3>
                  <p className="text-[11px] theme-muted">Logged-in candidates who clicked Apply on company website</p>
                </div>
                <span className="px-2.5 py-1 rounded-full bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 text-xs font-black">
                  {externalClicks.identified.length}
                </span>
              </div>
              {externalClicks.identified.length === 0 ? (
                <p className="text-xs theme-muted py-6 text-center">No identified external apply clicks yet.</p>
              ) : (
                <div className="space-y-3 max-h-[540px] overflow-y-auto pr-1">
                  {externalClicks.identified.map((c) => (
                    <div key={c.id} className="p-3.5 rounded-xl border theme-border bg-slate-50/60 dark:bg-slate-900/50 space-y-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-black theme-text">{c.candidateName || 'Candidate'}</span>
                        <span className="text-[10px] theme-muted">{new Date(c.createdAt).toLocaleString()}</span>
                      </div>
                      <div className="text-[11px] text-indigo-600 dark:text-indigo-400 font-semibold">{c.candidateEmail}</div>
                      <div className="text-[11px] theme-muted">Job: <span className="font-bold theme-text">{c.jobTitle}</span></div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Bucket 2: Unknown Candidate */}
            <div className="p-5 rounded-2xl border theme-border theme-surface space-y-4">
              <div className="flex items-center justify-between border-b theme-border pb-3">
                <div>
                  <h3 className="text-sm font-black theme-text">Unknown Candidate</h3>
                  <p className="text-[11px] theme-muted">Guest visitors who clicked Apply on company website</p>
                </div>
                <span className="px-2.5 py-1 rounded-full bg-amber-500/10 text-amber-600 dark:text-amber-400 text-xs font-black">
                  {externalClicks.unknown.length}
                </span>
              </div>
              {externalClicks.unknown.length === 0 ? (
                <p className="text-xs theme-muted py-6 text-center">No unknown external apply clicks yet.</p>
              ) : (
                <div className="space-y-3 max-h-[540px] overflow-y-auto pr-1">
                  {externalClicks.unknown.map((c) => (
                    <div key={c.id} className="p-3.5 rounded-xl border theme-border bg-slate-50/60 dark:bg-slate-900/50 space-y-1.5">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-black text-amber-600 dark:text-amber-400">Guest / Unknown</span>
                        <span className="text-[10px] theme-muted">{new Date(c.createdAt).toLocaleString()}</span>
                      </div>
                      <div className="text-[11px] theme-muted">Job: <span className="font-bold theme-text">{c.jobTitle}</span></div>
                      <div className="flex flex-wrap gap-2 text-[10px] pt-1">
                        <span className="px-2 py-0.5 rounded bg-slate-200/70 dark:bg-slate-800 font-bold theme-text">IP: {c.ipAddress || 'Unknown'}</span>
                        <span className="px-2 py-0.5 rounded bg-slate-200/70 dark:bg-slate-800 font-bold theme-text">{c.deviceType || 'Desktop'} • {c.browser || 'Browser'} • {c.os || 'OS'}</span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        ) : viewMode === 'list' ? (
          /* ========================================================= */
          /* LIST VIEW: HIGH-DENSITY APPLICANT ATS TABLE              */
          /* ========================================================= */
          <div className="glass-card rounded-2xl border-slate-200 dark:border-slate-800 overflow-hidden shadow-xs">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 dark:bg-slate-900/90 border-b theme-border text-slate-500 dark:text-slate-400 text-[10px] uppercase font-black tracking-wider">
                  <tr>
                    <th className="py-3.5 px-4">Candidate</th>
                    <th className="py-3.5 px-4">Applied Job</th>
                    <th className="py-3.5 px-4">Rating</th>
                    <th className="py-3.5 px-4">Current ATS Stage</th>
                    <th className="py-3.5 px-4">Applied Date</th>
                    <th className="py-3.5 px-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y theme-border">
                  {filteredCandidates.map((c) => {
                    const currentStageObj = stages.find((s) => s.code === c.stage) || stages[0];
                    const initials = (c.candidateName || 'Candidate')
                      .split(' ')
                      .map((n: string) => n[0])
                      .slice(0, 2)
                      .join('')
                      .toUpperCase();

                    return (
                      <tr key={c.id} className="hover:bg-slate-50/60 dark:hover:bg-slate-900/60 transition-colors">
                        {/* Candidate Name & Contact */}
                        <td className="py-3 px-4">
                          <div className="flex items-center gap-3">
                            <div className="w-9 h-9 rounded-xl bg-gradient-to-tr from-indigo-600 to-purple-600 text-white font-extrabold text-xs flex items-center justify-center flex-shrink-0 shadow-xs">
                              {initials}
                            </div>
                            <div className="space-y-0.5 min-w-0">
                              <div className="font-extrabold text-xs theme-text truncate flex items-center gap-1.5">
                                <span>{c.candidateName}</span>
                              </div>
                              <p className="text-[11px] theme-muted truncate max-w-[200px]">
                                {c.candidateHeadline || 'Candidate'}
                              </p>
                              {(c.candidateEmail || c.candidatePhone) && (
                                <div className="flex items-center gap-2 text-[10px] text-slate-400">
                                  {c.candidateEmail && (
                                    <span className="flex items-center gap-1 truncate max-w-[150px]" title={c.candidateEmail}>
                                      <Mail className="w-2.5 h-2.5 flex-shrink-0 text-indigo-400" />
                                      {c.candidateEmail}
                                    </span>
                                  )}
                                  {c.candidatePhone && (
                                    <span className="flex items-center gap-1" title={c.candidatePhone}>
                                      <Phone className="w-2.5 h-2.5 flex-shrink-0 text-emerald-400" />
                                      {c.candidatePhone}
                                    </span>
                                  )}
                                </div>
                              )}
                            </div>
                          </div>
                        </td>

                        {/* Applied Job */}
                        <td className="py-3 px-4">
                          <div className="space-y-1">
                            <span className="font-bold text-xs theme-text block">
                              {c.jobTitle}
                            </span>
                            {c.coverLetter && (
                              <span className="text-[10px] theme-muted line-clamp-1 italic max-w-[220px]" title={c.coverLetter}>
                                "{c.coverLetter}"
                              </span>
                            )}
                          </div>
                        </td>

                        {/* Rating */}
                        <td className="py-3 px-4">
                          <div className="flex items-center gap-1 text-amber-500 font-bold text-xs">
                            <Star className="w-3.5 h-3.5 fill-amber-500" />
                            <span>{c.rating || 5}</span>
                          </div>
                        </td>

                        {/* Current Stage Dropdown */}
                        <td className="py-3 px-4">
                          <div className="inline-flex items-center">
                            <select
                              value={c.stage}
                              onChange={(e) => moveStage(c.id, e.target.value)}
                              className={`text-[11px] font-black rounded-lg px-2.5 py-1 border outline-none cursor-pointer shadow-2xs transition-all ${currentStageObj.badgeClass}`}
                            >
                              {stages.map((s) => (
                                <option key={s.code} value={s.code} className="bg-white dark:bg-slate-900 text-slate-900 dark:text-white">
                                  {s.title}
                                </option>
                              ))}
                            </select>
                          </div>
                        </td>

                        {/* Applied Date */}
                        <td className="py-3 px-4 text-xs theme-muted whitespace-nowrap">
                          <span className="flex items-center gap-1">
                            <Calendar className="w-3 h-3 theme-muted" />
                            {formatDate(c.createdAt)}
                          </span>
                        </td>

                        {/* Actions */}
                        <td className="py-3 px-4 text-right">
                          <div className="flex items-center justify-end gap-1.5">
                            {c.resumeUrlSnapshot && (
                              <button
                                type="button"
                                onClick={() => void downloadResumeDirect(c.resumeUrlSnapshot, `${c.candidateName || 'Candidate'}_Resume`)}
                                className="px-2.5 py-1 rounded-lg border theme-border theme-text hover:bg-slate-100 dark:hover:bg-slate-800 text-[11px] font-bold flex items-center gap-1 shadow-xs transition-colors cursor-pointer"
                                title="Download Candidate Resume"
                              >
                                <Download className="w-3 h-3 text-indigo-500" />
                                <span>CV</span>
                              </button>
                            )}
                            <button
                              onClick={() => handleOpenInfoModal(c)}
                              className="px-3 py-1 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-[11px] font-bold flex items-center gap-1 shadow-xs transition-all cursor-pointer"
                              title="View Full Candidate Profile & Screening Evaluation"
                            >
                              <Eye className="w-3 h-3" />
                              <span>Evaluate</span>
                            </button>

                            {c.stage !== 'REJECTED' ? (
                              <button
                                type="button"
                                onClick={() => moveStage(c.id, 'REJECTED')}
                                className="px-2.5 py-1 rounded-lg border border-rose-200 dark:border-rose-900/50 bg-rose-50 dark:bg-rose-950/30 text-rose-600 dark:text-rose-400 hover:bg-rose-100 dark:hover:bg-rose-900/50 text-[11px] font-bold flex items-center gap-1 shadow-2xs transition-colors cursor-pointer"
                                title="Reject Candidate Profile"
                              >
                                <UserX className="w-3 h-3 text-rose-500" />
                                <span>Reject</span>
                              </button>
                            ) : (
                              <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-rose-100 dark:bg-rose-950/60 text-rose-600 dark:text-rose-400">
                                Rejected
                              </span>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* List Footer Summary */}
            <div className="p-3 bg-slate-50 dark:bg-slate-900/60 border-t theme-border flex items-center justify-between text-xs theme-muted">
              <span>Showing {filteredCandidates.length} of {candidates.length} total applicants</span>
              <span className="font-semibold text-indigo-500">Recruiter ATS Pipeline Live</span>
            </div>
          </div>
        ) : (
          /* ========================================================= */
          /* KANBAN BOARD: ACTIVE STAGES GRID (REJECTED HIDDEN BY DEFAULT) */
          /* ========================================================= */
          <div className={`grid gap-4 overflow-x-auto pb-6 ${
            displayedStages.length === 1
              ? 'grid-cols-1 max-w-md'
              : 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5'
          }`}>
            {displayedStages.map((stg) => {
              const stageCandidates = filteredCandidates.filter((c) => c.stage === stg.code);
              return (
                <div key={stg.code} className="glass-card rounded-2xl p-4 border-slate-200 dark:border-slate-800 space-y-4 min-w-[230px]">
                  <div className="flex items-center justify-between pb-2 border-b border-slate-200 dark:border-slate-800">
                    <span className="text-xs font-bold text-slate-900 dark:text-white flex items-center gap-2">
                      <div className={`w-2.5 h-2.5 rounded-full ${stg.color}`} /> {stg.title}
                    </span>
                    <span className="text-[10px] px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 font-bold">
                      {stageCandidates.length}
                    </span>
                  </div>

                  <div className="space-y-3">
                    {stageCandidates.length === 0 ? (
                      <div className="py-6 text-center text-[11px] theme-muted border-2 border-dashed border-slate-200 dark:border-slate-800 rounded-xl">
                        No candidates in this stage
                      </div>
                    ) : (
                      stageCandidates.map((c) => (
                        <div
                          key={c.id}
                          className="p-3 rounded-xl bg-white dark:bg-slate-900/90 border border-slate-200 dark:border-slate-800 shadow-sm space-y-2 hover:border-indigo-400 transition-all"
                        >
                          <div className="flex items-center justify-between">
                            <span className="text-xs font-bold text-slate-900 dark:text-white truncate max-w-[140px]">
                              {c.candidateName}
                            </span>
                            <div className="flex items-center text-amber-500 text-[10px] font-bold">
                              <Star className="w-3 h-3 fill-amber-500 mr-0.5" /> {c.rating || 5}
                            </div>
                          </div>
                          <p className="text-[11px] text-slate-500 dark:text-slate-400 line-clamp-2">
                            {c.candidateHeadline || c.jobTitle}
                          </p>

                          {c.candidateEmail && (
                            <p className="text-[10px] text-slate-400 truncate">
                              {c.candidateEmail}
                            </p>
                          )}

                          <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100 dark:border-slate-800/80">
                            <div className="flex items-center gap-2 whitespace-nowrap">
                              {c.candidateId ? (
                                <a
                                  href={`/employer/candidates/${c.candidateId}`}
                                  target="_blank"
                                  rel="noreferrer"
                                  className="text-[10px] font-bold text-indigo-500 hover:text-indigo-600 flex items-center gap-1 cursor-pointer"
                                  title="Open Candidate Profile in New Tab (-1 Resume DB Credit)"
                                >
                                  <ExternalLink className="w-3 h-3" /> View Profile
                                </a>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() => handleOpenInfoModal(c)}
                                  className="text-[10px] font-bold text-indigo-500 hover:text-indigo-600 flex items-center gap-1 cursor-pointer"
                                  title="View Candidate Application"
                                >
                                  <HelpCircle className="w-3 h-3" /> Evaluate
                                </button>
                              )}
                              <button
                                type="button"
                                onClick={() => handleOpenInfoModal(c)}
                                className="text-[10px] font-bold text-slate-500 hover:text-indigo-600 cursor-pointer"
                                title="View Screening Answers & Evaluation"
                              >
                                Answers
                              </button>
                            </div>

                            <div className="flex items-center gap-1 min-w-0 max-w-full">
                              {c.stage !== 'REJECTED' && (
                                <button
                                  type="button"
                                  onClick={() => moveStage(c.id, 'REJECTED')}
                                  className="p-1 rounded-md text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/40 hover:text-rose-600 transition-colors shrink-0"
                                  title="Reject Candidate"
                                >
                                  <UserX className="w-3.5 h-3.5" />
                                </button>
                              )}
                              <select
                                value={c.stage}
                                onChange={(e) => moveStage(c.id, e.target.value)}
                                className={`text-[10px] rounded px-1.5 py-0.5 outline-none cursor-pointer font-bold border transition-colors max-w-[110px] min-w-0 truncate ${
                                  c.stage === 'REJECTED'
                                    ? 'bg-rose-50 dark:bg-rose-950/50 border-rose-300 dark:border-rose-800 text-rose-600 dark:text-rose-400'
                                    : 'bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200'
                                }`}
                              >
                                {stages.map((s) => (
                                  <option key={s.code} value={s.code}>{s.title}</option>
                                ))}
                              </select>
                            </div>
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Recruiter Evaluation Info Modal */}
      {selectedCandidate && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 backdrop-blur-sm p-3 sm:p-4 md:p-6 overflow-y-auto animate-fade-in">
          <div className="relative w-full max-w-2xl max-h-[90vh] my-auto flex flex-col bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl shadow-2xl overflow-hidden theme-modal animate-in fade-in zoom-in-95">
            <div className="flex-shrink-0 p-4 sm:p-6 border-b theme-border flex items-start justify-between gap-3 bg-inherit">
              <div className="min-w-0 flex-1 truncate">
                <span className="text-[10px] font-black px-2.5 py-0.5 rounded-full bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 uppercase tracking-wider">
                  CamzyJobs ATS Evaluation
                </span>
                <h3 className="text-lg font-black theme-text mt-1 truncate">{selectedCandidate.candidateName}</h3>
                <p className="text-xs theme-muted truncate">Applied for: <strong className="theme-text">{selectedCandidate.jobTitle}</strong></p>
                {(selectedCandidate.candidateEmail || selectedCandidate.candidatePhone) && (
                  <div className="flex flex-wrap items-center gap-3 text-xs theme-muted pt-1">
                    {selectedCandidate.candidateEmail && (
                      <span className="flex items-center gap-1">
                        <Mail className="w-3 h-3 text-indigo-500" /> {selectedCandidate.candidateEmail}
                      </span>
                    )}
                    {selectedCandidate.candidatePhone && (
                      <span className="flex items-center gap-1">
                        <Phone className="w-3 h-3 text-emerald-500" /> {selectedCandidate.candidatePhone}
                      </span>
                    )}
                  </div>
                )}
              </div>
              <button
                type="button"
                onClick={() => setSelectedCandidate(null)}
                className="flex-shrink-0 p-1.5 rounded-xl theme-muted hover:theme-text hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                aria-label="Close modal"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {loadingProfile ? (
              <div className="py-12 text-center text-xs theme-muted flex items-center justify-center gap-2">
                <Loader2 className="w-5 h-5 animate-spin text-indigo-500" />
                <span>Loading full candidate profile history...</span>
              </div>
            ) : (
              <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-4">
                {/* Resume Attachment Box */}
                <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border theme-border flex items-center justify-between text-xs">
                  <div className="flex items-center space-x-2">
                    <FileText className="w-4.5 h-4.5 text-indigo-500" />
                    <div>
                      <p className="font-bold theme-text">Candidate Resume Snapshot</p>
                      <p className="text-[11px] theme-muted">{selectedCandidate.resumeUrlSnapshot || 'resume.pdf'}</p>
                    </div>
                  </div>
                  <div className="flex items-center space-x-2">
                    <button
                      type="button"
                      onClick={() => handleOpenEmailModal(selectedCandidate)}
                      className="px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-[11px] flex items-center gap-1 shadow-sm cursor-pointer"
                      title="Send Interview Invite or Email to Candidate"
                    >
                      <Send className="w-3 h-3" /> Email / Invite
                    </button>
                    {selectedCandidate.resumeUrlSnapshot && (
                      <button
                        type="button"
                        onClick={() => void downloadResumeDirect(selectedCandidate.resumeUrlSnapshot, `${selectedCandidate.candidateName || 'Candidate'}_Resume`)}
                        className="px-3 py-1.5 rounded-lg border theme-border font-bold text-[11px] theme-text hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center gap-1 transition-all cursor-pointer"
                      >
                        <Download className="w-3 h-3" /> Download Resume
                      </button>
                    )}
                  </div>
                </div>

                {/* Recruiter Screening Answers */}
                {selectedCandidate.answersJson && Object.keys(selectedCandidate.answersJson).length > 0 && (
                  <div className="p-4 rounded-xl border theme-border bg-indigo-50/20 dark:bg-indigo-950/20 space-y-2">
                    <h4 className="text-xs font-black theme-text uppercase tracking-wider flex items-center gap-1.5">
                      <HelpCircle className="w-4 h-4 text-indigo-500" /> Screening Questionnaire Responses
                    </h4>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs pt-1">
                      {Object.entries(selectedCandidate.answersJson).map(([k, v]) => (
                        <div key={k} className="p-2.5 rounded-lg bg-white dark:bg-slate-900 border theme-border">
                          <span className="text-[10px] theme-muted block font-bold capitalize">{k.replace(/([A-Z])/g, ' $1')}</span>
                          <span className="font-semibold theme-text text-xs">{String(v)}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Cover Letter */}
                {selectedCandidate.coverLetter && (
                  <div className="space-y-1">
                    <h4 className="text-xs font-bold theme-text">Cover Note to Hiring Manager</h4>
                    <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-900 border theme-border text-xs theme-text leading-relaxed">
                      "{selectedCandidate.coverLetter}"
                    </div>
                  </div>
                )}

                {/* Detailed Work Experience History */}
                {candidateProfileData?.experience && candidateProfileData.experience.length > 0 && (
                  <div className="space-y-2 pt-2 border-t theme-border">
                    <h4 className="text-xs font-black theme-text uppercase tracking-wider flex items-center gap-1.5">
                      <Briefcase className="w-4 h-4 text-indigo-500" /> Work Experience History ({candidateProfileData.experience.length})
                    </h4>
                    <div className="space-y-2">
                      {candidateProfileData.experience.map((exp: any, idx: number) => (
                        <div key={idx} className="p-3 rounded-xl border theme-border bg-slate-50/50 dark:bg-slate-900/50 text-xs space-y-1">
                          <div className="flex justify-between font-bold theme-text">
                            <span>{exp.designation || exp.title}</span>
                            <span className="text-indigo-500">{exp.companyName || exp.company}</span>
                          </div>
                          <p className="text-[11px] theme-muted">
                            {exp.startDate || exp.startYear} – {exp.isCurrentJob || exp.isCurrent ? 'Present' : exp.endDate || exp.endYear || exp.year} {exp.location && `• ${exp.location}`}
                          </p>
                          {(exp.jobSummary || exp.rolesAndResponsibilities || exp.description) && (
                            <p className="text-[11px] theme-text pt-0.5 leading-relaxed">
                              {exp.jobSummary || exp.rolesAndResponsibilities || exp.description}
                            </p>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Education & Qualifications */}
                {candidateProfileData?.education && candidateProfileData.education.length > 0 && (
                  <div className="space-y-2 pt-2 border-t theme-border">
                    <h4 className="text-xs font-black theme-text uppercase tracking-wider flex items-center gap-1.5">
                      <GraduationCap className="w-4 h-4 text-indigo-500" /> Education ({candidateProfileData.education.length})
                    </h4>
                    <div className="space-y-2">
                      {candidateProfileData.education.map((edu: any, idx: number) => (
                        <div key={idx} className="p-3 rounded-xl border theme-border bg-slate-50/50 dark:bg-slate-900/50 text-xs space-y-1">
                          <div className="flex justify-between font-bold theme-text">
                            <span>{edu.degree} {edu.fieldOfStudy && `in ${edu.fieldOfStudy}`}</span>
                            <span className="text-indigo-500">{edu.institution}</span>
                          </div>
                          <p className="text-[11px] theme-muted">
                            {edu.startYear ? `${edu.startYear} – ` : ''}{edu.endYear || edu.year} {(edu.grade || edu.result) && `• Grade: ${edu.grade || edu.result}`}
                          </p>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Certifications */}
                {candidateProfileData?.certifications && candidateProfileData.certifications.length > 0 && (
                  <div className="space-y-2 pt-2 border-t theme-border">
                    <h4 className="text-xs font-black theme-text uppercase tracking-wider flex items-center gap-1.5">
                      <Award className="w-4 h-4 text-indigo-500" /> Certifications ({candidateProfileData.certifications.length})
                    </h4>
                    <div className="space-y-2">
                      {candidateProfileData.certifications.map((cert: any, idx: number) => (
                        <div key={idx} className="p-3 rounded-xl border theme-border bg-slate-50/50 dark:bg-slate-900/50 text-xs flex justify-between items-center">
                          <div>
                            <p className="font-bold theme-text">{cert.title}</p>
                            <p className="text-[11px] theme-muted">{cert.issuingOrganization}</p>
                          </div>
                          {cert.credentialUrl && (
                            <a href={cert.credentialUrl} target="_blank" rel="noreferrer" className="text-[11px] font-bold text-indigo-500 hover:underline">
                              Verify ↗
                            </a>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}

            <div className="flex-shrink-0 p-4 sm:p-5 border-t theme-border flex flex-wrap items-center justify-between gap-3 bg-slate-50/50 dark:bg-slate-900/50">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs theme-muted font-bold">Stage:</span>
                <select
                  value={selectedCandidate.stage}
                  onChange={(e) => {
                    const newStage = e.target.value;
                    moveStage(selectedCandidate.id, newStage);
                    setSelectedCandidate({ ...selectedCandidate, stage: newStage });
                  }}
                  className={`text-xs rounded-xl px-2.5 py-1.5 font-bold outline-none cursor-pointer border shadow-2xs ${
                    selectedCandidate.stage === 'REJECTED'
                      ? 'bg-rose-50 dark:bg-rose-950/40 border-rose-300 dark:border-rose-800 text-rose-600 dark:text-rose-400'
                      : 'bg-white dark:bg-slate-800 border theme-border text-slate-800 dark:text-slate-200'
                  }`}
                >
                  {stages.map((s) => (
                    <option key={s.code} value={s.code}>{s.title}</option>
                  ))}
                </select>

                {selectedCandidate.stage !== 'REJECTED' ? (
                  <button
                    type="button"
                    onClick={() => {
                      moveStage(selectedCandidate.id, 'REJECTED');
                      setSelectedCandidate({ ...selectedCandidate, stage: 'REJECTED' });
                    }}
                    className="px-3 py-1.5 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900 text-rose-600 dark:text-rose-400 font-bold text-xs hover:bg-rose-100 dark:hover:bg-rose-900/40 transition-colors flex items-center gap-1.5 cursor-pointer shadow-2xs"
                    title="Reject this candidate"
                  >
                    <UserX className="w-3.5 h-3.5 text-rose-500" />
                    <span>Reject Candidate</span>
                  </button>
                ) : (
                  <span className="px-2.5 py-1 rounded-xl bg-rose-500/10 border border-rose-500/20 text-rose-600 dark:text-rose-400 font-extrabold text-xs flex items-center gap-1">
                    <UserX className="w-3.5 h-3.5" /> Candidate Rejected
                  </span>
                )}
              </div>

              <button
                type="button"
                onClick={() => setSelectedCandidate(null)}
                className="px-4 py-2 rounded-xl border theme-border theme-text text-xs font-bold hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Candidate Direct Email / Interview Outreach Modal */}
      {isEmailModalOpen && selectedCandidate && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 backdrop-blur-sm p-3 sm:p-4 md:p-6 overflow-y-auto animate-fade-in">
          <div className="relative w-full max-w-lg my-auto flex flex-col bg-white dark:bg-slate-900 border theme-border rounded-2xl shadow-2xl overflow-hidden animate-in fade-in zoom-in-95">
            <div className="flex-shrink-0 p-4 sm:p-5 border-b theme-border flex items-center justify-between gap-3 bg-slate-50/50 dark:bg-slate-800/40">
              <div className="flex items-center space-x-2.5">
                <div className="w-8 h-8 rounded-xl bg-indigo-600 text-white flex items-center justify-center flex-shrink-0">
                  <Send className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-sm font-black theme-text">
                    Email Candidate: {selectedCandidate.candidateName}
                  </h3>
                  <p className="text-[11px] theme-muted">{selectedCandidate.candidateEmail || 'Direct Candidate Inbox'}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsEmailModalOpen(false)}
                className="p-1.5 rounded-xl theme-muted hover:theme-text hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSendCandidateEmail} className="p-4 sm:p-5 space-y-4 text-xs">
              {emailFeedback && (
                <div
                  className={`p-3 rounded-xl flex items-center space-x-2 font-bold text-xs ${
                    emailFeedback.type === 'success'
                      ? 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20'
                      : 'bg-rose-500/10 text-rose-600 dark:text-rose-400 border border-rose-500/20'
                  }`}
                >
                  <span>{emailFeedback.message}</span>
                </div>
              )}

              <div className="space-y-1">
                <label className="text-[11px] font-black uppercase tracking-wider theme-text block">
                  Subject Line <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={emailSubject}
                  onChange={(e) => setEmailSubject(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border theme-border theme-surface theme-text text-xs focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>

              <div className="space-y-1">
                <label className="text-[11px] font-black uppercase tracking-wider theme-text block">
                  Email Message Body <span className="text-rose-500">*</span>
                </label>
                <textarea
                  rows={6}
                  required
                  value={emailMessage}
                  onChange={(e) => setEmailMessage(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border theme-border theme-surface theme-text text-xs leading-relaxed focus:outline-none focus:ring-2 focus:ring-indigo-500 resize-none font-sans"
                />
              </div>

              <div className="flex items-center justify-end space-x-2 pt-2 border-t theme-border">
                <button
                  type="button"
                  onClick={() => setIsEmailModalOpen(false)}
                  className="px-4 py-2 rounded-xl border theme-border theme-text font-bold text-xs hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={sendingEmail}
                  className="px-5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-extrabold text-xs shadow-md shadow-indigo-600/20 transition-all flex items-center space-x-2 cursor-pointer disabled:opacity-50"
                >
                  {sendingEmail ? (
                    <>
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      <span>Sending Email...</span>
                    </>
                  ) : (
                    <>
                      <Send className="w-3.5 h-3.5" />
                      <span>Send Message</span>
                    </>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </DashboardLayout>
  );
}

export default function EmployerKanbanPage() {
  return (
    <Suspense fallback={<div className="p-16 text-center text-slate-500 text-xs animate-pulse">Loading ATS Kanban...</div>}>
      <EmployerKanbanContent />
    </Suspense>
  );
}
