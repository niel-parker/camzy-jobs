'use client';

import React, { useEffect, useState } from 'react';
import { DashboardLayout } from '../../../components/DashboardLayout';
import {
  Settings,
  Save,
  Check,
  Globe,
  Shield,
  IndianRupee,
  Mail,
  Loader2,
  MapPin,
  Sparkles,
  Tag,
  Clock,
  Plus,
  Trash2,
  Edit2,
  Search,
  X,
  Filter,
  CheckCircle2,
  ShieldAlert,
  AlertTriangle,
  RefreshCw,
  ToggleLeft,
  ToggleRight,
  AtSign,
  Ban,
  CheckCircle,
  Phone,
} from 'lucide-react';
import { useTheme } from '../../../context/ThemeContext';
import { LocationItem, SkillKeywordItem, ExperienceRangeItem, SkillSuggestionResponse, RestrictedDomainItem } from '@job-portal/sdk';
import { LocationSearchDropdown } from '../../../components/LocationSearchDropdown';

type TabKey = 'general' | 'locations' | 'skills' | 'experience' | 'restricted-domains';

export default function SuperAdminSettingsPage() {
  const { sdk } = useTheme();
  const [activeTab, setActiveTab] = useState<TabKey>('general');

  // General Settings State
  const [appName, setAppName] = useState('Camzy Jobs');
  const [supportEmail, setSupportEmail] = useState('support@camzyjobs.com');
  const [notificationEmail, setNotificationEmail] = useState('mercymafia17@gmail.com');
  const [currency, setCurrency] = useState<'USD' | 'EUR' | 'GBP' | 'INR'>('INR');
  const [enableConsultancies, setEnableConsultancies] = useState(false);
  const [enableFreeJobPosting, setEnableFreeJobPosting] = useState(true);
  const [employerOtpEmailEnabled, setEmployerOtpEmailEnabled] = useState(true);
  const [employerOtpSmsEnabled, setEmployerOtpSmsEnabled] = useState(true);
  const [savedSuccess, setSavedSuccess] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [savingGeneral, setSavingGeneral] = useState(false);
  const [loadingGeneral, setLoadingGeneral] = useState(true);

  // Locations State
  const [locations, setLocations] = useState<LocationItem[]>([]);
  const [locationSearch, setLocationSearch] = useState('');
  const [locationLoading, setLocationLoading] = useState(false);
  const [showAddLocationModal, setShowAddLocationModal] = useState(false);
  const [editingLocationId, setEditingLocationId] = useState<string | null>(null);
  const [savingLocation, setSavingLocation] = useState(false);
  const [locationModalError, setLocationModalError] = useState<string | null>(null);
  const [locationFeedback, setLocationFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(null);
  const [newLocation, setNewLocation] = useState({
    city: '',
    state: '',
    country: '',
    isPopular: false,
    isActive: true,
  });
  const [testSelectedLocation, setTestSelectedLocation] = useState('');

  // Skills State
  const [skills, setSkills] = useState<SkillKeywordItem[]>([]);
  const [skillsSearch, setSkillsSearch] = useState('');
  const [skillsLoading, setSkillsLoading] = useState(false);
  const [showAddSkillModal, setShowAddSkillModal] = useState(false);
  const [editingSkillId, setEditingSkillId] = useState<string | null>(null);
  const [savingSkill, setSavingSkill] = useState(false);
  const [skillModalError, setSkillModalError] = useState<string | null>(null);
  const [skillFeedback, setSkillFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(null);
  const [newSkill, setNewSkill] = useState({
    name: '',
    category: 'Backend & Enterprise',
    keywordsInput: '',
    isActive: true,
  });
  // Workday live test bench state
  const [testSkillQuery, setTestSkillQuery] = useState('java');
  const [testSkillResults, setTestSkillResults] = useState<SkillSuggestionResponse | null>(null);

  // Experience Ranges State
  const [expRanges, setExpRanges] = useState<ExperienceRangeItem[]>([]);
  const [expLoading, setExpLoading] = useState(false);
  const [showAddExpModal, setShowAddExpModal] = useState(false);
  const [editingExpId, setEditingExpId] = useState<string | null>(null);
  const [savingExp, setSavingExp] = useState(false);
  const [expModalError, setExpModalError] = useState<string | null>(null);
  const [expFeedback, setExpFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(null);
  const [newExp, setNewExp] = useState({
    label: '',
    minYears: 0,
    maxYears: 5,
    sortOrder: 1,
    isActive: true,
  });

  // Restricted Domains State
  const [restrictedDomains, setRestrictedDomains] = useState<RestrictedDomainItem[]>([]);
  const [domainSearch, setDomainSearch] = useState('');
  const [domainsLoading, setDomainsLoading] = useState(false);
  const [showAddDomainModal, setShowAddDomainModal] = useState(false);
  const [editingDomainId, setEditingDomainId] = useState<string | null>(null);
  const [newDomain, setNewDomain] = useState({ domain: '', description: '', isActive: true });
  const [addingDomain, setAddingDomain] = useState(false);
  const [domainModalError, setDomainModalError] = useState<string | null>(null);
  const [domainFeedback, setDomainFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

  // Live Policy Sandbox Tester State
  const [testEmail, setTestEmail] = useState('recruiter@gmail.com');
  const [testResult, setTestResult] = useState<{ domain: string; restricted: boolean; message?: string } | null>(null);
  const [testingEmail, setTestingEmail] = useState(false);

  // Initialize active tab from URL param if present
  useEffect(() => {
    if (typeof window !== 'undefined') {
      const tabParam = new URLSearchParams(window.location.search).get('tab');
      if (tabParam === 'restricted-domains' || tabParam === 'domains') {
        setActiveTab('restricted-domains');
      } else if (tabParam === 'locations' || tabParam === 'skills' || tabParam === 'experience') {
        setActiveTab(tabParam as TabKey);
      }
    }
  }, []);

  // Load General Config
  useEffect(() => {
    async function loadConfig() {
      setLoadingGeneral(true);
      try {
        const config = await sdk.getAppConfig();
        if (config) {
          setAppName(config.siteName || 'Camzy Jobs');
          setSupportEmail(config.supportEmail || 'support@camzyjobs.com');
          setNotificationEmail(config.notificationEmail || 'mercymafia17@gmail.com');
          setCurrency(config.defaultCurrency || 'INR');
          setEnableConsultancies(config.enableConsultancies ?? false);
          setEnableFreeJobPosting(config.enableFreeJobPosting ?? true);
          setEmployerOtpEmailEnabled(config.employerOtpEmailEnabled ?? true);
          setEmployerOtpSmsEnabled(config.employerOtpSmsEnabled ?? true);
        }
      } catch (err) {
        console.error('Error loading app config:', err);
      } finally {
        setLoadingGeneral(false);
      }
    }
    loadConfig();
  }, [sdk]);

  // Load Master Locations
  const loadLocations = async () => {
    setLocationLoading(true);
    try {
      const data = await sdk.getLocations({ includeInactive: true });
      setLocations(data || []);
    } catch (err) {
      console.error('Error loading locations:', err);
    } finally {
      setLocationLoading(false);
    }
  };

  // Load Master Skills
  const loadSkills = async () => {
    setSkillsLoading(true);
    try {
      const data = await sdk.getSkills();
      setSkills(data || []);
    } catch (err) {
      console.error('Error loading skills:', err);
    } finally {
      setSkillsLoading(false);
    }
  };

  // Load Experience Ranges
  const loadExpRanges = async () => {
    setExpLoading(true);
    try {
      const data = await sdk.getExperienceRanges();
      setExpRanges(data || []);
    } catch (err) {
      console.error('Error loading experience ranges:', err);
    } finally {
      setExpLoading(false);
    }
  };

  // Load Restricted Domains
  const loadRestrictedDomains = async () => {
    setDomainsLoading(true);
    try {
      const data = await sdk.getRestrictedDomains();
      setRestrictedDomains(data || []);
    } catch (err: any) {
      console.error('Error loading restricted domains:', err);
    } finally {
      setDomainsLoading(false);
    }
  };

  const openAddDomainModal = () => {
    setEditingDomainId(null);
    setNewDomain({ domain: '', description: '', isActive: true });
    setDomainModalError(null);
    setShowAddDomainModal(true);
  };

  const openEditDomainModal = (item: RestrictedDomainItem) => {
    setEditingDomainId(item.id);
    setNewDomain({
      domain: item.domain,
      description: item.description || '',
      isActive: item.isActive,
    });
    setDomainModalError(null);
    setShowAddDomainModal(true);
  };

  const handleSaveDomain = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newDomain.domain.trim()) return;
    setAddingDomain(true);
    setDomainFeedback(null);
    setDomainModalError(null);
    try {
      const cleanDomain = newDomain.domain.replace(/^@+/, '').trim().toLowerCase();
      if (editingDomainId) {
        const updated = await sdk.updateRestrictedDomain(editingDomainId, {
          domain: cleanDomain,
          description: newDomain.description.trim() || 'Restricted email domain',
          isActive: newDomain.isActive,
        });
        setRestrictedDomains((prev) => prev.map((d) => (d.id === editingDomainId ? updated : d)));
        setShowAddDomainModal(false);
        setEditingDomainId(null);
        setNewDomain({ domain: '', description: '', isActive: true });
        setDomainFeedback({ type: 'success', message: `Updated domain "@${updated.domain}" successfully.` });
      } else {
        const added = await sdk.createRestrictedDomain({
          domain: cleanDomain,
          description: newDomain.description.trim() || 'Consumer webmail / restricted service',
          isActive: newDomain.isActive,
        });
        setRestrictedDomains((prev) => [added, ...prev]);
        setShowAddDomainModal(false);
        setNewDomain({ domain: '', description: '', isActive: true });
        setDomainFeedback({ type: 'success', message: `Domain "@${added.domain}" successfully added to restriction list.` });
      }
    } catch (err: any) {
      setDomainModalError(err.message || 'Failed to save restricted domain');
    } finally {
      setAddingDomain(false);
    }
  };

  const handleToggleDomainActive = async (id: string, currentStatus: boolean) => {
    try {
      const updated = await sdk.updateRestrictedDomain(id, { isActive: !currentStatus });
      setRestrictedDomains((prev) => prev.map((d) => (d.id === id ? { ...d, isActive: updated.isActive } : d)));
    } catch (err: any) {
      console.error('Error toggling domain status:', err);
    }
  };

  const handleDeleteDomain = async (id: string, domainName: string) => {
    if (!confirm(`Are you sure you want to remove "@${domainName}" from the restricted domains list?`)) return;
    try {
      await sdk.deleteRestrictedDomain(id);
      setRestrictedDomains((prev) => prev.filter((d) => d.id !== id));
      setDomainFeedback({ type: 'success', message: `Removed "@${domainName}" from restriction list.` });
    } catch (err: any) {
      setDomainFeedback({ type: 'error', message: err.message || 'Failed to delete domain' });
    }
  };

  const handleSeedDefaultDomains = async () => {
    setDomainsLoading(true);
    setDomainFeedback(null);
    try {
      const res = await sdk.seedDefaultRestrictedDomains();
      await loadRestrictedDomains();
      setDomainFeedback({
        type: 'success',
        message: res.message || 'Standard public email provider domains successfully seeded.',
      });
    } catch (err: any) {
      setDomainFeedback({ type: 'error', message: err.message || 'Failed to seed default domains' });
    } finally {
      setDomainsLoading(false);
    }
  };

  const handleTestEmail = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!testEmail.trim()) return;
    setTestingEmail(true);
    try {
      const res = await sdk.checkEmailDomain(testEmail.trim());
      setTestResult(res);
    } catch (err: any) {
      console.error('Error testing email domain:', err);
    } finally {
      setTestingEmail(false);
    }
  };

  // Tab change triggers data fetch
  useEffect(() => {
    if (activeTab === 'locations' && locations.length === 0) {
      loadLocations();
    } else if (activeTab === 'skills' && skills.length === 0) {
      loadSkills();
    } else if (activeTab === 'experience' && expRanges.length === 0) {
      loadExpRanges();
    } else if (activeTab === 'restricted-domains' && restrictedDomains.length === 0) {
      loadRestrictedDomains();
    }
  }, [activeTab]);

  // Workday Live Test Bench Effect
  useEffect(() => {
    if (activeTab === 'skills' && testSkillQuery.trim()) {
      let isSubscribed = true;
      sdk.suggestSkills(testSkillQuery).then((res) => {
        if (isSubscribed) setTestSkillResults(res);
      }).catch(console.error);

      return () => {
        isSubscribed = false;
      };
    }
  }, [testSkillQuery, activeTab, sdk]);

  // General Save
  const handleSaveGeneral = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaveError(null);
    if (!employerOtpEmailEnabled && !employerOtpSmsEnabled) {
      setSaveError('At least one Employer Login OTP delivery medium (Email or SMS) must remain active.');
      return;
    }
    setSavingGeneral(true);
    try {
      const updated = await sdk.updateAppConfig({
        siteName: appName,
        supportEmail,
        notificationEmail: notificationEmail.trim().toLowerCase(),
        defaultCurrency: currency,
        enableConsultancies,
        enableFreeJobPosting,
        employerOtpEmailEnabled,
        employerOtpSmsEnabled,
      });
      if (updated?.notificationEmail) {
        setNotificationEmail(updated.notificationEmail);
      }
      setSavedSuccess(true);
      setTimeout(() => setSavedSuccess(false), 3000);
    } catch (err: any) {
      console.error('Error saving platform settings:', err);
      setSaveError(err?.message || 'Failed to save platform configuration.');
    } finally {
      setSavingGeneral(false);
    }
  };

  const openAddLocationModal = () => {
    setEditingLocationId(null);
    setNewLocation({ city: '', state: '', country: '', isPopular: false, isActive: true });
    setLocationModalError(null);
    setShowAddLocationModal(true);
  };

  const openEditLocationModal = (loc: LocationItem) => {
    setEditingLocationId(loc.id);
    setNewLocation({
      city: loc.city || '',
      state: loc.state || '',
      country: loc.country || '',
      isPopular: Boolean(loc.isPopular),
      isActive: loc.isActive ?? true,
    });
    setLocationModalError(null);
    setShowAddLocationModal(true);
  };

  // Add or Update Location
  const handleSaveLocation = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newLocation.city.trim() || !newLocation.country.trim()) {
      setLocationModalError('City and Country are required.');
      return;
    }
    setSavingLocation(true);
    setLocationModalError(null);
    setLocationFeedback(null);
    try {
      const payload = {
        city: newLocation.city.trim(),
        state: newLocation.state.trim() || undefined,
        country: newLocation.country.trim(),
        isPopular: newLocation.isPopular,
        isActive: newLocation.isActive,
      };
      if (editingLocationId) {
        await sdk.updateLocation(editingLocationId, payload);
        setLocationFeedback({ type: 'success', message: `Updated location "${payload.city}, ${payload.country}" successfully.` });
      } else {
        await sdk.createLocation(payload);
        setLocationFeedback({ type: 'success', message: `Added location "${payload.city}, ${payload.country}" successfully.` });
      }
      setShowAddLocationModal(false);
      setEditingLocationId(null);
      setNewLocation({ city: '', state: '', country: '', isPopular: false, isActive: true });
      await loadLocations();
    } catch (err: any) {
      setLocationModalError(err?.message || 'Failed to save master location.');
    } finally {
      setSavingLocation(false);
    }
  };

  const handleDeleteLocation = async (id: string) => {
    if (!confirm('Are you sure you want to delete this master location?')) return;
    setLocationFeedback(null);
    try {
      await sdk.deleteLocation(id);
      setLocationFeedback({ type: 'success', message: 'Master location deleted.' });
      await loadLocations();
    } catch (err: any) {
      setLocationFeedback({ type: 'error', message: err?.message || 'Error deleting location.' });
    }
  };

  const openAddSkillModal = () => {
    setEditingSkillId(null);
    setNewSkill({ name: '', category: 'Backend & Enterprise', keywordsInput: '', isActive: true });
    setSkillModalError(null);
    setShowAddSkillModal(true);
  };

  const openEditSkillModal = (cluster: SkillKeywordItem) => {
    setEditingSkillId(cluster.id);
    setNewSkill({
      name: cluster.name || '',
      category: cluster.category || 'Backend & Enterprise',
      keywordsInput: Array.isArray(cluster.keywords) ? cluster.keywords.join(', ') : '',
      isActive: cluster.isActive ?? true,
    });
    setSkillModalError(null);
    setShowAddSkillModal(true);
  };

  // Add or Update Skill Cluster
  const handleSaveSkill = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newSkill.name.trim()) {
      setSkillModalError('Primary skill name is required.');
      return;
    }
    setSavingSkill(true);
    setSkillModalError(null);
    setSkillFeedback(null);
    try {
      const keywords = newSkill.keywordsInput
        .split(',')
        .map((k) => k.trim())
        .filter(Boolean);
      const payload = {
        name: newSkill.name.trim(),
        category: newSkill.category.trim() || 'General Tech',
        keywords: keywords.length > 0 ? keywords : [newSkill.name.trim()],
        isActive: newSkill.isActive,
      };
      if (editingSkillId) {
        await sdk.updateSkill(editingSkillId, payload);
        setSkillFeedback({ type: 'success', message: `Updated skill taxonomy "${payload.name}" successfully.` });
      } else {
        await sdk.createSkill(payload);
        setSkillFeedback({ type: 'success', message: `Added skill taxonomy "${payload.name}" successfully.` });
      }
      setShowAddSkillModal(false);
      setEditingSkillId(null);
      setNewSkill({ name: '', category: 'Backend & Enterprise', keywordsInput: '', isActive: true });
      await loadSkills();
      if (testSkillQuery.trim()) {
        sdk.suggestSkills(testSkillQuery).then(setTestSkillResults).catch(() => {});
      }
    } catch (err: any) {
      setSkillModalError(err?.message || 'Failed to save skill taxonomy cluster.');
    } finally {
      setSavingSkill(false);
    }
  };

  const handleDeleteSkill = async (id: string) => {
    if (!confirm('Are you sure you want to delete this skill cluster?')) return;
    setSkillFeedback(null);
    try {
      await sdk.deleteSkill(id);
      setSkillFeedback({ type: 'success', message: 'Skill taxonomy cluster deleted.' });
      await loadSkills();
    } catch (err: any) {
      setSkillFeedback({ type: 'error', message: err?.message || 'Failed to delete skill cluster.' });
    }
  };

  const openAddExpModal = () => {
    setEditingExpId(null);
    setNewExp({ label: '', minYears: 0, maxYears: 5, sortOrder: expRanges.length + 1, isActive: true });
    setExpModalError(null);
    setShowAddExpModal(true);
  };

  const openEditExpModal = (rng: ExperienceRangeItem) => {
    setEditingExpId(rng.id);
    setNewExp({
      label: rng.label || '',
      minYears: rng.minYears ?? 0,
      maxYears: rng.maxYears ?? 5,
      sortOrder: rng.sortOrder ?? 1,
      isActive: rng.isActive ?? true,
    });
    setExpModalError(null);
    setShowAddExpModal(true);
  };

  // Add or Update Experience Range
  const handleSaveExpRange = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newExp.label.trim()) {
      setExpModalError('Bracket label is required.');
      return;
    }
    if (newExp.maxYears < newExp.minYears) {
      setExpModalError('Max years must be greater than or equal to Min years.');
      return;
    }
    setSavingExp(true);
    setExpModalError(null);
    setExpFeedback(null);
    try {
      const payload = {
        label: newExp.label.trim(),
        minYears: newExp.minYears,
        maxYears: newExp.maxYears,
        sortOrder: newExp.sortOrder,
        isActive: newExp.isActive,
      };
      if (editingExpId) {
        await sdk.updateExperienceRange(editingExpId, payload);
        setExpFeedback({ type: 'success', message: `Updated experience bracket "${payload.label}" successfully.` });
      } else {
        await sdk.createExperienceRange(payload);
        setExpFeedback({ type: 'success', message: `Added experience bracket "${payload.label}" successfully.` });
      }
      setShowAddExpModal(false);
      setEditingExpId(null);
      setNewExp({ label: '', minYears: 0, maxYears: 5, sortOrder: expRanges.length + 1, isActive: true });
      await loadExpRanges();
    } catch (err: any) {
      setExpModalError(err?.message || 'Failed to save experience range.');
    } finally {
      setSavingExp(false);
    }
  };

  const handleDeleteExpRange = async (id: string) => {
    if (!confirm('Delete this experience bracket?')) return;
    setExpFeedback(null);
    try {
      await sdk.deleteExperienceRange(id);
      setExpFeedback({ type: 'success', message: 'Experience bracket deleted.' });
      await loadExpRanges();
    } catch (err: any) {
      setExpFeedback({ type: 'error', message: err?.message || 'Failed to delete experience range.' });
    }
  };

  // Filtered locations
  const filteredLocations = locations.filter((l) => {
    if (!locationSearch.trim()) return true;
    const q = locationSearch.toLowerCase();
    return (
      l.city.toLowerCase().includes(q) ||
      (l.state && l.state.toLowerCase().includes(q)) ||
      l.country.toLowerCase().includes(q)
    );
  });

  // Filtered skills
  const filteredSkills = skills.filter((s) => {
    if (!skillsSearch.trim()) return true;
    const q = skillsSearch.toLowerCase();
    return (
      s.name.toLowerCase().includes(q) ||
      s.category.toLowerCase().includes(q) ||
      (s.keywords && s.keywords.some((k) => k.toLowerCase().includes(q)))
    );
  });

  return (
    <DashboardLayout role="SUPER_ADMIN">
      <div className="max-w-6xl mx-auto space-y-6 pb-12">
        {/* Header */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-black tracking-tight theme-text flex items-center gap-2">
              <Settings className="h-6 w-6 text-indigo-500" /> Platform Governance & Master Data
            </h1>
            <p className="mt-1 text-xs theme-muted">
              Configure platform parameters, global cities database, Workday-style skills taxonomy, and experience brackets.
            </p>
          </div>

          {/* Quick Tab Switcher */}
          <div className="flex items-center p-1 rounded-xl bg-slate-200 dark:bg-slate-900 border border-slate-300 dark:border-slate-800 text-xs">
            <button
              onClick={() => setActiveTab('general')}
              className={`px-3 py-1.5 rounded-lg font-bold flex items-center gap-1.5 transition-all ${
                activeTab === 'general'
                  ? 'bg-white dark:bg-indigo-600 text-slate-900 dark:text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <Settings className="w-3.5 h-3.5" /> General
            </button>
            <button
              onClick={() => setActiveTab('locations')}
              className={`px-3 py-1.5 rounded-lg font-bold flex items-center gap-1.5 transition-all ${
                activeTab === 'locations'
                  ? 'bg-white dark:bg-indigo-600 text-slate-900 dark:text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <MapPin className="w-3.5 h-3.5" /> Locations Master
            </button>
            <button
              onClick={() => setActiveTab('skills')}
              className={`px-3 py-1.5 rounded-lg font-bold flex items-center gap-1.5 transition-all ${
                activeTab === 'skills'
                  ? 'bg-white dark:bg-indigo-600 text-slate-900 dark:text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <Sparkles className="w-3.5 h-3.5" /> Skills & Workday Taxonomy
            </button>
            <button
              onClick={() => setActiveTab('experience')}
              className={`px-3 py-1.5 rounded-lg font-bold flex items-center gap-1.5 transition-all ${
                activeTab === 'experience'
                  ? 'bg-white dark:bg-indigo-600 text-slate-900 dark:text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <Clock className="w-3.5 h-3.5" /> Experience Ranges
            </button>
            <button
              onClick={() => setActiveTab('restricted-domains')}
              className={`px-3 py-1.5 rounded-lg font-bold flex items-center gap-1.5 transition-all ${
                activeTab === 'restricted-domains'
                  ? 'bg-white dark:bg-indigo-600 text-slate-900 dark:text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <ShieldAlert className="w-3.5 h-3.5 text-amber-500" /> Domain Restrictions
            </button>
          </div>
        </div>

        {savedSuccess && (
          <div className="p-4 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-600 dark:text-emerald-400 text-xs font-bold flex items-center animate-in fade-in">
            <Check className="h-4 w-4 mr-2" /> Global platform settings saved and synchronized with MySQL backend!
          </div>
        )}

        {saveError && (
          <div className="p-4 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-600 dark:text-rose-400 text-xs font-bold flex items-center animate-in fade-in">
            <AlertTriangle className="h-4 w-4 mr-2" /> {saveError}
          </div>
        )}

        {/* ========================================================= */}
        {/* TAB 1: GENERAL & PLATFORM                                 */}
        {/* ========================================================= */}
        {activeTab === 'general' && (
          <div className="space-y-6">
            {loadingGeneral ? (
              <div className="py-20 text-center theme-muted text-xs flex items-center justify-center gap-2">
                <Loader2 className="w-5 h-5 animate-spin text-indigo-500" />
                <span>Loading platform configuration...</span>
              </div>
            ) : (
              <form onSubmit={handleSaveGeneral} className="space-y-6">
                <div className="p-6 rounded-2xl border theme-border theme-surface space-y-4 shadow-sm">
                  <h3 className="text-sm font-bold theme-text border-b theme-border pb-3 flex items-center gap-2">
                    <Globe className="w-4 h-4 text-indigo-500" /> Branding &amp; Notification Emails
                  </h3>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-bold theme-text uppercase tracking-wider mb-1">
                        Application Name
                      </label>
                      <input
                        type="text"
                        required
                        value={appName}
                        onChange={(e) => setAppName(e.target.value)}
                        className="w-full px-3.5 py-2.5 rounded-xl border theme-border theme-input theme-text text-xs focus:ring-2 focus:ring-indigo-500 outline-none"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold theme-text uppercase tracking-wider mb-1">
                        Support Contact Email
                      </label>
                      <input
                        type="email"
                        required
                        value={supportEmail}
                        onChange={(e) => setSupportEmail(e.target.value)}
                        className="w-full px-3.5 py-2.5 rounded-xl border theme-border theme-input theme-text text-xs focus:ring-2 focus:ring-indigo-500 outline-none"
                      />
                    </div>
                    <div className="md:col-span-2">
                      <label className="block text-xs font-bold theme-text uppercase tracking-wider mb-1 flex items-center gap-1.5">
                        <Mail className="w-3.5 h-3.5 text-indigo-500" />
                        <span>Admin Notification Email (Inquiries &amp; Leads)</span>
                      </label>
                      <input
                        type="email"
                        required
                        placeholder="e.g. alerts@camzyjobs.com"
                        value={notificationEmail}
                        onChange={(e) => setNotificationEmail(e.target.value)}
                        className="w-full px-3.5 py-2.5 rounded-xl border theme-border theme-input theme-text text-xs focus:ring-2 focus:ring-indigo-500 outline-none"
                      />
                      <p className="text-[11px] theme-muted mt-1">
                        Receives instant email alerts when users submit <strong>Contact Us</strong>, <strong>Talk to Us</strong> callbacks, or <strong>Demo Requests</strong>.
                      </p>
                    </div>
                  </div>
                </div>

                <div className="p-6 rounded-2xl border theme-border theme-surface space-y-4 shadow-sm">
                  <h3 className="text-sm font-bold theme-text border-b theme-border pb-3 flex items-center gap-2">
                    <IndianRupee className="w-4 h-4 text-emerald-500" /> Financial & Governance Rules
                  </h3>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-bold theme-text uppercase tracking-wider mb-1">
                        Default Billing Currency
                      </label>
                      <select
                        value={currency}
                        onChange={(e) => setCurrency(e.target.value as any)}
                        className="w-full px-3.5 py-2.5 rounded-xl border theme-border theme-input theme-text text-xs focus:ring-2 focus:ring-indigo-500 outline-none font-bold"
                      >
                        <option value="INR">INR (₹) - Indian Rupee</option>
                        <option value="USD">USD ($) - United States Dollar</option>
                        <option value="EUR">EUR (€) - Euro</option>
                        <option value="GBP">GBP (£) - British Pound</option>
                      </select>
                    </div>

                    <div className="space-y-3 pt-2">
                      <label className="flex items-center gap-2 text-xs font-bold theme-text cursor-pointer">
                        <input
                          type="checkbox"
                          checked={enableFreeJobPosting}
                          onChange={(e) => setEnableFreeJobPosting(e.target.checked)}
                          className="w-4 h-4 rounded text-indigo-600 focus:ring-indigo-500"
                        />
                        <span>Enable Free Tier Job Postings (Starter Quota)</span>
                      </label>

                      <label className="flex items-center gap-2 text-xs font-bold theme-text cursor-pointer">
                        <input
                          type="checkbox"
                          checked={enableConsultancies}
                          onChange={(e) => setEnableConsultancies(e.target.checked)}
                          className="w-4 h-4 rounded text-indigo-600 focus:ring-indigo-500"
                        />
                        <span>Enable Recruitment Consultancies & Multi-Client Tenant Mode</span>
                      </label>
                    </div>
                  </div>
                </div>

                {/* Employer Login OTP Medium Controls */}
                <div className="p-6 rounded-2xl border theme-border theme-surface space-y-4 shadow-sm">
                  <div className="border-b theme-border pb-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <h3 className="text-sm font-bold theme-text flex items-center gap-2">
                      <Shield className="w-4 h-4 text-indigo-500" /> Employer Login OTP Delivery Mediums (2FA)
                    </h3>
                    <span className="text-[11px] font-bold px-2.5 py-1 rounded-full bg-indigo-500/10 text-indigo-500 border border-indigo-500/20">
                      {employerOtpEmailEnabled && employerOtpSmsEnabled
                        ? 'Both Active (Employer Chooses Before Send)'
                        : employerOtpEmailEnabled
                          ? 'Email OTP Only'
                          : 'SMS OTP Only'}
                    </span>
                  </div>

                  <p className="text-xs theme-muted">
                    Choose which verification mediums are enabled for Employer Login 2FA. When both are active, employers are asked before sending whether they want the OTP delivered via Email or SMS.
                  </p>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <label
                      className={`p-4 rounded-xl border cursor-pointer transition-all flex items-start gap-3 ${
                        employerOtpEmailEnabled
                          ? 'border-indigo-500/50 bg-indigo-500/5'
                          : 'theme-border hover:bg-slate-50 dark:hover:bg-slate-800/40'
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={employerOtpEmailEnabled}
                        onChange={(e) => {
                          if (!e.target.checked && !employerOtpSmsEnabled) {
                            setSaveError('At least one OTP medium (Email or SMS) must remain active.');
                            return;
                          }
                          setSaveError(null);
                          setEmployerOtpEmailEnabled(e.target.checked);
                        }}
                        className="mt-0.5 w-4 h-4 rounded text-indigo-600 focus:ring-indigo-500"
                      />
                      <div className="space-y-0.5">
                        <div className="text-xs font-black theme-text flex items-center gap-1.5">
                          <Mail className="w-3.5 h-3.5 text-indigo-500" />
                          <span>Activate Email OTP</span>
                        </div>
                        <p className="text-[11px] theme-muted">
                          Send 6-digit login verification OTP to employer&apos;s registered email address.
                        </p>
                      </div>
                    </label>

                    <label
                      className={`p-4 rounded-xl border cursor-pointer transition-all flex items-start gap-3 ${
                        employerOtpSmsEnabled
                          ? 'border-emerald-500/50 bg-emerald-500/5'
                          : 'theme-border hover:bg-slate-50 dark:hover:bg-slate-800/40'
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={employerOtpSmsEnabled}
                        onChange={(e) => {
                          if (!e.target.checked && !employerOtpEmailEnabled) {
                            setSaveError('At least one OTP medium (Email or SMS) must remain active.');
                            return;
                          }
                          setSaveError(null);
                          setEmployerOtpSmsEnabled(e.target.checked);
                        }}
                        className="mt-0.5 w-4 h-4 rounded text-indigo-600 focus:ring-indigo-500"
                      />
                      <div className="space-y-0.5">
                        <div className="text-xs font-black theme-text flex items-center gap-1.5">
                          <Phone className="w-3.5 h-3.5 text-emerald-500" />
                          <span>Activate SMS OTP</span>
                        </div>
                        <p className="text-[11px] theme-muted">
                          Send 6-digit login verification OTP via SMS to employer&apos;s mobile number.
                        </p>
                      </div>
                    </label>
                  </div>
                </div>

                <div className="flex justify-end">
                  <button
                    type="submit"
                    disabled={savingGeneral}
                    className="px-6 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:opacity-60 text-white font-black text-xs shadow-md transition-all flex items-center gap-2 cursor-pointer"
                  >
                    {savingGeneral ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
                    <span>{savingGeneral ? 'Saving...' : 'Save Configuration'}</span>
                  </button>
                </div>
              </form>
            )}
          </div>
        )}

        {/* ========================================================= */}
        {/* TAB 2: LOCATIONS MASTER (Cities, States, Countries)       */}
        {/* ========================================================= */}
        {activeTab === 'locations' && (
          <div className="space-y-6">
            {/* Top Interactive Sandbox */}
            <div className="p-5 rounded-2xl bg-gradient-to-r from-indigo-500/10 via-purple-500/10 to-transparent border border-indigo-500/20 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div className="space-y-1">
                <div className="flex items-center gap-2 text-indigo-600 dark:text-indigo-400 font-extrabold text-xs uppercase tracking-wider">
                  <Sparkles className="w-4 h-4" /> Live Auto-Dropdown Preview
                </div>
                <h4 className="text-sm font-bold theme-text">
                  Test the Candidate / Recruiter Auto Dropdown with Search & Select
                </h4>
                <p className="text-xs theme-muted">
                  Type any city, state, or country below to experience the instant autocomplete dropdown:
                </p>
              </div>

              <div className="w-full md:w-80">
                <LocationSearchDropdown
                  value={testSelectedLocation}
                  onChange={(val) => setTestSelectedLocation(val)}
                  placeholder="Try searching Bengaluru, Austin, London..."
                />
              </div>
            </div>

            {/* Controls Bar */}
            <div className="flex flex-col sm:flex-row items-center justify-between gap-3">
              <div className="relative w-full sm:w-80">
                <Search className="w-4 h-4 absolute left-3 top-3 text-slate-400" />
                <input
                  type="text"
                  value={locationSearch}
                  onChange={(e) => setLocationSearch(e.target.value)}
                  placeholder="Filter master cities, states, countries..."
                  className="w-full pl-9 pr-4 py-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-xs theme-text outline-none focus:border-indigo-500 shadow-sm"
                />
              </div>

              <div className="flex items-center gap-2 w-full sm:w-auto justify-end">
                <button
                  onClick={openAddLocationModal}
                  className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs shadow-md transition-all flex items-center gap-1.5 cursor-pointer"
                >
                  <Plus className="w-4 h-4" /> Add Master Location
                </button>
              </div>
            </div>

            {locationFeedback && (
              <div
                className={`p-3.5 rounded-xl text-xs font-bold flex items-center justify-between animate-in fade-in ${
                  locationFeedback.type === 'success'
                    ? 'bg-emerald-500/10 border border-emerald-500/30 text-emerald-600 dark:text-emerald-400'
                    : 'bg-rose-500/10 border border-rose-500/30 text-rose-600 dark:text-rose-400'
                }`}
              >
                <div className="flex items-center gap-2">
                  {locationFeedback.type === 'success' ? <CheckCircle2 className="w-4 h-4" /> : <AlertTriangle className="w-4 h-4" />}
                  <span>{locationFeedback.message}</span>
                </div>
                <button onClick={() => setLocationFeedback(null)} className="opacity-70 hover:opacity-100 cursor-pointer">
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            )}

            {/* Locations Table */}
            <div className="rounded-2xl border theme-border theme-surface overflow-hidden shadow-sm">
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 dark:bg-slate-900/60 border-b theme-border text-slate-500 dark:text-slate-400 font-extrabold uppercase tracking-wider">
                    <tr>
                      <th className="px-5 py-3.5">City</th>
                      <th className="px-5 py-3.5">State / Province</th>
                      <th className="px-5 py-3.5">Country</th>
                      <th className="px-5 py-3.5">Popular Destination</th>
                      <th className="px-5 py-3.5">Status</th>
                      <th className="px-5 py-3.5 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y theme-border">
                    {locationLoading ? (
                      <tr>
                        <td colSpan={6} className="py-12 text-center theme-muted">
                          <Loader2 className="w-5 h-5 animate-spin mx-auto text-indigo-500 mb-2" />
                          Loading master locations database...
                        </td>
                      </tr>
                    ) : filteredLocations.length === 0 ? (
                      <tr>
                        <td colSpan={6} className="py-12 text-center theme-muted">
                          No locations match your search criteria.
                        </td>
                      </tr>
                    ) : (
                      filteredLocations.map((loc) => (
                        <tr
                          key={loc.id}
                          className={`hover:bg-slate-50/50 dark:hover:bg-slate-800/40 transition-colors ${
                            loc.isActive === false ? 'opacity-60' : ''
                          }`}
                        >
                          <td className="px-5 py-3.5 font-bold theme-text flex items-center gap-2">
                            <MapPin className="w-3.5 h-3.5 text-indigo-500 flex-shrink-0" />
                            <span>{loc.city}</span>
                          </td>
                          <td className="px-5 py-3.5 theme-muted">{loc.state || '—'}</td>
                          <td className="px-5 py-3.5 font-medium theme-text">{loc.country}</td>
                          <td className="px-5 py-3.5">
                            {loc.isPopular ? (
                              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-extrabold bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/20">
                                <Sparkles className="w-3 h-3" /> Popular Hub
                              </span>
                            ) : (
                              <span className="text-[10px] text-slate-400 font-semibold">Standard</span>
                            )}
                          </td>
                          <td className="px-5 py-3.5">
                            <span
                              className={`inline-flex px-2 py-0.5 rounded-full text-[10px] font-bold ${
                                loc.isActive !== false
                                  ? 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400'
                                  : 'bg-slate-200 dark:bg-slate-800 text-slate-500'
                              }`}
                            >
                              {loc.isActive !== false ? 'Active' : 'Inactive'}
                            </span>
                          </td>
                          <td className="px-5 py-3.5 text-right">
                            <div className="flex items-center justify-end gap-1">
                              <button
                                onClick={() => openEditLocationModal(loc)}
                                className="p-1.5 text-slate-400 hover:text-indigo-500 rounded-lg hover:bg-indigo-50 dark:hover:bg-indigo-950/40 transition-colors cursor-pointer"
                                title="Edit location"
                              >
                                <Edit2 className="w-3.5 h-3.5" />
                              </button>
                              <button
                                onClick={() => handleDeleteLocation(loc.id)}
                                className="p-1.5 text-slate-400 hover:text-rose-500 rounded-lg hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors cursor-pointer"
                                title="Delete location"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {/* ========================================================= */}
        {/* TAB 3: SKILLS & WORKDAY-STYLE TAXONOMY                     */}
        {/* ========================================================= */}
        {activeTab === 'skills' && (
          <div className="space-y-6">
            {/* Workday Live Test Bench Box */}
            <div className="p-6 rounded-2xl bg-slate-900 text-white shadow-xl border border-slate-800 space-y-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <div className="p-2 rounded-xl bg-indigo-500/20 text-indigo-400 border border-indigo-500/30">
                    <Sparkles className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="text-sm font-extrabold tracking-tight text-white flex items-center gap-2">
                      Workday-Style Skill Suggestions Engine
                      <span className="px-2 py-0.5 rounded-full text-[9px] uppercase font-black bg-indigo-500 text-white">
                        Live Tester
                      </span>
                    </h3>
                    <p className="text-xs text-slate-400">
                      As candidates and recruiters type a keyword, intelligent clusters automatically suggest synonyms &amp; related tech.
                    </p>
                  </div>
                </div>
              </div>

              {/* Test Input */}
              <div className="relative">
                <Search className="w-4 h-4 absolute left-3.5 top-3.5 text-slate-400" />
                <input
                  type="text"
                  value={testSkillQuery}
                  onChange={(e) => setTestSkillQuery(e.target.value)}
                  placeholder="Type 'java', 'spring', 'python', 'cloud', 'react'..."
                  className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-xs text-white placeholder-slate-500 outline-none focus:border-indigo-500 font-bold"
                />
              </div>

              {/* Live Workday Suggestion Preview */}
              {testSkillResults && (
                <div className="p-4 rounded-xl bg-slate-950/70 border border-slate-800 space-y-3">
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-slate-400">
                      Simulated suggestion dropdown for &quot;<span className="text-indigo-400 font-bold">{testSkillQuery}</span>&quot;:
                    </span>
                    <span className="text-[11px] text-emerald-400 font-semibold flex items-center gap-1">
                      <CheckCircle2 className="w-3.5 h-3.5" /> {testSkillResults.suggestions.length} suggestions returned
                    </span>
                  </div>

                  <div className="flex flex-wrap gap-2 pt-1">
                    {testSkillResults.suggestions.map((kw, i) => (
                      <span
                        key={i}
                        className={`px-3 py-1 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-all ${
                          kw.toLowerCase().includes(testSkillQuery.toLowerCase())
                            ? 'bg-indigo-600 text-white font-bold shadow-md'
                            : 'bg-slate-800 text-slate-300 border border-slate-700'
                        }`}
                      >
                        <Tag className="w-3 h-3 opacity-60" />
                        <span>{kw}</span>
                      </span>
                    ))}
                  </div>

                  {testSkillResults.clusters && testSkillResults.clusters.length > 0 && (
                    <div className="pt-2 border-t border-slate-800 text-[11px] text-slate-400 flex items-center gap-3">
                      <span className="font-bold text-slate-300">Matched Clusters:</span>
                      {testSkillResults.clusters.map((c, i) => (
                        <span key={i} className="px-2 py-0.5 rounded bg-slate-800 text-indigo-300 font-medium">
                          {c.name} ({c.category})
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Action Bar */}
            <div className="flex flex-col sm:flex-row items-center justify-between gap-3">
              <div className="relative w-full sm:w-80">
                <Search className="w-4 h-4 absolute left-3 top-3 text-slate-400" />
                <input
                  type="text"
                  value={skillsSearch}
                  onChange={(e) => setSkillsSearch(e.target.value)}
                  placeholder="Filter skill clusters or keywords..."
                  className="w-full pl-9 pr-4 py-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-xs theme-text outline-none focus:border-indigo-500 shadow-sm"
                />
              </div>

              <button
                onClick={openAddSkillModal}
                className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs shadow-md transition-all flex items-center gap-1.5 cursor-pointer"
              >
                <Plus className="w-4 h-4" /> Add Skill Taxonomy Cluster
              </button>
            </div>

            {skillFeedback && (
              <div
                className={`p-3.5 rounded-xl text-xs font-bold flex items-center justify-between animate-in fade-in ${
                  skillFeedback.type === 'success'
                    ? 'bg-emerald-500/10 border border-emerald-500/30 text-emerald-600 dark:text-emerald-400'
                    : 'bg-rose-500/10 border border-rose-500/30 text-rose-600 dark:text-rose-400'
                }`}
              >
                <div className="flex items-center gap-2">
                  {skillFeedback.type === 'success' ? <CheckCircle2 className="w-4 h-4" /> : <AlertTriangle className="w-4 h-4" />}
                  <span>{skillFeedback.message}</span>
                </div>
                <button onClick={() => setSkillFeedback(null)} className="opacity-70 hover:opacity-100 cursor-pointer">
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            )}

            {/* Skills Taxonomy Grid */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {skillsLoading ? (
                <div className="col-span-2 py-16 text-center theme-muted text-xs">
                  <Loader2 className="w-6 h-6 animate-spin mx-auto text-indigo-500 mb-2" />
                  Loading skill taxonomy clusters...
                </div>
              ) : filteredSkills.length === 0 ? (
                <div className="col-span-2 py-16 text-center theme-muted text-xs">
                  No skills match your filter.
                </div>
              ) : (
                filteredSkills.map((cluster) => (
                  <div
                    key={cluster.id}
                    className={`p-5 rounded-2xl border theme-border theme-surface shadow-sm space-y-3 relative group ${
                      cluster.isActive === false ? 'opacity-65' : ''
                    }`}
                  >
                    <div className="flex items-start justify-between">
                      <div>
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span className="text-[10px] font-black uppercase tracking-wider px-2 py-0.5 rounded-full bg-indigo-500/10 text-indigo-600 dark:text-indigo-400">
                            {cluster.category}
                          </span>
                          <span
                            className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                              cluster.isActive !== false
                                ? 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400'
                                : 'bg-slate-200 dark:bg-slate-800 text-slate-500'
                            }`}
                          >
                            {cluster.isActive !== false ? 'Active' : 'Inactive'}
                          </span>
                        </div>
                        <h4 className="text-sm font-extrabold theme-text mt-1.5 flex items-center gap-1.5">
                          <Tag className="w-4 h-4 text-indigo-500" /> {cluster.name}
                        </h4>
                      </div>

                      <div className="flex items-center gap-1">
                        <button
                          onClick={() => openEditSkillModal(cluster)}
                          className="text-slate-400 hover:text-indigo-500 p-1.5 rounded-lg hover:bg-indigo-50 dark:hover:bg-indigo-950/40 transition-colors cursor-pointer"
                          title="Edit skill taxonomy cluster"
                        >
                          <Edit2 className="w-4 h-4" />
                        </button>
                        <button
                          onClick={() => handleDeleteSkill(cluster.id)}
                          className="text-slate-400 hover:text-rose-500 p-1.5 rounded-lg hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors cursor-pointer"
                          title="Delete cluster"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>

                    <div className="flex flex-wrap gap-1.5 pt-1">
                      {cluster.keywords &&
                        cluster.keywords.map((kw, i) => (
                          <span
                            key={i}
                            className="px-2.5 py-1 rounded-lg text-xs font-semibold bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200"
                          >
                            {kw}
                          </span>
                        ))}
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        )}

        {/* ========================================================= */}
        {/* TAB 4: EXPERIENCE RANGES                                  */}
        {/* ========================================================= */}
        {activeTab === 'experience' && (
          <div className="space-y-6">
            <div className="flex flex-col sm:flex-row items-center justify-between gap-3">
              <div>
                <h3 className="text-sm font-extrabold theme-text">Experience Brackets &amp; Matching Rules</h3>
                <p className="text-xs theme-muted">
                  Configured brackets appear in candidate filters and job posting selectors.
                </p>
              </div>

              <button
                onClick={openAddExpModal}
                className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs shadow-md transition-all flex items-center gap-1.5 cursor-pointer"
              >
                <Plus className="w-4 h-4" /> Add Experience Bracket
              </button>
            </div>

            {expFeedback && (
              <div
                className={`p-3.5 rounded-xl text-xs font-bold flex items-center justify-between animate-in fade-in ${
                  expFeedback.type === 'success'
                    ? 'bg-emerald-500/10 border border-emerald-500/30 text-emerald-600 dark:text-emerald-400'
                    : 'bg-rose-500/10 border border-rose-500/30 text-rose-600 dark:text-rose-400'
                }`}
              >
                <div className="flex items-center gap-2">
                  {expFeedback.type === 'success' ? <CheckCircle2 className="w-4 h-4" /> : <AlertTriangle className="w-4 h-4" />}
                  <span>{expFeedback.message}</span>
                </div>
                <button onClick={() => setExpFeedback(null)} className="opacity-70 hover:opacity-100 cursor-pointer">
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {expLoading ? (
                <div className="col-span-3 py-16 text-center theme-muted text-xs">
                  <Loader2 className="w-6 h-6 animate-spin mx-auto text-indigo-500 mb-2" />
                  Loading experience brackets...
                </div>
              ) : expRanges.length === 0 ? (
                <div className="col-span-3 py-16 text-center theme-muted text-xs">
                  No experience ranges found.
                </div>
              ) : (
                expRanges.map((rng) => (
                  <div
                    key={rng.id}
                    className={`p-5 rounded-2xl border theme-border theme-surface shadow-sm space-y-3 flex flex-col justify-between ${
                      rng.isActive === false ? 'opacity-65' : ''
                    }`}
                  >
                    <div className="flex items-start justify-between">
                      <div className="flex items-center gap-2">
                        <div className="w-8 h-8 rounded-xl bg-indigo-500/10 text-indigo-500 flex items-center justify-center font-black text-xs">
                          {rng.sortOrder}
                        </div>
                        <div>
                          <h4 className="text-xs font-black theme-text">{rng.label}</h4>
                          <span className="text-[11px] text-slate-400">
                            {rng.minYears} - {rng.maxYears >= 20 ? '20+' : rng.maxYears} Years
                          </span>
                        </div>
                      </div>

                      <div className="flex items-center gap-1">
                        <button
                          onClick={() => openEditExpModal(rng)}
                          className="text-slate-400 hover:text-indigo-500 p-1.5 rounded-lg hover:bg-indigo-50 dark:hover:bg-indigo-950/40 transition-colors cursor-pointer"
                          title="Edit bracket"
                        >
                          <Edit2 className="w-3.5 h-3.5" />
                        </button>
                        <button
                          onClick={() => handleDeleteExpRange(rng.id)}
                          className="text-slate-400 hover:text-rose-500 p-1.5 rounded-lg hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors cursor-pointer"
                          title="Delete bracket"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>

                    <div className="pt-2 border-t theme-border flex items-center justify-between text-[11px] theme-muted">
                      <span>
                        Status:{' '}
                        <strong className={rng.isActive !== false ? 'text-emerald-500 font-bold' : 'text-slate-400 font-bold'}>
                          {rng.isActive !== false ? 'Active' : 'Inactive'}
                        </strong>
                      </span>
                      <span className="px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-[10px] font-bold">
                        Sort #{rng.sortOrder}
                      </span>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        )}

        {/* ========================================================= */}
        {/* TAB 5: RESTRICTED EMAIL DOMAINS                           */}
        {/* ========================================================= */}
        {activeTab === 'restricted-domains' && (
          <div className="space-y-6 animate-in fade-in">
            {/* Header Banner & Global Actions */}
            <div className="glass-card rounded-2xl p-6 border-slate-200 dark:border-slate-800 space-y-4">
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-slate-200 dark:border-slate-800 pb-4">
                <div>
                  <h2 className="text-lg font-black theme-text flex items-center gap-2">
                    <ShieldAlert className="w-5 h-5 text-amber-500" /> Restricted Employer Email Domains
                  </h2>
                  <p className="text-xs theme-muted mt-1 max-w-2xl">
                    Configure email domains that are prohibited during employer/company registration. Employers will be required to register with official corporate/business domains rather than consumer or disposable webmail.
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    onClick={handleSeedDefaultDomains}
                    disabled={domainsLoading}
                    className="px-3.5 py-2 rounded-xl border theme-border theme-text text-xs font-bold hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center gap-1.5 transition-all cursor-pointer shadow-xs"
                    title="Populate common consumer providers: Gmail, Yahoo, Outlook, Hotmail, etc."
                  >
                    <RefreshCw className={`w-3.5 h-3.5 ${domainsLoading ? 'animate-spin' : ''}`} />
                    <span>Restore Public Providers</span>
                  </button>
                  <button
                    onClick={openAddDomainModal}
                    className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold flex items-center gap-1.5 shadow-md transition-all cursor-pointer"
                  >
                    <Plus className="w-4 h-4" /> Add Restricted Domain
                  </button>
                </div>
              </div>

              {/* Status & Feedback Alerts */}
              {domainFeedback && (
                <div
                  className={`p-3.5 rounded-xl text-xs font-bold flex items-center justify-between animate-in fade-in ${
                    domainFeedback.type === 'success'
                      ? 'bg-emerald-500/10 border border-emerald-500/30 text-emerald-600 dark:text-emerald-400'
                      : 'bg-rose-500/10 border border-rose-500/30 text-rose-600 dark:text-rose-400'
                  }`}
                >
                  <div className="flex items-center gap-2">
                    {domainFeedback.type === 'success' ? <CheckCircle2 className="w-4 h-4" /> : <AlertTriangle className="w-4 h-4" />}
                    <span>{domainFeedback.message}</span>
                  </div>
                  <button onClick={() => setDomainFeedback(null)} className="opacity-70 hover:opacity-100">
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              )}

              {/* Summary Metric Counters */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-1">
                <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-900 border theme-border">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-bold theme-muted uppercase tracking-wider">Total Blocklist</span>
                    <AtSign className="w-4 h-4 text-indigo-500" />
                  </div>
                  <div className="text-2xl font-black theme-text mt-1">{restrictedDomains.length}</div>
                  <p className="text-[10px] theme-muted mt-0.5">Configured email domains</p>
                </div>

                <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-900 border theme-border">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-bold theme-muted uppercase tracking-wider">Actively Enforced</span>
                    <Ban className="w-4 h-4 text-rose-500" />
                  </div>
                  <div className="text-2xl font-black text-rose-600 dark:text-rose-400 mt-1">
                    {restrictedDomains.filter((d) => d.isActive).length}
                  </div>
                  <p className="text-[10px] theme-muted mt-0.5">Strictly blocked at onboarding</p>
                </div>

                <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-900 border theme-border">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-bold theme-muted uppercase tracking-wider">Permitted / Inactive</span>
                    <CheckCircle className="w-4 h-4 text-emerald-500" />
                  </div>
                  <div className="text-2xl font-black text-emerald-600 dark:text-emerald-400 mt-1">
                    {restrictedDomains.filter((d) => !d.isActive).length}
                  </div>
                  <p className="text-[10px] theme-muted mt-0.5">Paused or whitelisted</p>
                </div>
              </div>
            </div>

            {/* Live Policy Sandbox Tester */}
            <div className="glass-card rounded-2xl p-5 border-slate-200 dark:border-slate-800 space-y-3">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-xs font-black theme-text uppercase tracking-wider flex items-center gap-1.5">
                    <Sparkles className="w-4 h-4 text-amber-500" /> Interactive Policy Sandbox Tester
                  </h3>
                  <p className="text-[11px] theme-muted">Test how any email or domain is evaluated when an employer registers.</p>
                </div>
              </div>

              <form onSubmit={handleTestEmail} className="flex flex-col sm:flex-row items-center gap-3">
                <div className="relative flex-1 w-full">
                  <Mail className="absolute left-3 top-3 w-4 h-4 theme-muted" />
                  <input
                    type="text"
                    required
                    placeholder="Enter email to test, e.g. sarah@gmail.com or hr@apple.com"
                    value={testEmail}
                    onChange={(e) => setTestEmail(e.target.value)}
                    className="w-full pl-9 pr-3.5 py-2.5 rounded-xl border theme-border theme-input theme-text text-xs outline-none focus:ring-2 focus:ring-indigo-500 font-medium"
                  />
                </div>
                <button
                  type="submit"
                  disabled={testingEmail}
                  className="w-full sm:w-auto px-5 py-2.5 rounded-xl bg-slate-900 dark:bg-white text-white dark:text-slate-900 text-xs font-extrabold hover:bg-slate-800 transition-all flex items-center justify-center gap-1.5 cursor-pointer shadow-xs"
                >
                  {testingEmail ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Shield className="w-3.5 h-3.5" />}
                  <span>Evaluate Policy</span>
                </button>
              </form>

              {testResult && (
                <div
                  className={`p-3.5 rounded-xl text-xs flex items-center gap-2.5 animate-in fade-in ${
                    testResult.restricted
                      ? 'bg-rose-500/10 border border-rose-500/30 text-rose-700 dark:text-rose-300'
                      : 'bg-emerald-500/10 border border-emerald-500/30 text-emerald-700 dark:text-emerald-300'
                  }`}
                >
                  {testResult.restricted ? (
                    <Ban className="w-5 h-5 flex-shrink-0 text-rose-500" />
                  ) : (
                    <CheckCircle2 className="w-5 h-5 flex-shrink-0 text-emerald-500" />
                  )}
                  <div>
                    <span className="font-extrabold block">
                      {testResult.restricted ? '🚫 REGISTRATION RESTRICTED' : '✅ REGISTRATION PERMITTED'}
                    </span>
                    <span className="text-[11px] opacity-90">
                      {testResult.message || `Domain "@${testResult.domain}" is acceptable as a corporate email.`}
                    </span>
                  </div>
                </div>
              )}
            </div>

            {/* Search & Domain List Table */}
            <div className="glass-card rounded-2xl p-5 border-slate-200 dark:border-slate-800 space-y-4">
              <div className="flex flex-col sm:flex-row items-center justify-between gap-3">
                <div className="relative w-full sm:w-72">
                  <Search className="absolute left-3 top-2.5 w-4 h-4 theme-muted" />
                  <input
                    type="text"
                    placeholder="Search restricted domains..."
                    value={domainSearch}
                    onChange={(e) => setDomainSearch(e.target.value)}
                    className="w-full pl-9 pr-3.5 py-2 rounded-xl border theme-border theme-input theme-text text-xs outline-none focus:border-indigo-500"
                  />
                </div>
                <span className="text-xs theme-muted font-semibold">
                  Showing{' '}
                  <strong className="theme-text">
                    {
                      restrictedDomains.filter(
                        (d) =>
                          d.domain.toLowerCase().includes(domainSearch.toLowerCase()) ||
                          d.description?.toLowerCase().includes(domainSearch.toLowerCase()),
                      ).length
                    }
                  </strong>{' '}
                  of {restrictedDomains.length} domains
                </span>
              </div>

              {domainsLoading ? (
                <div className="py-12 text-center text-xs theme-muted flex items-center justify-center gap-2">
                  <Loader2 className="w-5 h-5 animate-spin text-indigo-500" />
                  <span>Loading domain restriction rules...</span>
                </div>
              ) : restrictedDomains.length === 0 ? (
                <div className="py-12 text-center theme-muted text-xs space-y-2">
                  <ShieldAlert className="w-8 h-8 text-slate-400 mx-auto opacity-50" />
                  <p className="font-bold theme-text">No restricted email domains configured.</p>
                  <p className="text-[11px]">Click "Restore Public Providers" to seed standard consumer providers.</p>
                </div>
              ) : (
                <div className="overflow-x-auto rounded-xl border theme-border">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-slate-50 dark:bg-slate-900 border-b theme-border text-slate-500 dark:text-slate-400 text-[10px] uppercase font-black tracking-wider">
                      <tr>
                        <th className="py-3 px-4">Domain</th>
                        <th className="py-3 px-4">Category / Policy Rationale</th>
                        <th className="py-3 px-4 text-center">Status</th>
                        <th className="py-3 px-4 text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y theme-border">
                      {restrictedDomains
                        .filter(
                          (d) =>
                            d.domain.toLowerCase().includes(domainSearch.toLowerCase()) ||
                            d.description?.toLowerCase().includes(domainSearch.toLowerCase()),
                        )
                        .map((d) => (
                          <tr key={d.id} className="hover:bg-slate-50/50 dark:hover:bg-slate-900/50 transition-colors">
                            <td className="py-3 px-4 font-mono font-bold text-xs theme-text">
                              <span className="px-2 py-0.5 rounded-md bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 border border-indigo-500/20">
                                @{d.domain}
                              </span>
                            </td>
                            <td className="py-3 px-4 theme-muted font-medium">{d.description || 'Restricted domain'}</td>
                            <td className="py-3 px-4 text-center">
                              <button
                                onClick={() => handleToggleDomainActive(d.id, d.isActive)}
                                className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-black cursor-pointer transition-all ${
                                  d.isActive
                                    ? 'bg-rose-500/10 text-rose-600 dark:text-rose-400 border border-rose-500/20'
                                    : 'bg-slate-100 dark:bg-slate-800 text-slate-500 border border-slate-200 dark:border-slate-700'
                                }`}
                                title="Click to toggle active enforcement"
                              >
                                {d.isActive ? <Ban className="w-3 h-3" /> : <CheckCircle className="w-3 h-3" />}
                                <span>{d.isActive ? 'RESTRICTED' : 'INACTIVE'}</span>
                              </button>
                            </td>
                            <td className="py-3 px-4 text-right">
                              <div className="flex items-center justify-end gap-1.5">
                                <button
                                  onClick={() => openEditDomainModal(d)}
                                  className="p-1.5 rounded-lg text-slate-400 hover:text-indigo-500 cursor-pointer"
                                  title="Edit domain & rationale"
                                >
                                  <Edit2 className="w-3.5 h-3.5" />
                                </button>
                                <button
                                  onClick={() => handleToggleDomainActive(d.id, d.isActive)}
                                  className="p-1.5 rounded-lg theme-muted hover:text-indigo-500 cursor-pointer"
                                  title={d.isActive ? 'Pause restriction' : 'Enforce restriction'}
                                >
                                  {d.isActive ? <ToggleRight className="w-4 h-4 text-emerald-500" /> : <ToggleLeft className="w-4 h-4 text-slate-400" />}
                                </button>
                                <button
                                  onClick={() => handleDeleteDomain(d.id, d.domain)}
                                  className="p-1.5 rounded-lg text-slate-400 hover:text-rose-500 cursor-pointer"
                                  title="Delete domain from restriction list"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            </td>
                          </tr>
                        ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        )}

        {/* ========================================================= */}
        {/* MODAL: ADD / EDIT RESTRICTED DOMAIN                       */}
        {/* ========================================================= */}
        {showAddDomainModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4">
            <div className="max-w-md w-full theme-surface border theme-border rounded-2xl p-6 shadow-2xl space-y-4 animate-in fade-in zoom-in-95">
              <div className="flex items-center justify-between border-b theme-border pb-3">
                <h3 className="text-sm font-black theme-text flex items-center gap-2">
                  <ShieldAlert className="w-4 h-4 text-amber-500" />
                  {editingDomainId ? 'Edit Restricted Email Domain' : 'Add Restricted Email Domain'}
                </h3>
                <button
                  onClick={() => {
                    setShowAddDomainModal(false);
                    setEditingDomainId(null);
                  }}
                  className="theme-muted hover:theme-text cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {domainModalError && (
                <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-600 dark:text-rose-400 text-xs font-bold">
                  {domainModalError}
                </div>
              )}

              <form onSubmit={handleSaveDomain} className="space-y-4">
                <div>
                  <label className="text-xs font-bold theme-text block mb-1">Domain Name *</label>
                  <div className="relative">
                    <AtSign className="absolute left-3 top-3 w-4 h-4 theme-muted" />
                    <input
                      type="text"
                      required
                      placeholder="e.g. mailinator.com or tempmail.org"
                      value={newDomain.domain}
                      onChange={(e) => setNewDomain({ ...newDomain, domain: e.target.value })}
                      className="w-full pl-9 pr-3.5 py-2.5 rounded-xl border theme-border theme-input theme-text text-xs outline-none focus:border-indigo-500 font-mono"
                    />
                  </div>
                  <p className="text-[10px] theme-muted mt-1">Leading "@" will be automatically trimmed.</p>
                </div>

                <div>
                  <label className="text-xs font-bold theme-text block mb-1">Reason / Description</label>
                  <input
                    type="text"
                    placeholder="e.g. Disposable throwaway webmail or Competitor domain"
                    value={newDomain.description}
                    onChange={(e) => setNewDomain({ ...newDomain, description: e.target.value })}
                    className="w-full px-3.5 py-2.5 rounded-xl border theme-border theme-input theme-text text-xs outline-none focus:border-indigo-500"
                  />
                </div>

                <div className="flex items-center gap-2 pt-1">
                  <input
                    type="checkbox"
                    id="enforceNow"
                    checked={newDomain.isActive}
                    onChange={(e) => setNewDomain({ ...newDomain, isActive: e.target.checked })}
                    className="w-4 h-4 rounded text-indigo-600 focus:ring-indigo-500 cursor-pointer"
                  />
                  <label htmlFor="enforceNow" className="text-xs font-bold theme-text cursor-pointer">
                    Enforce restriction at employer registration
                  </label>
                </div>

                <div className="flex justify-end gap-2 pt-3 border-t theme-border">
                  <button
                    type="button"
                    onClick={() => {
                      setShowAddDomainModal(false);
                      setEditingDomainId(null);
                    }}
                    className="px-4 py-2 rounded-xl border theme-border theme-text text-xs font-bold hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={addingDomain}
                    className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold shadow-md cursor-pointer flex items-center gap-1.5"
                  >
                    {addingDomain ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
                    <span>{editingDomainId ? 'Update Domain' : 'Save Domain'}</span>
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* ========================================================= */}
        {/* MODAL: ADD / EDIT MASTER LOCATION                         */}
        {/* ========================================================= */}
        {showAddLocationModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4">
            <div className="max-w-md w-full theme-surface border theme-border rounded-2xl p-6 shadow-2xl space-y-4 animate-in fade-in zoom-in-95">
              <div className="flex items-center justify-between border-b theme-border pb-3">
                <h3 className="text-sm font-black theme-text flex items-center gap-2">
                  <MapPin className="w-4 h-4 text-indigo-500" />
                  {editingLocationId ? 'Edit Master Location' : 'Add Master Location'}
                </h3>
                <button
                  onClick={() => {
                    setShowAddLocationModal(false);
                    setEditingLocationId(null);
                  }}
                  className="theme-muted hover:theme-text cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {locationModalError && (
                <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-600 dark:text-rose-400 text-xs font-bold">
                  {locationModalError}
                </div>
              )}

              <form onSubmit={handleSaveLocation} className="space-y-4">
                <div>
                  <label className="text-xs font-bold theme-text block mb-1">City Name *</label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Bengaluru, Austin, London"
                    value={newLocation.city}
                    onChange={(e) => setNewLocation({ ...newLocation, city: e.target.value })}
                    className="w-full px-3.5 py-2.5 rounded-xl border theme-border theme-input theme-text text-xs outline-none focus:border-indigo-500"
                  />
                </div>

                <div>
                  <label className="text-xs font-bold theme-text block mb-1">State / Province</label>
                  <input
                    type="text"
                    placeholder="e.g. Karnataka, Texas, Greater London"
                    value={newLocation.state}
                    onChange={(e) => setNewLocation({ ...newLocation, state: e.target.value })}
                    className="w-full px-3.5 py-2.5 rounded-xl border theme-border theme-input theme-text text-xs outline-none focus:border-indigo-500"
                  />
                </div>

                <div>
                  <label className="text-xs font-bold theme-text block mb-1">Country *</label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. India, United States, United Kingdom"
                    value={newLocation.country}
                    onChange={(e) => setNewLocation({ ...newLocation, country: e.target.value })}
                    className="w-full px-3.5 py-2.5 rounded-xl border theme-border theme-input theme-text text-xs outline-none focus:border-indigo-500"
                  />
                </div>

                <div className="space-y-2 pt-1">
                  <label className="flex items-center gap-2 text-xs font-bold theme-text cursor-pointer">
                    <input
                      type="checkbox"
                      checked={newLocation.isPopular}
                      onChange={(e) => setNewLocation({ ...newLocation, isPopular: e.target.checked })}
                      className="w-4 h-4 rounded text-indigo-600 focus:ring-indigo-500"
                    />
                    <span>Mark as Popular Hub (Highlighted in Auto Dropdown)</span>
                  </label>

                  <label className="flex items-center gap-2 text-xs font-bold theme-text cursor-pointer">
                    <input
                      type="checkbox"
                      checked={newLocation.isActive}
                      onChange={(e) => setNewLocation({ ...newLocation, isActive: e.target.checked })}
                      className="w-4 h-4 rounded text-indigo-600 focus:ring-indigo-500"
                    />
                    <span>Active in Location Auto-Dropdown</span>
                  </label>
                </div>

                <div className="flex justify-end gap-2 pt-3 border-t theme-border">
                  <button
                    type="button"
                    onClick={() => {
                      setShowAddLocationModal(false);
                      setEditingLocationId(null);
                    }}
                    className="px-4 py-2 rounded-xl border theme-border theme-text text-xs font-bold hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={savingLocation}
                    className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:opacity-60 text-white text-xs font-bold shadow-md flex items-center gap-1.5 cursor-pointer"
                  >
                    {savingLocation ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
                    <span>{editingLocationId ? 'Update Master Location' : 'Save Master Location'}</span>
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* ========================================================= */}
        {/* MODAL: ADD / EDIT SKILL CLUSTER                           */}
        {/* ========================================================= */}
        {showAddSkillModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4">
            <div className="max-w-lg w-full theme-surface border theme-border rounded-2xl p-6 shadow-2xl space-y-4 animate-in fade-in zoom-in-95">
              <div className="flex items-center justify-between border-b theme-border pb-3">
                <h3 className="text-sm font-black theme-text flex items-center gap-2">
                  <Sparkles className="w-4 h-4 text-indigo-500" />
                  {editingSkillId ? 'Edit Skill & Workday Taxonomy Cluster' : 'Add Skill & Workday Taxonomy Cluster'}
                </h3>
                <button
                  onClick={() => {
                    setShowAddSkillModal(false);
                    setEditingSkillId(null);
                  }}
                  className="theme-muted hover:theme-text cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {skillModalError && (
                <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-600 dark:text-rose-400 text-xs font-bold">
                  {skillModalError}
                </div>
              )}

              <form onSubmit={handleSaveSkill} className="space-y-4">
                <div>
                  <label className="text-xs font-bold theme-text block mb-1">Primary Skill Name *</label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Java, Python, Golang, Salesforce"
                    value={newSkill.name}
                    onChange={(e) => setNewSkill({ ...newSkill, name: e.target.value })}
                    className="w-full px-3.5 py-2.5 rounded-xl border theme-border theme-input theme-text text-xs outline-none focus:border-indigo-500"
                  />
                </div>

                <div>
                  <label className="text-xs font-bold theme-text block mb-1">Category</label>
                  <input
                    type="text"
                    placeholder="e.g. Backend & Enterprise, AI & Data Science"
                    value={newSkill.category}
                    onChange={(e) => setNewSkill({ ...newSkill, category: e.target.value })}
                    className="w-full px-3.5 py-2.5 rounded-xl border theme-border theme-input theme-text text-xs outline-none focus:border-indigo-500"
                  />
                </div>

                <div>
                  <label className="text-xs font-bold theme-text block mb-1">
                    Related Keywords / Synonyms (Comma Separated) *
                  </label>
                  <textarea
                    rows={3}
                    placeholder="e.g. Java, Spring, Spring Boot, Java Backend, Java Microservices, Hibernate, JPA"
                    value={newSkill.keywordsInput}
                    onChange={(e) => setNewSkill({ ...newSkill, keywordsInput: e.target.value })}
                    className="w-full px-3.5 py-2.5 rounded-xl border theme-border theme-input theme-text text-xs outline-none focus:border-indigo-500"
                  />
                  <p className="text-[10px] theme-muted mt-1">
                    When someone searches for any of these terms, the engine suggests the entire group Workday-style!
                  </p>
                </div>

                <label className="flex items-center gap-2 text-xs font-bold theme-text cursor-pointer pt-1">
                  <input
                    type="checkbox"
                    checked={newSkill.isActive}
                    onChange={(e) => setNewSkill({ ...newSkill, isActive: e.target.checked })}
                    className="w-4 h-4 rounded text-indigo-600 focus:ring-indigo-500"
                  />
                  <span>Active in Workday Skill Suggestions</span>
                </label>

                <div className="flex justify-end gap-2 pt-3 border-t theme-border">
                  <button
                    type="button"
                    onClick={() => {
                      setShowAddSkillModal(false);
                      setEditingSkillId(null);
                    }}
                    className="px-4 py-2 rounded-xl border theme-border theme-text text-xs font-bold hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={savingSkill}
                    className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:opacity-60 text-white text-xs font-bold shadow-md flex items-center gap-1.5 cursor-pointer"
                  >
                    {savingSkill ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
                    <span>{editingSkillId ? 'Update Skill Cluster' : 'Save Skill Cluster'}</span>
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* ========================================================= */}
        {/* MODAL: ADD / EDIT EXPERIENCE RANGE                        */}
        {/* ========================================================= */}
        {showAddExpModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4">
            <div className="max-w-md w-full theme-surface border theme-border rounded-2xl p-6 shadow-2xl space-y-4 animate-in fade-in zoom-in-95">
              <div className="flex items-center justify-between border-b theme-border pb-3">
                <h3 className="text-sm font-black theme-text flex items-center gap-2">
                  <Clock className="w-4 h-4 text-indigo-500" />
                  {editingExpId ? 'Edit Experience Bracket' : 'Add Experience Bracket'}
                </h3>
                <button
                  onClick={() => {
                    setShowAddExpModal(false);
                    setEditingExpId(null);
                  }}
                  className="theme-muted hover:theme-text cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {expModalError && (
                <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-600 dark:text-rose-400 text-xs font-bold">
                  {expModalError}
                </div>
              )}

              <form onSubmit={handleSaveExpRange} className="space-y-4">
                <div>
                  <label className="text-xs font-bold theme-text block mb-1">Bracket Label *</label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. 3 - 5 Yrs (Mid-Level)"
                    value={newExp.label}
                    onChange={(e) => setNewExp({ ...newExp, label: e.target.value })}
                    className="w-full px-3.5 py-2.5 rounded-xl border theme-border theme-input theme-text text-xs outline-none focus:border-indigo-500"
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="text-xs font-bold theme-text block mb-1">Min Years</label>
                    <input
                      type="number"
                      min={0}
                      value={newExp.minYears}
                      onChange={(e) => setNewExp({ ...newExp, minYears: parseInt(e.target.value, 10) || 0 })}
                      className="w-full px-3.5 py-2 rounded-xl border theme-border theme-input theme-text text-xs outline-none focus:border-indigo-500 font-bold"
                    />
                  </div>
                  <div>
                    <label className="text-xs font-bold theme-text block mb-1">Max Years</label>
                    <input
                      type="number"
                      min={newExp.minYears}
                      value={newExp.maxYears}
                      onChange={(e) => setNewExp({ ...newExp, maxYears: parseInt(e.target.value, 10) || 0 })}
                      className="w-full px-3.5 py-2 rounded-xl border theme-border theme-input theme-text text-xs outline-none focus:border-indigo-500 font-bold"
                    />
                  </div>
                </div>

                <div>
                  <label className="text-xs font-bold theme-text block mb-1">Sort Order</label>
                  <input
                    type="number"
                    min={1}
                    value={newExp.sortOrder}
                    onChange={(e) => setNewExp({ ...newExp, sortOrder: parseInt(e.target.value, 10) || 1 })}
                    className="w-full px-3.5 py-2 rounded-xl border theme-border theme-input theme-text text-xs outline-none focus:border-indigo-500 font-bold"
                  />
                </div>

                <label className="flex items-center gap-2 text-xs font-bold theme-text cursor-pointer pt-1">
                  <input
                    type="checkbox"
                    checked={newExp.isActive}
                    onChange={(e) => setNewExp({ ...newExp, isActive: e.target.checked })}
                    className="w-4 h-4 rounded text-indigo-600 focus:ring-indigo-500"
                  />
                  <span>Active in Job &amp; Candidate Filters</span>
                </label>

                <div className="flex justify-end gap-2 pt-3 border-t theme-border">
                  <button
                    type="button"
                    onClick={() => {
                      setShowAddExpModal(false);
                      setEditingExpId(null);
                    }}
                    className="px-4 py-2 rounded-xl border theme-border theme-text text-xs font-bold hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={savingExp}
                    className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:opacity-60 text-white text-xs font-bold shadow-md flex items-center gap-1.5 cursor-pointer"
                  >
                    {savingExp ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
                    <span>{editingExpId ? 'Update Bracket' : 'Save Bracket'}</span>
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
