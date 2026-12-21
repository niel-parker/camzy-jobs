'use client';

import React, { useState, useEffect, useCallback, useMemo, useRef, Suspense } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import {
  Search,
  MapPin,
  Briefcase,
  IndianRupee,
  Sparkles,
  Building2,
  Clock,
  ChevronRight,
  ChevronLeft,
  ChevronDown,
  CheckCircle2,
  ArrowRight,
  Bookmark,
  SlidersHorizontal,
  RotateCcw,
  Award,
  Loader2,
  Share2,
} from 'lucide-react';
import { SearchableSelect } from '../../components/SearchableSelect';
import { useTheme } from '../../context/ThemeContext';
import { LocationSearchDropdown } from '../../components/LocationSearchDropdown';
import { MultiSkillSearchInput } from '../../components/MultiSkillSearchInput';
import { ShareJobModal } from '../../components/ShareJobModal';
import { ExperienceRangeItem } from '@job-portal/sdk';
import { resolveMediaUrl } from '../../utils/media';

interface ScreeningQ {
  id: string;
  questionText: string;
  questionType: 'TEXT' | 'YES_NO' | 'CHOICE';
  options?: string[];
  isRequired?: boolean;
}

interface JobItem {
  id: string;
  title: string;
  companyName: string;
  companyLogoUrl?: string;
  companySlug: string;
  companyType: 'Product Based' | 'MNC' | 'Startup' | 'Unicorn';
  location: string;
  category: string;
  workMode: 'Remote' | 'Hybrid' | 'Onsite';
  experienceYears: string;
  salary: string;
  salaryMin: number;
  isFeatured?: boolean;
  postedAt: string;
  createdAt?: string;
  description: string;
  tags: string[];
  minExperience?: number;
  maxExperience?: number;
  matchScore?: number | null;
  screeningQuestions?: ScreeningQ[];
}

interface JobFilterState {
  skills: string[];
  keyword: string;
  location: string;
  category: string;
  workMode: string;
  expRangeId: string;
  minSalary: number;
}

const DEFAULT_FILTERS: JobFilterState = {
  skills: [],
  keyword: '',
  location: 'all',
  category: 'all',
  workMode: 'all',
  expRangeId: 'all',
  minSalary: 0,
};

const CATEGORY_OPTIONS = [
  { value: 'all', label: 'All Departments' },
  { value: 'Engineering', label: 'Engineering & Full Stack' },
  { value: 'DevOps & Architecture', label: 'DevOps & Cloud Architecture' },
  { value: 'Design & Creative', label: 'Design & UI/UX Systems' },
  { value: 'Artificial Intelligence', label: 'Artificial Intelligence & LLMs' },
  { value: 'Software Engineering', label: 'Software Engineering' },
  { value: 'Data & AI', label: 'Data & AI' },
  { value: 'Design & UX', label: 'Design & UX' },
  { value: 'DevOps & Cloud', label: 'DevOps & Cloud' },
  { value: 'Marketing', label: 'Marketing' },
  { value: 'Product Management', label: 'Product Management' },
];

function JobDirectoryContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { theme, sdk, user } = useTheme();

  // Draft Filter State (modified by inputs without triggering backend calls)
  const [selectedSkills, setSelectedSkills] = useState<string[]>([]);
  const [keyword, setKeyword] = useState('');
  const [selectedLocation, setSelectedLocation] = useState('all');
  const [selectedCategory, setSelectedCategory] = useState('all');
  const [selectedWorkMode, setSelectedWorkMode] = useState('all');
  const [selectedExpRangeId, setSelectedExpRangeId] = useState<string>('all');
  const [selectedMinSalary, setSelectedMinSalary] = useState(0);

  // Committed Filter State (updated only on initial load, Search click, or Reset click)
  const [appliedFilters, setAppliedFilters] = useState<JobFilterState>(DEFAULT_FILTERS);
  const [appliedJobIds, setAppliedJobIds] = useState<Set<string>>(new Set());

  useEffect(() => {
    if (!sdk || !user || user.role !== 'CANDIDATE') {
      setAppliedJobIds(new Set());
      return;
    }
    const candidateId = user.candidateId || user.id;
    sdk.request<any[]>(`/applications?candidateId=${candidateId}`)
      .then((apps) => {
        if (Array.isArray(apps)) {
          setAppliedJobIds(new Set(apps.map((a) => a.jobId).filter(Boolean)));
        }
      })
      .catch(() => {});
  }, [sdk, user]);
  const [sortBy, setSortBy] = useState<'relevance' | 'date' | 'salary'>('relevance');

  // Bookmark Saved & Candidate Profile State
  const [savedJobsMap, setSavedJobsMap] = useState<Record<string, boolean>>({});
  const [candidateProfile, setCandidateProfile] = useState<any>(null);
  const [shareModalJob, setShareModalJob] = useState<{ id: string; title: string; companyName?: string } | null>(null);

  // Dynamic Jobs List
  const [jobsList, setJobsList] = useState<JobItem[]>([]);
  const [isLoadingJobs, setIsLoadingJobs] = useState(true);

  // Dynamic Master Experience Ranges
  const [masterExpRanges, setMasterExpRanges] = useState<ExperienceRangeItem[]>([]);
  const [page, setPage] = useState<number>(1);
  const PAGE_SIZE = 15;
  const initializedRef = useRef(false);

  const fetchBackendJobs = useCallback(
    async (filters: JobFilterState, ranges: ExperienceRangeItem[]) => {
      setIsLoadingJobs(true);
      try {
        const loc =
          filters.location && filters.location !== 'all' && filters.location.toLowerCase() !== 'remote'
            ? filters.location.split(',')[0].trim()
            : undefined;

        const selectedRange = ranges.find((r) => r.id === filters.expRangeId);
        const minExp = selectedRange ? selectedRange.minYears : undefined;
        const maxExp = selectedRange ? selectedRange.maxYears : undefined;

        const fetched = await sdk.getJobs({
          query: filters.keyword.trim() || undefined,
          skills: filters.skills.length > 0 ? filters.skills.join(',') : undefined,
          location: loc,
          minExp,
          maxExp,
        });

        if (fetched && Array.isArray(fetched)) {
          const activeOnly = fetched.filter((j: any) => !j.isExpired && j.status !== 'EXPIRED');
          const mappedJobs: JobItem[] = activeOnly.map((j: any) => ({
            id: j.id,
            title: j.title,
            companyName: j.companyName || 'Verified Corporate Partner',
            companyLogoUrl: j.companyLogoUrl || '',
            companySlug: j.companySlug || 'company',
            companyType: 'Product Based',
            location: j.locationCity
              ? Array.from(new Set([j.locationCity, j.locationState, j.locationCountry].map((s) => (s || '').trim()).filter(Boolean))).join(', ')
              : j.location || 'Remote',
            category: j.category || j.department || 'Engineering',
            workMode: j.isRemote ? 'Remote' : 'Onsite',
            experienceYears: `${j.minExperience ?? 2} - ${j.maxExperience ?? 5} Yrs`,
            minExperience: j.minExperience ?? 0,
            maxExperience: j.maxExperience ?? 5,
            salary:
              j.isSalaryVisible && j.salaryMin
                ? `₹${Number(j.salaryMin).toLocaleString('en-IN')}${j.salaryMax ? ` - ₹${Number(j.salaryMax).toLocaleString('en-IN')}` : ''
                }`
                : 'Competitive',
            salaryMin: j.salaryMin || 0,
            isFeatured: j.isFeatured || false,
            applyType: j.applyType,
            applyUrl: j.applyUrl,
            postedAt: 'Verified Position',
            createdAt: j.createdAt,
            description: j.description,
            tags: j.skills && j.skills.length > 0 ? j.skills : [j.category || 'Tech', j.employmentType || 'Full Time'],
            screeningQuestions: j.screeningQuestions,
          }));
          setJobsList(mappedJobs);
        } else {
          setJobsList([]);
        }
      } catch (err) {
        console.warn('Backend job fetch fallback:', err);
        setJobsList([]);
      } finally {
        setIsLoadingJobs(false);
      }
    },
    [sdk],
  );

  // Initial load: load experience ranges & read URL parameters once, then execute 1 initial fetch
  useEffect(() => {
    if (initializedRef.current) return;
    initializedRef.current = true;

    let skillsFromUrl: string[] = [];
    let keywordFromUrl = '';
    const skillsParam = searchParams?.get('skills');
    const q = searchParams?.get('query') || searchParams?.get('keyword') || searchParams?.get('q');
    const loc = searchParams?.get('location') || searchParams?.get('loc') || 'all';
    const cat = searchParams?.get('category') || 'all';
    const exp = searchParams?.get('expRange') || searchParams?.get('exp') || 'all';

    if (skillsParam) {
      skillsFromUrl = skillsParam
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);
    } else if (q && q.includes(',')) {
      skillsFromUrl = q
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);
    } else if (q) {
      keywordFromUrl = q;
    }

    const initialFilters: JobFilterState = {
      skills: skillsFromUrl,
      keyword: keywordFromUrl,
      location: loc,
      category: cat,
      workMode: 'all',
      expRangeId: exp,
      minSalary: 0,
    };

    setSelectedSkills(initialFilters.skills);
    setKeyword(initialFilters.keyword);
    setSelectedLocation(initialFilters.location);
    setSelectedCategory(initialFilters.category);
    setSelectedExpRangeId(initialFilters.expRangeId);
    setAppliedFilters(initialFilters);

    async function bootstrap() {
      let ranges: ExperienceRangeItem[] = [];
      try {
        const res = await sdk.getExperienceRanges();
        if (res && Array.isArray(res)) {
          ranges = res;
          setMasterExpRanges(res);
        }
      } catch (err) {
        console.warn('Error loading master experience ranges:', err);
      }
      await fetchBackendJobs(initialFilters, ranges);
    }

    bootstrap();
  }, [searchParams, sdk, fetchBackendJobs]);

  useEffect(() => {
    async function loadCandidateSavedJobs() {
      if (!user) {
        setSavedJobsMap({});
        setCandidateProfile(null);
        return;
      }
      if (user.role !== 'CANDIDATE') {
        setCandidateProfile(null);
      }
      try {
        const candidateId = user.candidateId || user.id;
        const profile = await sdk.getCandidateProfile(candidateId);
        if (profile) {
          if (user.role === 'CANDIDATE') {
            setCandidateProfile(profile);
          }
          if (Array.isArray(profile.savedJobIds)) {
            const map: Record<string, boolean> = {};
            profile.savedJobIds.forEach((jid: string) => {
              map[jid] = true;
            });
            setSavedJobsMap(map);
          }
        }
      } catch (err) {
        console.warn('Could not fetch candidate saved jobs:', err);
      }
    }
    loadCandidateSavedJobs();
  }, [user, sdk]);

  const computeCandidateMatchScore = useCallback(
    (job: JobItem): number | null => {
      if (!user || user.role !== 'CANDIDATE' || !candidateProfile) {
        return null;
      }

      const rawSkills = candidateProfile.skills;
      const candSkills: string[] = Array.isArray(rawSkills)
        ? rawSkills.map((s: any) => String(s).trim().toLowerCase()).filter(Boolean)
        : typeof rawSkills === 'string'
          ? rawSkills
            .split(',')
            .map((s) => s.trim().toLowerCase())
            .filter(Boolean)
          : [];

      // Require real candidate skills before displaying a personalized match percentage
      if (candSkills.length === 0) {
        return null;
      }

      // 1. Skills Match (up to 65 pts)
      const jobTags = (job.tags || []).map((t) => t.toLowerCase().trim()).filter(Boolean);
      let skillPoints = 0;
      if (jobTags.length > 0) {
        const matchedTags = jobTags.filter((jt) =>
          candSkills.some((cs) => jt.includes(cs) || cs.includes(jt)),
        ).length;
        skillPoints = (matchedTags / jobTags.length) * 65;
      } else {
        const titleLower = (job.title || '').toLowerCase();
        const titleMatches = candSkills.filter((cs) => titleLower.includes(cs)).length;
        skillPoints = Math.min(65, titleMatches * 22);
      }

      // 2. Experience Match (up to 20 pts)
      let expPoints = 10;
      if (typeof candidateProfile.experienceYears === 'number') {
        const exp = candidateProfile.experienceYears;
        const minE = job.minExperience ?? 0;
        const maxE = job.maxExperience ?? 10;
        if (exp >= minE && exp <= maxE) {
          expPoints = 20;
        } else if (exp >= minE - 2 && exp <= maxE + 2) {
          expPoints = 10;
        } else {
          expPoints = 0;
        }
      }

      // 3. Location Match (up to 15 pts)
      let locPoints = 0;
      if (job.workMode === 'Remote') {
        locPoints = 15;
      } else if (Array.isArray(candidateProfile.preferredLocations) && candidateProfile.preferredLocations.length > 0) {
        const jobLocLower = (job.location || '').toLowerCase();
        const locMatched = candidateProfile.preferredLocations.some((pl: string) => {
          const city = String(pl).split(',')[0].trim().toLowerCase();
          return city && jobLocLower.includes(city);
        });
        if (locMatched) locPoints = 15;
      } else {
        locPoints = 8;
      }

      return Math.min(99, Math.max(10, Math.round(skillPoints + expPoints + locPoints)));
    },
    [user, candidateProfile],
  );

  const canShowMatchScore = useMemo(() => {
    if (!user || user.role !== 'CANDIDATE' || !candidateProfile) return false;
    const rawSkills = candidateProfile.skills;
    if (Array.isArray(rawSkills)) return rawSkills.length > 0;
    if (typeof rawSkills === 'string') return rawSkills.trim().length > 0;
    return false;
  }, [user, candidateProfile]);

  const toggleBookmark = async (id: string) => {
    if (!user) {
      router.push('/auth/login?redirect=/jobs');
      return;
    }
    const nextState = !savedJobsMap[id];
    setSavedJobsMap((prev) => ({ ...prev, [id]: nextState }));

    try {
      const candidateId = user.candidateId || user.id;
      const res = await sdk.toggleSaveJob(candidateId, id);
      if (res && typeof res.saved === 'boolean') {
        setSavedJobsMap((prev) => ({ ...prev, [id]: res.saved }));
      }
    } catch (err) {
      console.error('Failed to toggle bookmark:', err);
      setSavedJobsMap((prev) => ({ ...prev, [id]: !nextState }));
    }
  };

  const handleApplyClick = (job: any) => {
    if (job?.applyType === 'EXTERNAL' && job?.applyUrl) {
      sdk.request('/applications/external-click', {
        method: 'POST',
        body: JSON.stringify({ jobId: job.id, targetUrl: job.applyUrl }),
      }).catch(() => {});
      window.open(job.applyUrl, '_blank');
      return;
    }
    if (!user) {
      router.push(`/auth/login?redirect=/jobs/${job.id}?apply=true`);
    } else {
      router.push(`/jobs/${job.id}?apply=true`);
    }
  };

  const getCurrentDraftFilters = (): JobFilterState => ({
    skills: selectedSkills,
    keyword,
    location: selectedLocation,
    category: selectedCategory,
    workMode: selectedWorkMode,
    expRangeId: selectedExpRangeId,
    minSalary: selectedMinSalary,
  });

  const handleSearch = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const nextFilters = getCurrentDraftFilters();
    setAppliedFilters(nextFilters);
    setPage(1);

    // Sync URL query params cleanly without reloading page
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams();
      if (nextFilters.skills.length > 0) params.set('skills', nextFilters.skills.join(','));
      if (nextFilters.keyword.trim()) params.set('query', nextFilters.keyword.trim());
      if (nextFilters.expRangeId && nextFilters.expRangeId !== 'all') params.set('expRange', nextFilters.expRangeId);
      if (nextFilters.location && nextFilters.location !== 'all') params.set('location', nextFilters.location);
      if (nextFilters.category && nextFilters.category !== 'all') params.set('category', nextFilters.category);
      const qs = params.toString();
      window.history.replaceState(null, '', qs ? `/jobs?${qs}` : '/jobs');
    }

    await fetchBackendJobs(nextFilters, masterExpRanges);
  };

  const clearAllFilters = async () => {
    setSelectedSkills([]);
    setKeyword('');
    setSelectedLocation('all');
    setSelectedCategory('all');
    setSelectedWorkMode('all');
    setSelectedExpRangeId('all');
    setSelectedMinSalary(0);
    setAppliedFilters(DEFAULT_FILTERS);
    setPage(1);

    if (typeof window !== 'undefined') {
      window.history.replaceState(null, '', '/jobs');
    }

    await fetchBackendJobs(DEFAULT_FILTERS, masterExpRanges);
  };

  const hasPendingChanges = useMemo(() => {
    return (
      selectedKeywordDiff(keyword, appliedFilters.keyword) ||
      selectedLocation !== appliedFilters.location ||
      selectedCategory !== appliedFilters.category ||
      selectedWorkMode !== appliedFilters.workMode ||
      selectedExpRangeId !== appliedFilters.expRangeId ||
      selectedMinSalary !== appliedFilters.minSalary ||
      selectedSkills.join('|') !== appliedFilters.skills.join('|')
    );
  }, [
    keyword,
    selectedLocation,
    selectedCategory,
    selectedWorkMode,
    selectedExpRangeId,
    selectedMinSalary,
    selectedSkills,
    appliedFilters,
  ]);

  function selectedKeywordDiff(a: string, b: string) {
    return a.trim() !== b.trim();
  }

  // Filter & sort using ONLY committed appliedFilters
  const filteredJobs = useMemo(() => {
    return jobsList
      .filter((job) => !appliedJobIds.has(job.id))
      .filter((job) => {
        // 1. Multi-Skills Matching
        const matchesSkills = (() => {
          if (appliedFilters.skills.length === 0) return true;
          return appliedFilters.skills.some((skill) => {
            const sLower = skill.toLowerCase();
            if (job.tags && job.tags.some((t) => t.toLowerCase().includes(sLower) || sLower.includes(t.toLowerCase()))) {
              return true;
            }
            if (job.title && job.title.toLowerCase().includes(sLower)) {
              return true;
            }
            if (job.description && job.description.toLowerCase().includes(sLower)) {
              return true;
            }
            return false;
          });
        })();

        // 2. Keyword Matching
        const qLower = appliedFilters.keyword.trim().toLowerCase();
        const matchesKeyword =
          !qLower ||
          job.title.toLowerCase().includes(qLower) ||
          job.companyName.toLowerCase().includes(qLower) ||
          job.tags.some((t) => t.toLowerCase().includes(qLower)) ||
          (job.description && job.description.toLowerCase().includes(qLower)) ||
          job.location.toLowerCase().includes(qLower);

        // 3. Location Matching
        const locTerm =
          !appliedFilters.location || appliedFilters.location === 'all'
            ? ''
            : appliedFilters.location.split(',')[0].trim().toLowerCase();

        const matchesLocation =
          !locTerm ||
          job.location.toLowerCase().includes(locTerm) ||
          locTerm.includes(job.location.toLowerCase()) ||
          (locTerm === 'remote' && job.workMode === 'Remote');

        // 4. Department / Category Matching
        const catTerm =
          !appliedFilters.category || appliedFilters.category === 'all'
            ? ''
            : appliedFilters.category.toLowerCase();

        const matchesCategory = (() => {
          if (!catTerm) return true;
          const jc = job.category.toLowerCase();
          if (jc === catTerm || jc.includes(catTerm) || catTerm.includes(jc)) return true;
          const words1 = jc.split(/[\s&,/]+/);
          const words2 = catTerm.split(/[\s&,/]+/);
          return words1.some((w) => w.length >= 4 && words2.includes(w));
        })();

        // 5. Work Mode Matching
        const matchesWorkMode =
          appliedFilters.workMode === 'all' || job.workMode === appliedFilters.workMode;

        // 6. Experience Matching
        const matchesExp = (() => {
          if (appliedFilters.expRangeId === 'all') return true;
          const targetRange = masterExpRanges.find((r) => r.id === appliedFilters.expRangeId);
          if (!targetRange) return true;
          const jobMin = job.minExperience ?? 0;
          const jobMax = job.maxExperience ?? 5;
          return jobMax >= targetRange.minYears && jobMin <= targetRange.maxYears;
        })();

        // 7. Salary Matching
        const matchesSalary = job.salaryMin >= appliedFilters.minSalary;

        return (
          matchesSkills &&
          matchesKeyword &&
          matchesLocation &&
          matchesCategory &&
          matchesWorkMode &&
          matchesExp &&
          matchesSalary
        );
      })
      .sort((a, b) => {
        if (sortBy === 'salary') {
          return (b.salaryMin || 0) - (a.salaryMin || 0);
        }
        if (sortBy === 'date') {
          const da = a.createdAt ? new Date(a.createdAt).getTime() : 0;
          const db = b.createdAt ? new Date(b.createdAt).getTime() : 0;
          return db - da;
        }
        if (appliedFilters.skills.length > 0) {
          const scoreA = appliedFilters.skills.filter((s) => {
            const sl = s.toLowerCase();
            return a.tags.some((t) => t.toLowerCase().includes(sl)) || a.title.toLowerCase().includes(sl);
          }).length;
          const scoreB = appliedFilters.skills.filter((s) => {
            const sl = s.toLowerCase();
            return b.tags.some((t) => t.toLowerCase().includes(sl)) || b.title.toLowerCase().includes(sl);
          }).length;
          if (scoreB !== scoreA) return scoreB - scoreA;
        }
        if (canShowMatchScore) {
          const mA = computeCandidateMatchScore(a) ?? 0;
          const mB = computeCandidateMatchScore(b) ?? 0;
          if (mB !== mA) return mB - mA;
        }
        return 0;
      });
  }, [jobsList, appliedFilters, masterExpRanges, sortBy, canShowMatchScore, computeCandidateMatchScore]);

  const pagedJobs = filteredJobs.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      {/* Search Header Banner */}
      <div className="p-6 rounded-2xl theme-surface border theme-border shadow-sm space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl sm:text-3xl font-black tracking-tight theme-text">
              Find Your Dream Job on <span className="text-indigo-500">Camzy Jobs</span>
            </h1>
            <p className="text-xs theme-muted mt-1">
              Explore verified company openings with salary transparency and candidate profile applications.
            </p>
          </div>
          {/* 
          <a
            href="/auth/login"
            className="px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs shadow-sm transition-all flex items-center justify-center space-x-1"
          >
            <Award className="h-4 w-4 mr-1" />
            <span>Sign In / Create Profile</span>
          </a> */}
        </div>

        {/* Harmonized Main Filter Bar with Dedicated Search Button */}
        <form onSubmit={handleSearch} className="flex flex-col md:flex-row gap-2.5 items-stretch md:items-center pt-2">
          {/* 1. Skills Multi-select / Keyword Search */}
          <div className="flex-1 min-w-0 relative">
            <MultiSkillSearchInput
              selectedSkills={selectedSkills}
              onChangeSkills={(skills) => setSelectedSkills(skills)}
              inputValue={keyword}
              onChangeInput={(val) => setKeyword(val)}
              placeholder="Skills, job title, keywords..."
              onSearch={() => handleSearch()}
            />
          </div>

          {/* 2. Experience Level Dropdown (masterExpRanges) */}
          <div className="w-full md:w-52 shrink-0">
            <div className="relative">
              <Clock className="w-4 h-4 text-indigo-500 pointer-events-none absolute left-3 top-1/2 -translate-y-1/2" />
              <select
                value={selectedExpRangeId}
                onChange={(e) => setSelectedExpRangeId(e.target.value)}
                className="w-full pl-9 pr-8 py-2.5 bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 shadow-sm text-xs text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-indigo-500 font-semibold cursor-pointer appearance-none truncate"
              >
                <option value="all">All Experience Levels</option>
                {masterExpRanges.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.label}
                  </option>
                ))}
              </select>
              <ChevronDown className="w-4 h-4 text-slate-400 pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2" />
            </div>
          </div>

          {/* 3. Location Dropdown */}
          <div className="w-full md:w-56 shrink-0">
            <LocationSearchDropdown
              value={selectedLocation === 'all' ? '' : selectedLocation}
              onChange={(val) => setSelectedLocation(val || 'all')}
              placeholder="Location (City, Country)..."
            />
          </div>

          {/* 4. Actions: Search & Reset */}
          <div className="w-full md:w-auto shrink-0 flex items-center gap-2">
            <button
              type="submit"
              disabled={isLoadingJobs}
              className="flex-1 md:flex-none py-2.5 px-5 rounded-xl font-bold text-xs text-white shadow-md flex items-center justify-center gap-1.5 transition-all hover:opacity-90 active:scale-95 disabled:opacity-60 cursor-pointer whitespace-nowrap"
              style={{ backgroundColor: theme.primaryColor || '#4f46e5' }}
            >
              {isLoadingJobs ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  <span>Searching...</span>
                </>
              ) : (
                <>
                  <Search className="w-3.5 h-3.5" />
                  <span>Search Jobs</span>
                </>
              )}
            </button>
            <button
              type="button"
              onClick={clearAllFilters}
              disabled={isLoadingJobs}
              className="py-2.5 px-3 rounded-xl font-bold text-xs bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 shadow-sm flex items-center justify-center gap-1 transition-all cursor-pointer whitespace-nowrap"
              title="Reset all filters"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span className="hidden xl:inline">Reset</span>
            </button>
          </div>
        </form>
      </div>

      {/* Main CamzyJobs 2-Column Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
        {/* LEFT COLUMN: FILTERS SIDEBAR */}
        <div className="theme-surface p-5 rounded-2xl border theme-border space-y-5 h-fit shadow-sm">
          <div className="flex items-center justify-between border-b theme-border pb-3">
            <div className="flex items-center space-x-2">
              <SlidersHorizontal className="h-4 w-4 text-indigo-500" />
              <h3 className="text-sm font-bold theme-text uppercase tracking-wider">Filter Jobs</h3>
            </div>
            <button
              type="button"
              onClick={clearAllFilters}
              className="text-xs font-bold text-indigo-500 hover:underline flex items-center cursor-pointer"
            >
              <RotateCcw className="h-3 w-3 mr-1" /> Reset
            </button>
          </div>

          {/* Department / Functional Area Filter */}
          <div className="space-y-2">
            <label className="block text-xs font-bold theme-text uppercase tracking-wider flex items-center justify-between">
              <span>Department / Area</span>
              {selectedCategory !== 'all' && (
                <button
                  type="button"
                  onClick={() => setSelectedCategory('all')}
                  className="text-[10px] text-indigo-500 font-bold hover:underline cursor-pointer"
                >
                  Clear
                </button>
              )}
            </label>
            <SearchableSelect
              options={CATEGORY_OPTIONS}
              value={selectedCategory}
              onChange={(cat) => setSelectedCategory(cat)}
              placeholder="All Departments..."
            />
          </div>

          {/* Work Mode Filter */}
          <div className="space-y-2 border-t theme-border pt-4">
            <label className="block text-xs font-bold theme-text uppercase tracking-wider">
              Work Mode / Environment
            </label>
            <div className="space-y-1.5">
              {['all', 'Remote', 'Hybrid', 'Onsite'].map((mode) => (
                <label key={mode} className="flex items-center space-x-2 text-xs theme-text cursor-pointer hover:text-indigo-500">
                  <input
                    type="radio"
                    name="workMode"
                    checked={selectedWorkMode === mode}
                    onChange={() => setSelectedWorkMode(mode)}
                    className="accent-indigo-600"
                  />
                  <span>{mode === 'all' ? 'All Work Modes' : mode}</span>
                </label>
              ))}
            </div>
          </div>

          {/* Experience Range Filter (Dynamic from Super Admin) */}
          <div className="space-y-2 border-t theme-border pt-4">
            <label className="block text-xs font-bold theme-text uppercase tracking-wider flex items-center justify-between">
              <span>Experience Level</span>
              {selectedExpRangeId !== 'all' && (
                <button
                  type="button"
                  onClick={() => setSelectedExpRangeId('all')}
                  className="text-[10px] text-indigo-500 font-bold hover:underline cursor-pointer"
                >
                  Clear
                </button>
              )}
            </label>
            <div className="space-y-1.5">
              <label className="flex items-center space-x-2 text-xs theme-text cursor-pointer hover:text-indigo-500">
                <input
                  type="radio"
                  name="expYears"
                  checked={selectedExpRangeId === 'all'}
                  onChange={() => setSelectedExpRangeId('all')}
                  className="accent-indigo-600"
                />
                <span className={selectedExpRangeId === 'all' ? 'font-bold text-indigo-600 dark:text-indigo-400' : ''}>
                  Any Experience
                </span>
              </label>

              {masterExpRanges.map((rng) => (
                <label key={rng.id} className="flex items-center space-x-2 text-xs theme-text cursor-pointer hover:text-indigo-500">
                  <input
                    type="radio"
                    name="expYears"
                    checked={selectedExpRangeId === rng.id}
                    onChange={() => setSelectedExpRangeId(rng.id)}
                    className="accent-indigo-600"
                  />
                  <span className={selectedExpRangeId === rng.id ? 'font-bold text-indigo-600 dark:text-indigo-400' : ''}>
                    {rng.label}
                  </span>
                </label>
              ))}
            </div>
          </div>

          {/* Minimum Salary Range Filter */}
          <div className="space-y-2 border-t theme-border pt-4">
            <label className="block text-xs font-bold theme-text uppercase tracking-wider">
              Min Salary Expectation ({selectedMinSalary === 0 ? 'Any' : selectedMinSalary >= 100000 ? `₹${(selectedMinSalary / 100000).toFixed(1)} LPA+` : `₹${selectedMinSalary.toLocaleString('en-IN')}+`})
            </label>
            <input
              type="range"
              min="0"
              max="5000000"
              step="100000"
              value={selectedMinSalary}
              onChange={(e) => setSelectedMinSalary(Number(e.target.value))}
              className="w-full accent-indigo-600 cursor-pointer"
            />
            <div className="flex justify-between text-[10px] theme-muted font-mono">
              <span>Any</span>
              <span>₹25L</span>
              <span>₹50L+</span>
            </div>
          </div>

          {/* Sidebar Search / Apply Button */}
          <div className="pt-3 border-t theme-border">
            <button
              type="button"
              onClick={() => handleSearch()}
              disabled={isLoadingJobs}
              className="w-full py-2.5 px-4 rounded-xl font-bold text-xs text-white shadow-md flex items-center justify-center gap-1.5 transition-all hover:opacity-90 active:scale-95 disabled:opacity-60 cursor-pointer"
              style={{ backgroundColor: theme.primaryColor || '#4f46e5' }}
            >
              {isLoadingJobs ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  <span>Fetching Jobs...</span>
                </>
              ) : (
                <>
                  <Search className="w-3.5 h-3.5" />
                  <span>Apply Filters & Search</span>
                </>
              )}
            </button>
          </div>
        </div>

        {/* RIGHT COLUMN: JOB CARDS FEED */}
        <div className="lg:col-span-3 space-y-4">
          {/* Active Chips & Result Stats */}
          <div className="flex flex-wrap items-center justify-between gap-3 theme-surface p-4 rounded-xl border theme-border text-xs">
            <div className="flex flex-wrap items-center gap-2.5">
              <p className="font-bold theme-text">
                Showing <span className="text-indigo-500 font-extrabold">{filteredJobs.length}</span> verified job postings
              </p>
              {hasPendingChanges && !isLoadingJobs && (
                <button
                  type="button"
                  onClick={() => handleSearch()}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-amber-500/10 text-amber-700 dark:text-amber-300 border border-amber-500/30 font-bold text-[11px] hover:bg-amber-500/20 transition-colors cursor-pointer"
                >
                  <Search className="w-3 h-3" />
                  Filters updated &mdash; click Search to fetch
                </button>
              )}
            </div>

            <div className="flex items-center space-x-2 theme-muted font-medium">
              <span>Sort by:</span>
              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as 'relevance' | 'date' | 'salary')}
                className="bg-transparent font-bold theme-text focus:outline-none cursor-pointer"
              >
                <option value="relevance">{canShowMatchScore ? 'Relevance & Match Score' : 'Relevance'}</option>
                <option value="date">Most Recent</option>
                <option value="salary">Salary (High to Low)</option>
              </select>
            </div>
          </div>

          {/* Job Feed Cards */}
          {isLoadingJobs ? (
            <div className="text-center py-20 theme-surface border theme-border rounded-xl space-y-3">
              <Loader2 className="mx-auto h-10 w-10 text-indigo-500 animate-spin" />
              <p className="text-sm font-bold theme-text">Searching verified job openings...</p>
              <p className="text-xs theme-muted">Fetching latest roles matching your criteria.</p>
            </div>
          ) : filteredJobs.length === 0 ? (
            <div className="text-center py-16 theme-surface border theme-border rounded-xl space-y-3">
              <Briefcase className="mx-auto h-12 w-12 theme-muted" />
              <h3 className="text-lg font-bold theme-text">No positions match your selected criteria</h3>
              <p className="text-xs theme-muted">Try clearing some filter pills or searching for broader skills.</p>
              <button
                type="button"
                onClick={clearAllFilters}
                className="px-4 py-2 rounded-lg bg-indigo-600 text-white font-bold text-xs cursor-pointer"
              >
                Reset All Filters
              </button>
            </div>
          ) : (
            pagedJobs.map((job) => {
              const matchScore = computeCandidateMatchScore(job);
              return (
                <div
                  key={job.id}
                  className={`p-6 rounded-2xl border transition-all duration-200 theme-surface hover:shadow-lg space-y-4 ${job.isFeatured
                    ? 'border-indigo-500/50 bg-indigo-50/20 dark:bg-indigo-950/20'
                    : 'theme-border'
                    }`}
                >
                  <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
                    <div className="flex items-start gap-4 flex-1 min-w-0">
                      {/* Company Logo Thumbnail */}
                      <div className="w-13 h-13 sm:w-14 sm:h-14 rounded-2xl bg-slate-100 dark:bg-slate-800 border theme-border flex items-center justify-center overflow-hidden flex-shrink-0 shadow-sm">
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
                          <Building2 className="w-6 h-6 sm:w-7 sm:h-7 text-indigo-500" />
                        )}
                      </div>

                      <div className="space-y-1.5 flex-1 min-w-0">
                        <div className="flex items-center space-x-2">
                          <Link href={`/jobs/${job.id}`}>
                            <h2 className="text-lg font-bold theme-text hover:text-indigo-500 cursor-pointer transition-colors">
                              {job.title}
                            </h2>
                          </Link>
                          {job.isFeatured && (
                            <span className="inline-flex items-center px-2 py-0.5 rounded text-[10px] font-bold bg-amber-500/20 text-amber-600 dark:text-amber-400">
                              <Sparkles className="h-3 w-3 mr-0.5" /> Featured
                            </span>
                          )}
                        </div>

                        <div className="flex items-center space-x-1.5 text-xs font-semibold">
                          <span className="text-indigo-600 dark:text-indigo-400 font-bold">{job.companyName}</span>
                          <span title="Verified Employer" className="inline-flex items-center">
                            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500 flex-shrink-0" />
                          </span>
                          <span className="theme-muted">•</span>
                          <span className="px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-[10px] theme-text">
                            {job.companyType}
                          </span>
                        </div>

                        {/* Metadata Pill Specs */}
                        <div className="flex flex-wrap items-center gap-3 pt-1 text-xs theme-muted">
                          <span className="inline-flex items-center">
                            <Briefcase className="h-3.5 w-3.5 mr-1 text-indigo-500" /> {job.experienceYears}
                          </span>
                          <span className="inline-flex items-center font-bold theme-text">
                            {/* <IndianRupee className="h-3.5 w-3.5 text-emerald-500" /> */}
                            {job.salary}
                          </span>
                          <span className="inline-flex items-center">
                            <MapPin className="h-3.5 w-3.5 mr-1" /> {job.location} ({job.workMode})
                          </span>
                          <span className="inline-flex items-center">
                            <Clock className="h-3.5 w-3.5 mr-1" /> {job.postedAt}
                          </span>
                        </div>

                        <p className="text-xs theme-muted line-clamp-2 pt-1 leading-relaxed">
                          {job.description}
                        </p>

                        {/* Skill Tag Pills */}
                        <div className="flex flex-wrap gap-1.5 pt-2">
                          {job.tags.map((tag) => (
                            <span
                              key={tag}
                              className="px-2.5 py-0.5 rounded-md text-[11px] font-medium bg-slate-100 dark:bg-slate-800/80 theme-text border theme-border"
                            >
                              {tag}
                            </span>
                          ))}
                        </div>
                      </div>
                    </div>

                    {/* Actions */}
                    <div className="flex sm:flex-col items-center sm:items-end justify-between gap-3 pt-3 sm:pt-0 border-t sm:border-t-0 theme-border">
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() =>
                            setShareModalJob({
                              id: job.id,
                              title: job.title,
                              companyName: job.companyName,
                            })
                          }
                          className="p-2 rounded-lg border theme-border theme-muted hover:text-indigo-500 hover:border-indigo-500/40 transition-all cursor-pointer"
                          title="Share Job via Email"
                        >
                          <Share2 className="h-4 w-4" />
                        </button>

                        <button
                          onClick={() => toggleBookmark(job.id)}
                          className={`p-2 rounded-lg border theme-border transition-all cursor-pointer ${savedJobsMap[job.id] ? 'text-amber-500 bg-amber-500/10' : 'theme-muted hover:theme-text'
                            }`}
                          title="Save Job"
                        >
                          <Bookmark className="h-4 w-4" />
                        </button>
                      </div>

                      <button
                        onClick={() => handleApplyClick(job)}
                        className="px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs shadow-md transition-all flex items-center space-x-1 cursor-pointer"
                      >
                        <span>{(job as any).applyType === 'EXTERNAL' && (job as any).applyUrl ? 'Apply on Company Website' : 'Apply Now'}</span>
                        <ArrowRight className="h-3.5 w-3.5 ml-1" />
                      </button>
                    </div>
                  </div>
                </div>
              );
            })
          )}

          {/* Job Feed Pagination */}
          {filteredJobs.length > PAGE_SIZE && (
            <div className="flex flex-col sm:flex-row items-center justify-between p-4 border theme-border theme-surface rounded-2xl text-xs theme-muted gap-3 shadow-sm">
              <span className="font-medium">
                Showing {(page - 1) * PAGE_SIZE + 1} &ndash;{' '}
                {Math.min(page * PAGE_SIZE, filteredJobs.length)} of {filteredJobs.length} jobs
              </span>
              <div className="flex items-center space-x-2">
                <button
                  type="button"
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  disabled={page <= 1}
                  className="p-1.5 px-3 rounded-xl border theme-border font-bold text-xs theme-text hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-30 disabled:cursor-not-allowed transition-colors"
                  title="Previous page"
                >
                  <ChevronLeft className="w-4 h-4 inline mr-1" /> Prev
                </button>
                <span className="font-bold text-xs theme-text px-2">
                  Page {page} of {Math.max(1, Math.ceil(filteredJobs.length / PAGE_SIZE))}
                </span>
                <button
                  type="button"
                  onClick={() =>
                    setPage((p) =>
                      Math.min(Math.max(1, Math.ceil(filteredJobs.length / PAGE_SIZE)), p + 1)
                    )
                  }
                  disabled={page >= Math.max(1, Math.ceil(filteredJobs.length / PAGE_SIZE))}
                  className="p-1.5 px-3 rounded-xl border theme-border font-bold text-xs theme-text hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-30 disabled:cursor-not-allowed transition-colors"
                  title="Next page"
                >
                  Next <ChevronRight className="w-4 h-4 inline ml-1" />
                </button>
              </div>
            </div>
          )}
        </div>
      </div>

      <ShareJobModal
        isOpen={Boolean(shareModalJob)}
        onClose={() => setShareModalJob(null)}
        job={shareModalJob}
      />
    </div>
  );
}

export default function JobDirectoryPage() {
  return (
    <Suspense fallback={<div className="p-16 text-center text-slate-500 text-xs animate-pulse">Loading jobs directory...</div>}>
      <JobDirectoryContent />
    </Suspense>
  );
}
