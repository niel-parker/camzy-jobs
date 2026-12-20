'use client';

import React, { useEffect, useState } from 'react';
import { DashboardLayout } from './DashboardLayout';
import {
  Building2, ShieldCheck, Search, Sparkles, Loader2, ArrowUpRight, Plus, X,
  AlertCircle, CheckCircle2, Pencil, Trash2, Eye, Users, Globe, Calendar,
  Upload, KeyRound, Mail, Phone, ExternalLink, RefreshCw, Lock
} from 'lucide-react';
import { useTheme } from '../context/ThemeContext';
import { CompanyDirectoryItem, SubscriptionPackageItem } from '@job-portal/sdk';
import { resolveMediaUrl } from '../utils/media';

interface CompanyUserRow {
  id: string;
  firstName?: string;
  lastName?: string;
  name: string;
  email: string;
  phone?: string | null;
  role: string;
  status: string;
  avatarUrl?: string | null;
  isEmailVerified?: boolean;
  isPhoneVerified?: boolean;
  lastLoginAt?: string | null;
  createdAt: string;
}

interface CompanyUsersModalPayload {
  company: {
    id: string;
    name: string;
    slug?: string;
    type?: string;
    industry?: string;
    website?: string;
    logoUrl?: string;
    gstNumber?: string;
    cin?: string;
    status?: string;
    isVerified?: boolean;
  };
  subscription: {
    id: string;
    status: string;
    planName: string;
    planCode: string;
    currentPeriodStart?: string;
    currentPeriodEnd?: string;
    activeJobsUsed: number;
    activeJobsLimit: number;
    resumeDownloadsUsed: number;
    resumeDownloadsLimit: number;
    candidateInvitesUsed: number;
    candidateInvitesLimit: number;
    teamSeatsLimit: number;
  } | null;
  users: CompanyUserRow[];
}

export function AdminCompaniesDirectory() {
  const { sdk } = useTheme();
  const [companies, setCompanies] = useState<CompanyDirectoryItem[]>([]);
  const [plans, setPlans] = useState<SubscriptionPackageItem[]>([]);
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('ALL');
  const [loading, setLoading] = useState(true);

  // Upgrade Plan Modal State
  const [planTarget, setPlanTarget] = useState<CompanyDirectoryItem | null>(null);
  const [selectedPlanCode, setSelectedPlanCode] = useState<string>('GROWTH');
  const [isUpgrading, setIsUpgrading] = useState(false);
  const [upgradeMsg, setUpgradeMsg] = useState<string | null>(null);

  // Edit Company Modal State
  const [editingCompany, setEditingCompany] = useState<CompanyDirectoryItem | null>(null);
  const [editSaving, setEditSaving] = useState(false);
  const [editError, setEditError] = useState<string | null>(null);
  const [uploadingLogo, setUploadingLogo] = useState(false);
  const [uploadingGst, setUploadingGst] = useState(false);
  const [editForm, setEditForm] = useState({
    name: '',
    industry: '',
    type: 'COMPANY',
    status: 'ACTIVE',
    isVerified: false,
    website: '',
    description: '',
    gstNumber: '',
    cin: '',
    taxId: '',
    logoUrl: '',
    gstCertificateUrl: '',
  });

  // Register Company Modal State
  const [isRegisterOpen, setIsRegisterOpen] = useState(false);
  const [registering, setRegistering] = useState(false);
  const [registerError, setRegisterError] = useState<string | null>(null);
  const [registerForm, setRegisterForm] = useState({
    name: '',
    industry: '',
    type: 'COMPANY',
    website: '',
    gstNumber: '',
    cin: '',
    taxId: '',
    description: '',
    planCode: 'GROWTH',
    adminEmail: '',
    adminFirstName: '',
    adminLastName: '',
    adminPhone: '',
  });

  // Company Users Modal State (Eye / Users Icon)
  const [usersModalOpen, setUsersModalOpen] = useState(false);
  const [usersModalLoading, setUsersModalLoading] = useState(false);
  const [usersModalError, setUsersModalError] = useState<string | null>(null);
  const [companyUsersData, setCompanyUsersData] = useState<CompanyUsersModalPayload | null>(null);

  // Inline Quick Reset Password inside Company Users Modal
  const [resetTarget, setResetTarget] = useState<CompanyUserRow | null>(null);
  const [resetPasswordVal, setResetPasswordVal] = useState('');
  const [resetBusy, setResetBusy] = useState(false);

  const loadCompanies = async () => {
    setLoading(true);
    try {
      const [companyList, planList] = await Promise.all([
        sdk.getAdminCompanies(),
        sdk.getPackages('PLAN').catch(() => []),
      ]);
      setCompanies(Array.isArray(companyList) ? companyList : []);
      setPlans(Array.isArray(planList) ? planList : []);
    } catch (err) {
      console.error('Error loading companies:', err);
      setCompanies([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadCompanies();
  }, [sdk]);

  const setCompanyStatus = async (id: string, nextStatus: string) => {
    try {
      await sdk.request(`/admin/tenants/${id}/status`, {
        method: 'PUT',
        body: JSON.stringify({ status: nextStatus }),
      });
      setCompanies((prev) =>
        prev.map((c) => (c.id === id ? { ...c, status: nextStatus } : c))
      );
    } catch (err) {
      console.error('Error updating company status:', err);
    }
  };

  const openEditCompany = (company: CompanyDirectoryItem) => {
    setEditingCompany(company);
    setEditError(null);
    setEditForm({
      name: company.name || '',
      industry: company.industry || '',
      type: company.type || 'COMPANY',
      status: company.status || 'ACTIVE',
      isVerified: Boolean(company.isVerified),
      website: company.website || '',
      description: company.description || '',
      gstNumber: company.gstNumber || '',
      cin: company.cin || '',
      taxId: company.taxId || '',
      logoUrl: company.logoUrl || '',
      gstCertificateUrl: company.gstCertificateUrl || '',
    });
  };

  const handleSaveEditCompany = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingCompany || !editForm.name.trim()) {
      setEditError('Company name is required.');
      return;
    }
    setEditSaving(true);
    setEditError(null);
    try {
      await sdk.updateAdminTenant(editingCompany.id, {
        name: editForm.name.trim(),
        industry: editForm.industry.trim(),
        type: editForm.type,
        status: editForm.status,
        isVerified: editForm.isVerified,
        website: editForm.website.trim() || undefined,
        description: editForm.description.trim() || undefined,
        gstNumber: editForm.gstNumber.trim() || undefined,
        cin: editForm.cin.trim() || undefined,
        taxId: editForm.taxId.trim() || undefined,
        logoUrl: editForm.logoUrl.trim() || undefined,
        gstCertificateUrl: editForm.gstCertificateUrl.trim() || undefined,
      });
      setEditingCompany(null);
      loadCompanies();
    } catch (err: any) {
      setEditError(err?.message || 'Failed to update company');
    } finally {
      setEditSaving(false);
    }
  };

  const handleUploadCompanyAsset = async (
    file: File,
    kind: 'logo' | 'gst',
  ) => {
    if (!editingCompany) return;
    if (kind === 'logo') setUploadingLogo(true);
    else setUploadingGst(true);
    setEditError(null);
    try {
      const res =
        kind === 'logo'
          ? await sdk.uploadCompanyLogo(editingCompany.id, file)
          : await sdk.uploadCompanyGstCertificate(editingCompany.id, file);
      const uploadedUrl = res.url || res.fullUrl;
      setEditForm((prev) => ({
        ...prev,
        ...(kind === 'logo' ? { logoUrl: uploadedUrl } : { gstCertificateUrl: uploadedUrl }),
      }));
    } catch (err: any) {
      setEditError(err?.message || `Failed to upload ${kind === 'logo' ? 'logo' : 'GST certificate'}`);
    } finally {
      if (kind === 'logo') setUploadingLogo(false);
      else setUploadingGst(false);
    }
  };

  const handleDeleteCompany = async (company: CompanyDirectoryItem) => {
    const jobs = company.activeJobsCount ?? company.activeJobs ?? 0;
    if (
      !confirm(
        `Delete company "${company.name}" (${jobs} jobs)? All jobs, applications, and subscriptions under this company will be permanently removed.`
      )
    ) {
      return;
    }
    try {
      await sdk.deleteAdminTenant(company.id, false);
      setCompanies((prev) => prev.filter((c) => c.id !== company.id));
    } catch (err: any) {
      alert(err?.message || 'Failed to delete company');
    }
  };

  const handleUpgradePlan = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!planTarget) return;
    setIsUpgrading(true);
    setUpgradeMsg(null);

    try {
      await sdk.request(`/admin/tenants/${planTarget.id}/plan`, {
        method: 'PUT',
        body: JSON.stringify({ planCode: selectedPlanCode }),
      });
      setUpgradeMsg(`Plan successfully updated to ${selectedPlanCode}!`);
      setTimeout(() => {
        setPlanTarget(null);
        setUpgradeMsg(null);
        loadCompanies();
      }, 1000);
    } catch (err: any) {
      setUpgradeMsg(err?.message || 'Error updating plan');
    } finally {
      setIsUpgrading(false);
    }
  };

  const handleRegisterCompany = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!registerForm.name.trim() || !registerForm.adminEmail.trim() || !registerForm.adminFirstName.trim()) {
      setRegisterError('Company name, primary admin email, and first name are required');
      return;
    }

    setRegistering(true);
    setRegisterError(null);

    try {
      await sdk.registerCompanyDirect({
        name: registerForm.name.trim(),
        type: registerForm.type,
        industry: registerForm.industry.trim() || undefined,
        website: registerForm.website.trim() || undefined,
        gstNumber: registerForm.gstNumber.trim() || undefined,
        cin: registerForm.cin.trim() || undefined,
        taxId: registerForm.taxId.trim() || undefined,
        description: registerForm.description.trim() || undefined,
        planCode: registerForm.planCode,
        adminEmail: registerForm.adminEmail.trim(),
        adminFirstName: registerForm.adminFirstName.trim(),
        adminLastName: registerForm.adminLastName.trim(),
        adminPhone: registerForm.adminPhone.trim() || undefined,
      });

      setIsRegisterOpen(false);
      setRegisterForm({
        name: '',
        industry: '',
        type: 'COMPANY',
        website: '',
        gstNumber: '',
        cin: '',
        taxId: '',
        description: '',
        planCode: plans[0]?.code || 'GROWTH',
        adminEmail: '',
        adminFirstName: '',
        adminLastName: '',
        adminPhone: '',
      });
      loadCompanies();
    } catch (err: any) {
      setRegisterError(err?.message || 'Failed to register company');
    } finally {
      setRegistering(false);
    }
  };

  const handleOpenCompanyUsers = async (companyId: string) => {
    setUsersModalOpen(true);
    setUsersModalLoading(true);
    setUsersModalError(null);
    setResetTarget(null);
    try {
      const payload = await sdk.getAdminCompanyUsers(companyId);
      setCompanyUsersData(payload);
    } catch (err: any) {
      setUsersModalError(err?.message || 'Failed to load company users');
      setCompanyUsersData(null);
    } finally {
      setUsersModalLoading(false);
    }
  };

  const handleToggleCompanyUserStatus = async (userRow: CompanyUserRow) => {
    const nextStatus = userRow.status === 'ACTIVE' ? 'SUSPENDED' : 'ACTIVE';
    try {
      await sdk.updateAdminUserStatus(userRow.id, nextStatus);
      setCompanyUsersData((prev) =>
        prev
          ? {
              ...prev,
              users: prev.users.map((u) => (u.id === userRow.id ? { ...u, status: nextStatus } : u)),
            }
          : prev
      );
    } catch (err: any) {
      alert(err?.message || 'Failed to update user status');
    }
  };

  const handleDeleteCompanyUser = async (userRow: CompanyUserRow) => {
    if (!confirm(`Remove user "${userRow.name}" (${userRow.email}) from this company?`)) {
      return;
    }
    try {
      await sdk.deleteAdminUser(userRow.id);
      setCompanyUsersData((prev) =>
        prev
          ? {
              ...prev,
              users: prev.users.filter((u) => u.id !== userRow.id),
            }
          : prev
      );
      setCompanies((prev) =>
        prev.map((c) =>
          c.id === companyUsersData?.company.id
            ? { ...c, usersCount: Math.max(0, (c.usersCount || 1) - 1) }
            : c
        )
      );
    } catch (err: any) {
      alert(err?.message || 'Failed to remove user');
    }
  };

  const handleQuickResetPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!resetTarget || resetPasswordVal.trim().length < 6) return;
    setResetBusy(true);
    try {
      await sdk.resetAdminUserPassword(resetTarget.id, resetPasswordVal.trim());
      setResetTarget(null);
      setResetPasswordVal('');
    } catch (err: any) {
      alert(err?.message || 'Failed to reset password');
    } finally {
      setResetBusy(false);
    }
  };

  const filteredCompanies = companies.filter((c) => {
    const q = searchTerm.toLowerCase().trim();
    const matchesSearch =
      !q ||
      c.name.toLowerCase().includes(q) ||
      (c.industry || '').toLowerCase().includes(q) ||
      (c.gstNumber || '').toLowerCase().includes(q) ||
      (c.cin || '').toLowerCase().includes(q) ||
      (c.planName || '').toLowerCase().includes(q) ||
      (c.planCode || '').toLowerCase().includes(q);
    const matchesStatus = statusFilter === 'ALL' || c.status === statusFilter;
    return matchesSearch && matchesStatus;
  });

  const activeSubCount = companies.filter(
    (c) => ['ACTIVE', 'TRIALING'].includes((c.subscriptionStatus || '').toUpperCase())
  ).length;
  const totalCompanyUsers = companies.reduce((sum, c) => sum + (c.usersCount || 0), 0);

  return (
    <DashboardLayout role="SUPER_ADMIN">
      <div className="space-y-6">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-extrabold tracking-tight theme-text">
              Companies & Active Subscriptions
            </h1>
            <p className="mt-1 text-xs theme-muted">
              Complete company directory with current active subscription plans, live usage quotas, and per-company user management.
            </p>
          </div>

          <div className="flex items-center gap-2 self-start sm:self-auto">
            <button
              type="button"
              onClick={loadCompanies}
              className="px-3 py-2.5 rounded-xl border theme-border theme-surface theme-text font-bold text-xs hover:bg-slate-50 dark:hover:bg-slate-800 flex items-center gap-1.5 transition-all cursor-pointer"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
              <span>Refresh</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setIsRegisterOpen(true);
                setRegisterError(null);
              }}
              className="px-4 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-black text-xs shadow-md shadow-indigo-600/20 flex items-center space-x-2 transition-all cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>Register New Company</span>
            </button>
          </div>
        </div>

        {/* Summary KPI Strip */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          <div className="theme-surface border theme-border rounded-xl p-4">
            <div className="text-[11px] font-bold uppercase tracking-wider theme-muted">Total Companies</div>
            <div className="mt-1 text-2xl font-black theme-text">{companies.length}</div>
          </div>
          <div className="theme-surface border theme-border rounded-xl p-4">
            <div className="text-[11px] font-bold uppercase tracking-wider theme-muted">Active Subscriptions</div>
            <div className="mt-1 text-2xl font-black text-emerald-500">{activeSubCount}</div>
          </div>
          <div className="theme-surface border theme-border rounded-xl p-4">
            <div className="text-[11px] font-bold uppercase tracking-wider theme-muted">Verified Companies</div>
            <div className="mt-1 text-2xl font-black text-indigo-500">
              {companies.filter((c) => c.isVerified).length}
            </div>
          </div>
          <div className="theme-surface border theme-border rounded-xl p-4">
            <div className="text-[11px] font-bold uppercase tracking-wider theme-muted">Company Users</div>
            <div className="mt-1 text-2xl font-black theme-text">{totalCompanyUsers}</div>
          </div>
        </div>

        {/* Search & Status Filters */}
        <div className="flex flex-col sm:flex-row gap-3 items-stretch sm:items-center">
          <div className="relative flex-1 max-w-md">
            <Search className="absolute left-3.5 top-3 h-4 w-4 theme-muted" />
            <input
              type="text"
              placeholder="Search company, industry, GST, CIN, or plan..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pl-10 pr-4 py-2.5 rounded-xl border theme-border theme-input theme-text text-xs focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
          </div>

          <div className="flex items-center gap-1.5 flex-wrap">
            {['ALL', 'ACTIVE', 'PENDING', 'SUSPENDED', 'INACTIVE'].map((st) => (
              <button
                key={st}
                type="button"
                onClick={() => setStatusFilter(st)}
                className={`px-3 py-2 rounded-xl text-[11px] font-bold border transition-colors cursor-pointer ${
                  statusFilter === st
                    ? 'bg-indigo-600 text-white border-indigo-600'
                    : 'theme-surface theme-border theme-muted hover:theme-text'
                }`}
              >
                {st}
              </button>
            ))}
          </div>
        </div>

        {/* Companies Table */}
        <div className="theme-surface border theme-border rounded-xl overflow-hidden shadow-sm">
          {loading ? (
            <div className="p-12 text-center theme-muted text-xs flex items-center justify-center gap-2">
              <Loader2 className="w-5 h-5 animate-spin text-indigo-500" />
              <span>Loading companies and active subscriptions...</span>
            </div>
          ) : filteredCompanies.length === 0 ? (
            <div className="p-12 text-center theme-muted text-xs space-y-2">
              <Building2 className="w-8 h-8 mx-auto text-indigo-500 opacity-50" />
              <p className="font-bold theme-text">No Companies Found</p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b theme-border bg-slate-50/50 dark:bg-slate-900/50 text-[11px] font-bold theme-muted uppercase tracking-wider">
                    <th className="py-3.5 px-5">Company Profile</th>
                    <th className="py-3.5 px-5">Current Active Subscription</th>
                    <th className="py-3.5 px-5">Quotas & Usage</th>
                    <th className="py-3.5 px-5">Users</th>
                    <th className="py-3.5 px-5">Status</th>
                    <th className="py-3.5 px-5 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y theme-border text-xs">
                  {filteredCompanies.map((company) => {
                    const activeJobs = company.activeJobsCount ?? company.activeJobs ?? 0;
                    const maxJobs = company.maxActiveJobs ?? company.maxJobs ?? 0;
                    const resumeLimit = company.resumeDownloadsLimit ?? company.maxResumeDownloads ?? 0;
                    const inviteLimit = company.candidateInvitesLimit ?? company.maxCandidateInvites ?? 0;
                    const featuredLimit = company.featuredJobsLimit ?? company.maxFeaturedJobs ?? 0;
                    const seats = company.maxTeamSeats ?? 1;
                    const subStatus = (company.subscriptionStatus || 'NONE').toUpperCase();
                    const subBadgeColor =
                      subStatus === 'ACTIVE'
                        ? 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/20'
                        : subStatus === 'TRIALING'
                          ? 'bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-500/20'
                          : 'bg-slate-500/10 text-slate-500 border-slate-500/20';

                    return (
                      <tr key={company.id} className="hover:bg-slate-50/30 dark:hover:bg-slate-800/30 transition-colors">
                        <td className="py-4 px-5">
                          <div className="flex items-start gap-3">
                            {company.logoUrl ? (
                              <img
                                src={resolveMediaUrl(company.logoUrl)}
                                alt={company.name}
                                className="w-10 h-10 rounded-xl object-cover border theme-border bg-white flex-shrink-0"
                              />
                            ) : (
                              <div className="w-10 h-10 rounded-xl bg-indigo-500/10 text-indigo-500 flex items-center justify-center flex-shrink-0">
                                <Building2 className="w-5 h-5" />
                              </div>
                            )}
                            <div className="min-w-0">
                              <div className="font-bold theme-text text-sm flex items-center gap-1.5 flex-wrap">
                                <span>{company.name}</span>
                                {company.isVerified && (
                                  <span
                                    title="Verified Company"
                                    className="inline-flex items-center px-1.5 py-0.5 rounded bg-emerald-500/10 text-emerald-500 text-[9px] font-black"
                                  >
                                    <ShieldCheck className="w-3 h-3 mr-0.5" /> VERIFIED
                                  </span>
                                )}
                              </div>
                              <div className="text-[11px] theme-muted mt-0.5">
                                {company.industry || 'General'} &bull;{' '}
                                <span className="font-semibold">{company.type || 'COMPANY'}</span>
                              </div>
                              <div className="flex items-center gap-2 mt-1 flex-wrap text-[10px] theme-muted">
                                {company.website && (
                                  <a
                                    href={company.website.startsWith('http') ? company.website : `https://${company.website}`}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="inline-flex items-center gap-0.5 text-indigo-500 hover:underline"
                                  >
                                    <Globe className="w-3 h-3" />
                                    <span className="truncate max-w-[140px]">{company.website.replace(/^https?:\/\//, '')}</span>
                                  </a>
                                )}
                                {company.gstNumber && <span>GST: {company.gstNumber}</span>}
                                {company.cin && <span>CIN: {company.cin}</span>}
                              </div>
                            </div>
                          </div>
                        </td>

                        {/* Current Active Subscription */}
                        <td className="py-4 px-5">
                          <div className="space-y-1">
                            <div className="flex items-center gap-1.5 flex-wrap">
                              <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[10px] font-extrabold bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 border border-indigo-500/20">
                                <Sparkles className="h-3 w-3 mr-1 text-amber-500" />
                                {company.planName || company.planCode} ({company.planCode})
                              </span>
                              <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-[9px] font-black border ${subBadgeColor}`}>
                                {subStatus}
                              </span>
                            </div>
                            <div className="text-[10px] theme-muted flex items-center gap-1.5">
                              <Calendar className="w-3 h-3 text-indigo-400" />
                              {company.currentPeriodEnd ? (
                                <span>
                                  Renews/Ends {new Date(company.currentPeriodEnd).toLocaleDateString()}
                                  {typeof company.daysRemaining === 'number' && (
                                    <span className="ml-1 font-bold theme-text">
                                      ({company.daysRemaining}d left)
                                    </span>
                                  )}
                                </span>
                              ) : (
                                <span>No expiry configured</span>
                              )}
                            </div>
                          </div>
                        </td>

                        {/* Live Quotas */}
                        <td className="py-4 px-5 theme-muted text-[11px] space-y-0.5">
                          <div className="font-bold theme-text">
                            Jobs: {activeJobs} / {maxJobs === -1 ? 'Unlimited' : maxJobs}
                          </div>
                          <div>
                            Resume DB: <span className="font-semibold theme-text">{company.resumeDownloadsUsed || 0}</span> / {resumeLimit === -1 ? 'Unlimited' : resumeLimit}
                          </div>
                          <div>
                            Invites: <span className="font-semibold theme-text">{company.candidateInvitesUsed || 0}</span> / {inviteLimit === -1 ? 'Unlimited' : inviteLimit} &bull; Seats: {seats}
                          </div>
                          <div>
                            Featured: <span className="font-semibold text-amber-500">{company.featuredJobsUsed || 0}</span> / {featuredLimit === -1 ? 'Unlimited' : featuredLimit}
                          </div>
                        </td>

                        {/* Eye / Users Icon Button */}
                        <td className="py-4 px-5">
                          <button
                            type="button"
                            onClick={() => handleOpenCompanyUsers(company.id)}
                            title="View all users belonging to this company"
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-indigo-500/10 hover:bg-indigo-600 text-indigo-600 dark:text-indigo-400 hover:text-white border border-indigo-500/20 font-bold text-xs transition-all cursor-pointer"
                          >
                            <Eye className="w-3.5 h-3.5" />
                            <Users className="w-3.5 h-3.5" />
                            <span>{company.usersCount ?? 0}</span>
                          </button>
                        </td>

                        {/* Status */}
                        <td className="py-4 px-5">
                          <select
                            value={company.status}
                            onChange={(e) => setCompanyStatus(company.id, e.target.value)}
                            aria-label={`Status for ${company.name}`}
                            className={`px-2.5 py-1 rounded-full text-[10px] font-extrabold border outline-none cursor-pointer ${
                              company.status === 'ACTIVE'
                                ? 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/30'
                                : company.status === 'PENDING'
                                  ? 'bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-500/30'
                                  : 'bg-rose-500/10 text-rose-600 dark:text-rose-400 border-rose-500/30'
                            }`}
                          >
                            <option value="ACTIVE">ACTIVE</option>
                            <option value="PENDING">PENDING</option>
                            <option value="SUSPENDED">SUSPENDED</option>
                            <option value="INACTIVE">INACTIVE</option>
                          </select>
                        </td>

                        {/* Actions */}
                        <td className="py-4 px-5 text-right">
                          <div className="flex items-center justify-end gap-1.5 flex-wrap">
                            <button
                              type="button"
                              onClick={() => handleOpenCompanyUsers(company.id)}
                              title="Inspect company users & subscription"
                              className="p-2 rounded-lg border theme-border hover:bg-indigo-500/10 hover:text-indigo-500 theme-muted transition-colors cursor-pointer"
                            >
                              <Eye className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => openEditCompany(company)}
                              title="Edit company details"
                              className="p-2 rounded-lg border theme-border hover:bg-amber-500/10 hover:text-amber-500 theme-muted transition-colors cursor-pointer"
                            >
                              <Pencil className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setPlanTarget(company);
                                setSelectedPlanCode(company.planCode || plans[0]?.code || 'GROWTH');
                              }}
                              className="px-2.5 py-1.5 rounded-lg bg-indigo-500/10 hover:bg-indigo-600 text-indigo-600 dark:text-indigo-400 hover:text-white font-bold text-[11px] transition-all cursor-pointer inline-flex items-center gap-1"
                            >
                              <span>Change Plan</span>
                              <ArrowUpRight className="w-3 h-3" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeleteCompany(company)}
                              title="Delete company"
                              className="p-2 rounded-lg border theme-border hover:bg-rose-500/10 hover:text-rose-500 theme-muted transition-colors cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* ============================================================ */}
        {/* COMPANY USERS & SUBSCRIPTION MODAL (EYE / USERS ICON) */}
        {/* ============================================================ */}
        {usersModalOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 md:p-6 bg-slate-950/75 backdrop-blur-sm animate-fade-in overflow-y-auto">
            <div className="relative w-full max-w-4xl max-h-[90vh] my-auto flex flex-col theme-surface border theme-border rounded-2xl shadow-2xl overflow-hidden">
              <div className="flex-shrink-0 p-4 sm:p-5 border-b theme-border flex items-start justify-between gap-3 bg-slate-50/50 dark:bg-slate-900/50">
                <div className="flex items-center gap-3 min-w-0 flex-1">
                  {companyUsersData?.company.logoUrl ? (
                    <img
                      src={resolveMediaUrl(companyUsersData.company.logoUrl)}
                      alt={companyUsersData.company.name}
                      className="w-10 h-10 rounded-xl object-cover border theme-border bg-white flex-shrink-0"
                    />
                  ) : (
                    <div className="p-2.5 rounded-xl bg-indigo-500/10 text-indigo-500 flex-shrink-0">
                      <Users className="w-5 h-5" />
                    </div>
                  )}
                  <div className="min-w-0 flex-1">
                    <h3 className="text-base font-black theme-text truncate">
                      {companyUsersData?.company.name || 'Company Users'}
                    </h3>
                    <p className="text-[11px] theme-muted truncate">
                      {companyUsersData?.company.industry || 'Organization'} &bull;{' '}
                      {companyUsersData?.users.length ?? 0} associated users
                      {companyUsersData?.company.gstNumber ? ` • GST: ${companyUsersData.company.gstNumber}` : ''}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setUsersModalOpen(false);
                    setResetTarget(null);
                  }}
                  className="p-1.5 rounded-xl theme-muted hover:theme-text hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                  aria-label="Close modal"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-5">
                {usersModalLoading ? (
                  <div className="py-12 text-center theme-muted text-xs flex items-center justify-center gap-2">
                    <Loader2 className="w-5 h-5 animate-spin text-indigo-500" />
                    <span>Loading company subscription and users...</span>
                  </div>
                ) : usersModalError ? (
                  <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/20 text-rose-500 text-xs font-semibold flex items-center gap-2">
                    <AlertCircle className="w-4 h-4" />
                    <span>{usersModalError}</span>
                  </div>
                ) : companyUsersData ? (
                  <>
                    {/* Active Subscription Banner */}
                    <div className="p-4 rounded-xl border theme-border bg-indigo-500/5 space-y-2.5">
                      <div className="flex items-center justify-between flex-wrap gap-2">
                        <div className="flex items-center gap-2">
                          <Sparkles className="w-4 h-4 text-amber-500" />
                          <span className="text-xs font-black theme-text uppercase tracking-wider">
                            Current Active Subscription
                          </span>
                        </div>
                        {companyUsersData.subscription ? (
                          <div className="flex items-center gap-2">
                            <span className="px-2.5 py-0.5 rounded-full text-[11px] font-black bg-indigo-600 text-white">
                              {companyUsersData.subscription.planName} ({companyUsersData.subscription.planCode})
                            </span>
                            <span className="px-2 py-0.5 rounded-full text-[10px] font-black bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20">
                              {companyUsersData.subscription.status}
                            </span>
                          </div>
                        ) : (
                          <span className="text-xs theme-muted font-semibold">No Active Subscription</span>
                        )}
                      </div>

                      {companyUsersData.subscription && (
                        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs pt-1">
                          <div className="p-2.5 rounded-lg theme-surface border theme-border">
                            <div className="text-[10px] theme-muted font-bold">Job Post Count</div>
                            <div className="font-black theme-text mt-0.5">
                              {companyUsersData.subscription.activeJobsUsed} /{' '}
                              {companyUsersData.subscription.activeJobsLimit === -1 ? '∞' : companyUsersData.subscription.activeJobsLimit}
                            </div>
                          </div>
                          <div className="p-2.5 rounded-lg theme-surface border theme-border">
                            <div className="text-[10px] theme-muted font-bold">Resume DB Quota</div>
                            <div className="font-black theme-text mt-0.5">
                              {companyUsersData.subscription.resumeDownloadsUsed} /{' '}
                              {companyUsersData.subscription.resumeDownloadsLimit === -1 ? '∞' : companyUsersData.subscription.resumeDownloadsLimit}
                            </div>
                          </div>
                          <div className="p-2.5 rounded-lg theme-surface border theme-border">
                            <div className="text-[10px] theme-muted font-bold">Candidate Invites</div>
                            <div className="font-black theme-text mt-0.5">
                              {companyUsersData.subscription.candidateInvitesUsed} /{' '}
                              {companyUsersData.subscription.candidateInvitesLimit === -1 ? '∞' : companyUsersData.subscription.candidateInvitesLimit}
                            </div>
                          </div>
                          <div className="p-2.5 rounded-lg theme-surface border theme-border">
                            <div className="text-[10px] theme-muted font-bold">Period End</div>
                            <div className="font-black theme-text mt-0.5">
                              {companyUsersData.subscription.currentPeriodEnd
                                ? new Date(companyUsersData.subscription.currentPeriodEnd).toLocaleDateString()
                                : '—'}
                            </div>
                          </div>
                        </div>
                      )}
                    </div>

                    {/* Inline Password Reset Banner if selected */}
                    {resetTarget && (
                      <form
                        onSubmit={handleQuickResetPassword}
                        className="p-3.5 rounded-xl border border-amber-500/30 bg-amber-500/5 flex flex-col sm:flex-row sm:items-center gap-3"
                      >
                        <div className="flex-1 min-w-0">
                          <div className="text-xs font-black theme-text flex items-center gap-1.5">
                            <KeyRound className="w-3.5 h-3.5 text-amber-500" />
                            <span>Reset Password for {resetTarget.name} ({resetTarget.email})</span>
                          </div>
                        </div>
                        <div className="flex items-center gap-2">
                          <input
                            type="text"
                            required
                            minLength={6}
                            placeholder="New password (min 6 chars)"
                            value={resetPasswordVal}
                            onChange={(e) => setResetPasswordVal(e.target.value)}
                            className="px-3 py-1.5 rounded-lg text-xs theme-surface border theme-border theme-text focus:outline-none focus:ring-2 focus:ring-indigo-500"
                          />
                          <button
                            type="submit"
                            disabled={resetBusy}
                            className="px-3 py-1.5 rounded-lg bg-amber-600 hover:bg-amber-700 text-white font-bold text-xs cursor-pointer"
                          >
                            {resetBusy ? 'Saving...' : 'Update'}
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setResetTarget(null);
                              setResetPasswordVal('');
                            }}
                            className="px-2.5 py-1.5 rounded-lg border theme-border text-xs theme-muted hover:theme-text cursor-pointer"
                          >
                            Cancel
                          </button>
                        </div>
                      </form>
                    )}

                    {/* Users Table */}
                    {companyUsersData.users.length === 0 ? (
                      <div className="p-8 text-center border theme-border rounded-xl text-xs theme-muted space-y-1">
                        <Users className="w-7 h-7 mx-auto opacity-40" />
                        <p className="font-bold theme-text">No users assigned to this company yet</p>
                        <p>Onboard employers/recruiters from the Employers menu and link them to {companyUsersData.company.name}.</p>
                      </div>
                    ) : (
                      <div className="overflow-x-auto border theme-border rounded-xl">
                        <table className="w-full text-left border-collapse text-xs">
                          <thead>
                            <tr className="border-b theme-border bg-slate-50/50 dark:bg-slate-900/50 text-[10px] font-bold uppercase tracking-wider theme-muted">
                              <th className="py-3 px-4">User</th>
                              <th className="py-3 px-4">Role</th>
                              <th className="py-3 px-4">Contact</th>
                              <th className="py-3 px-4">Status</th>
                              <th className="py-3 px-4">Joined</th>
                              <th className="py-3 px-4 text-right">Manage</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y theme-border">
                            {companyUsersData.users.map((u) => (
                              <tr key={u.id} className="hover:bg-slate-50/40 dark:hover:bg-slate-800/30">
                                <td className="py-3 px-4">
                                  <div className="font-bold theme-text">{u.name}</div>
                                  <div className="text-[11px] theme-muted flex items-center gap-1">
                                    <Mail className="w-3 h-3" />
                                    <span>{u.email}</span>
                                  </div>
                                </td>
                                <td className="py-3 px-4">
                                  <span className="px-2 py-0.5 rounded-full text-[10px] font-black bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 border border-indigo-500/20">
                                    {u.role}
                                  </span>
                                </td>
                                <td className="py-3 px-4 theme-muted">
                                  {u.phone ? (
                                    <div className="flex items-center gap-1">
                                      <Phone className="w-3 h-3" />
                                      <span>{u.phone}</span>
                                    </div>
                                  ) : (
                                    <span>—</span>
                                  )}
                                  <div className="text-[10px] mt-0.5">
                                    {u.isEmailVerified ? 'Email Verified' : 'Email Unverified'}
                                  </div>
                                </td>
                                <td className="py-3 px-4">
                                  <span
                                    className={`px-2 py-0.5 rounded-full text-[10px] font-black border ${
                                      u.status === 'ACTIVE'
                                        ? 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/20'
                                        : 'bg-rose-500/10 text-rose-500 border-rose-500/20'
                                    }`}
                                  >
                                    {u.status}
                                  </span>
                                </td>
                                <td className="py-3 px-4 theme-muted text-[11px]">
                                  {new Date(u.createdAt).toLocaleDateString()}
                                </td>
                                <td className="py-3 px-4 text-right">
                                  <div className="flex items-center justify-end gap-1.5">
                                    <button
                                      type="button"
                                      onClick={() => handleToggleCompanyUserStatus(u)}
                                      className="px-2 py-1 rounded-lg border theme-border text-[10px] font-bold hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                                    >
                                      {u.status === 'ACTIVE' ? 'Suspend' : 'Activate'}
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => {
                                        setResetTarget(u);
                                        setResetPasswordVal('');
                                      }}
                                      title="Reset password"
                                      className="p-1.5 rounded-lg border theme-border hover:bg-amber-500/10 hover:text-amber-500 theme-muted cursor-pointer"
                                    >
                                      <Lock className="w-3.5 h-3.5" />
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => handleDeleteCompanyUser(u)}
                                      title="Remove user"
                                      className="p-1.5 rounded-lg border theme-border hover:bg-rose-500/10 hover:text-rose-500 theme-muted cursor-pointer"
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
                  </>
                ) : null}
              </div>

              <div className="flex-shrink-0 p-4 border-t theme-border flex justify-end bg-slate-50/50 dark:bg-slate-900/50">
                <button
                  type="button"
                  onClick={() => {
                    setUsersModalOpen(false);
                    setResetTarget(null);
                  }}
                  className="px-4 py-2 rounded-xl border theme-border theme-text font-bold text-xs hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                >
                  Close
                </button>
              </div>
            </div>
          </div>
        )}

        {/* ============================================================ */}
        {/* EDIT COMPANY MODAL (FULL DETAILS + LOGO & GST UPLOAD) */}
        {/* ============================================================ */}
        {editingCompany && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 md:p-6 bg-slate-950/75 backdrop-blur-sm animate-fade-in overflow-y-auto">
            <div className="relative w-full max-w-2xl max-h-[90vh] my-auto flex flex-col theme-surface border theme-border rounded-2xl shadow-2xl overflow-hidden">
              <div className="flex-shrink-0 p-4 sm:p-5 border-b theme-border flex items-start justify-between gap-3 bg-slate-50/50 dark:bg-slate-900/50">
                <div className="min-w-0 flex-1">
                  <h3 className="text-sm font-black theme-text truncate">Edit Company Details</h3>
                  <p className="text-[10px] theme-muted truncate">
                    Update legal metadata, website, GST/CIN, logo, verification & status for {editingCompany.name}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setEditingCompany(null)}
                  className="p-1.5 rounded-xl theme-muted hover:theme-text hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <form onSubmit={handleSaveEditCompany} className="flex flex-col flex-1 min-h-0 overflow-hidden">
                <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-3.5">
                  {editError && (
                    <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/20 text-rose-500 text-xs font-semibold flex items-center gap-2">
                      <AlertCircle className="w-4 h-4" />
                      <span>{editError}</span>
                    </div>
                  )}

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="space-y-1">
                      <label className="text-[11px] font-bold theme-text">
                        Company Name <span className="text-rose-500">*</span>
                      </label>
                      <input
                        type="text"
                        required
                        value={editForm.name}
                        onChange={(e) => setEditForm({ ...editForm, name: e.target.value })}
                        className="w-full px-3 py-2 rounded-xl text-xs theme-surface border theme-border theme-text"
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="text-[11px] font-bold theme-text">Industry</label>
                      <input
                        type="text"
                        placeholder="e.g. Information Technology"
                        value={editForm.industry}
                        onChange={(e) => setEditForm({ ...editForm, industry: e.target.value })}
                        className="w-full px-3 py-2 rounded-xl text-xs theme-surface border theme-border theme-text"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div className="space-y-1">
                      <label className="text-[11px] font-bold theme-text">Entity Type</label>
                      <select
                        value={editForm.type}
                        onChange={(e) => setEditForm({ ...editForm, type: e.target.value })}
                        className="w-full px-3 py-2 rounded-xl text-xs theme-surface border theme-border theme-text"
                      >
                        <option value="COMPANY">Direct Company</option>
                        <option value="CONSULTANCY">Recruitment Consultancy</option>
                      </select>
                    </div>
                    <div className="space-y-1">
                      <label className="text-[11px] font-bold theme-text">Account Status</label>
                      <select
                        value={editForm.status}
                        onChange={(e) => setEditForm({ ...editForm, status: e.target.value })}
                        className="w-full px-3 py-2 rounded-xl text-xs theme-surface border theme-border theme-text"
                      >
                        <option value="ACTIVE">ACTIVE</option>
                        <option value="PENDING">PENDING</option>
                        <option value="SUSPENDED">SUSPENDED</option>
                        <option value="INACTIVE">INACTIVE</option>
                      </select>
                    </div>
                    <div className="space-y-1">
                      <label className="text-[11px] font-bold theme-text">Website URL</label>
                      <input
                        type="text"
                        placeholder="https://company.com"
                        value={editForm.website}
                        onChange={(e) => setEditForm({ ...editForm, website: e.target.value })}
                        className="w-full px-3 py-2 rounded-xl text-xs theme-surface border theme-border theme-text"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div className="space-y-1">
                      <label className="text-[11px] font-bold theme-text">GST Number</label>
                      <input
                        type="text"
                        placeholder="29ABCDE1234F1Z5"
                        value={editForm.gstNumber}
                        onChange={(e) => setEditForm({ ...editForm, gstNumber: e.target.value })}
                        className="w-full px-3 py-2 rounded-xl text-xs theme-surface border theme-border theme-text"
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="text-[11px] font-bold theme-text">CIN</label>
                      <input
                        type="text"
                        placeholder="Corporate ID"
                        value={editForm.cin}
                        onChange={(e) => setEditForm({ ...editForm, cin: e.target.value })}
                        className="w-full px-3 py-2 rounded-xl text-xs theme-surface border theme-border theme-text"
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="text-[11px] font-bold theme-text">Tax ID / PAN</label>
                      <input
                        type="text"
                        placeholder="PAN / Tax ID"
                        value={editForm.taxId}
                        onChange={(e) => setEditForm({ ...editForm, taxId: e.target.value })}
                        className="w-full px-3 py-2 rounded-xl text-xs theme-surface border theme-border theme-text"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="space-y-1">
                      <label className="text-[11px] font-bold theme-text">Company Logo URL / Upload</label>
                      <div className="flex items-center gap-2">
                        <input
                          type="text"
                          value={editForm.logoUrl}
                          onChange={(e) => setEditForm({ ...editForm, logoUrl: e.target.value })}
                          placeholder="https://..."
                          className="flex-1 min-w-0 px-3 py-2 rounded-xl text-xs theme-surface border theme-border theme-text"
                        />
                        <label className="px-2.5 py-2 rounded-xl border theme-border text-[11px] font-bold theme-text hover:bg-indigo-500/10 cursor-pointer flex items-center gap-1 flex-shrink-0">
                          {uploadingLogo ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Upload className="w-3.5 h-3.5 text-indigo-500" />}
                          <span>Upload</span>
                          <input
                            type="file"
                            accept="image/*"
                            className="hidden"
                            onChange={(e) => {
                              const f = e.target.files?.[0];
                              if (f) handleUploadCompanyAsset(f, 'logo');
                            }}
                          />
                        </label>
                      </div>
                    </div>

                    <div className="space-y-1">
                      <label className="text-[11px] font-bold theme-text">GST Certificate URL / Upload</label>
                      <div className="flex items-center gap-2">
                        <input
                          type="text"
                          value={editForm.gstCertificateUrl}
                          onChange={(e) => setEditForm({ ...editForm, gstCertificateUrl: e.target.value })}
                          placeholder="https://..."
                          className="flex-1 min-w-0 px-3 py-2 rounded-xl text-xs theme-surface border theme-border theme-text"
                        />
                        <label className="px-2.5 py-2 rounded-xl border theme-border text-[11px] font-bold theme-text hover:bg-indigo-500/10 cursor-pointer flex items-center gap-1 flex-shrink-0">
                          {uploadingGst ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Upload className="w-3.5 h-3.5 text-indigo-500" />}
                          <span>Upload</span>
                          <input
                            type="file"
                            accept=".pdf,image/*"
                            className="hidden"
                            onChange={(e) => {
                              const f = e.target.files?.[0];
                              if (f) handleUploadCompanyAsset(f, 'gst');
                            }}
                          />
                        </label>
                      </div>
                    </div>
                  </div>

                  <div className="space-y-1">
                    <label className="text-[11px] font-bold theme-text">Company Description</label>
                    <textarea
                      rows={2}
                      value={editForm.description}
                      onChange={(e) => setEditForm({ ...editForm, description: e.target.value })}
                      className="w-full px-3 py-2 rounded-xl text-xs theme-surface border theme-border theme-text"
                    />
                  </div>

                  <label className="inline-flex items-center gap-2 text-xs font-bold theme-text cursor-pointer pt-1">
                    <input
                      type="checkbox"
                      checked={editForm.isVerified}
                      onChange={(e) => setEditForm({ ...editForm, isVerified: e.target.checked })}
                      className="rounded border-slate-300 text-indigo-600"
                    />
                    <span>Mark Company as Verified</span>
                  </label>
                </div>

                <div className="flex-shrink-0 p-4 sm:p-5 border-t theme-border flex items-center justify-end gap-2 bg-slate-50/50 dark:bg-slate-900/50">
                  <button
                    type="button"
                    onClick={() => setEditingCompany(null)}
                    className="px-4 py-2 rounded-xl border theme-border theme-text font-bold text-xs cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={editSaving}
                    className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-black text-xs flex items-center gap-1.5 cursor-pointer"
                  >
                    {editSaving && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                    <span>Save Company</span>
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* ============================================================ */}
        {/* REGISTER COMPANY MODAL (ALL COMPANY + PRIMARY ADMIN FIELDS) */}
        {/* ============================================================ */}
        {isRegisterOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 md:p-6 bg-slate-950/75 backdrop-blur-sm animate-fade-in overflow-y-auto">
            <div className="relative w-full max-w-2xl max-h-[90vh] my-auto flex flex-col theme-surface border theme-border rounded-2xl shadow-2xl overflow-hidden">
              <div className="flex-shrink-0 p-4 sm:p-5 border-b theme-border flex items-start justify-between gap-3 bg-slate-50/50 dark:bg-slate-900/50">
                <div className="min-w-0 flex-1">
                  <h3 className="text-sm font-black theme-text truncate">Register & Provision New Company</h3>
                  <p className="text-[10px] theme-muted truncate">
                    Create company tenant, compliance metadata, active subscription plan, and primary Company Admin account
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setIsRegisterOpen(false)}
                  className="p-1.5 rounded-xl theme-muted hover:theme-text hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <form onSubmit={handleRegisterCompany} className="flex flex-col flex-1 min-h-0 overflow-hidden">
                <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-3.5">
                  {registerError && (
                    <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/20 text-rose-500 text-xs font-semibold flex items-center gap-2">
                      <AlertCircle className="w-4 h-4" />
                      <span>{registerError}</span>
                    </div>
                  )}

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="space-y-1">
                      <label className="text-[11px] font-bold theme-text">
                        Company Name <span className="text-rose-500">*</span>
                      </label>
                      <input
                        type="text"
                        required
                        placeholder="e.g. Acme Tech Solutions"
                        value={registerForm.name}
                        onChange={(e) => setRegisterForm({ ...registerForm, name: e.target.value })}
                        className="w-full px-3 py-2 rounded-xl text-xs theme-surface border theme-border theme-text"
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="text-[11px] font-bold theme-text">Industry</label>
                      <input
                        type="text"
                        placeholder="e.g. Technology & Software"
                        value={registerForm.industry}
                        onChange={(e) => setRegisterForm({ ...registerForm, industry: e.target.value })}
                        className="w-full px-3 py-2 rounded-xl text-xs theme-surface border theme-border theme-text"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div className="space-y-1">
                      <label className="text-[11px] font-bold theme-text">Entity Type</label>
                      <select
                        value={registerForm.type}
                        onChange={(e) => setRegisterForm({ ...registerForm, type: e.target.value })}
                        className="w-full px-3 py-2 rounded-xl text-xs theme-surface border theme-border theme-text"
                      >
                        <option value="COMPANY">Direct Company</option>
                        <option value="CONSULTANCY">Recruitment Consultancy</option>
                      </select>
                    </div>
                    <div className="space-y-1">
                      <label className="text-[11px] font-bold theme-text">Website</label>
                      <input
                        type="text"
                        placeholder="https://company.com"
                        value={registerForm.website}
                        onChange={(e) => setRegisterForm({ ...registerForm, website: e.target.value })}
                        className="w-full px-3 py-2 rounded-xl text-xs theme-surface border theme-border theme-text"
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="text-[11px] font-bold theme-text">Subscription Plan</label>
                      <select
                        value={registerForm.planCode}
                        onChange={(e) => setRegisterForm({ ...registerForm, planCode: e.target.value })}
                        className="w-full px-3 py-2 rounded-xl text-xs theme-surface border theme-border theme-text"
                      >
                        {plans.length > 0 ? (
                          plans.map((pl) => (
                            <option key={pl.id} value={pl.code}>
                              {pl.name} ({pl.code})
                            </option>
                          ))
                        ) : (
                          <>
                            <option value="FREE">Free</option>
                            <option value="GROWTH">Growth</option>
                            <option value="PRO">Pro</option>
                            <option value="ENTERPRISE">Enterprise</option>
                          </>
                        )}
                      </select>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div className="space-y-1">
                      <label className="text-[11px] font-bold theme-text">GST Number</label>
                      <input
                        type="text"
                        placeholder="29ABCDE1234F1Z5"
                        value={registerForm.gstNumber}
                        onChange={(e) => setRegisterForm({ ...registerForm, gstNumber: e.target.value })}
                        className="w-full px-3 py-2 rounded-xl text-xs theme-surface border theme-border theme-text"
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="text-[11px] font-bold theme-text">CIN</label>
                      <input
                        type="text"
                        placeholder="Corporate ID"
                        value={registerForm.cin}
                        onChange={(e) => setRegisterForm({ ...registerForm, cin: e.target.value })}
                        className="w-full px-3 py-2 rounded-xl text-xs theme-surface border theme-border theme-text"
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="text-[11px] font-bold theme-text">Tax ID / PAN</label>
                      <input
                        type="text"
                        placeholder="PAN / Tax ID"
                        value={registerForm.taxId}
                        onChange={(e) => setRegisterForm({ ...registerForm, taxId: e.target.value })}
                        className="w-full px-3 py-2 rounded-xl text-xs theme-surface border theme-border theme-text"
                      />
                    </div>
                  </div>

                  <div className="space-y-1">
                    <label className="text-[11px] font-bold theme-text">Company Description</label>
                    <textarea
                      rows={2}
                      placeholder="Brief overview of the company..."
                      value={registerForm.description}
                      onChange={(e) => setRegisterForm({ ...registerForm, description: e.target.value })}
                      className="w-full px-3 py-2 rounded-xl text-xs theme-surface border theme-border theme-text"
                    />
                  </div>

                  <div className="pt-2 border-t theme-border space-y-3">
                    <div className="text-[11px] font-black uppercase tracking-wider text-indigo-500">
                      Primary Company Admin Credentials
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div className="space-y-1">
                        <label className="text-[11px] font-bold theme-text">
                          Admin First Name <span className="text-rose-500">*</span>
                        </label>
                        <input
                          type="text"
                          required
                          placeholder="Raj"
                          value={registerForm.adminFirstName}
                          onChange={(e) => setRegisterForm({ ...registerForm, adminFirstName: e.target.value })}
                          className="w-full px-3 py-2 rounded-xl text-xs theme-surface border theme-border theme-text"
                        />
                      </div>
                      <div className="space-y-1">
                        <label className="text-[11px] font-bold theme-text">Admin Last Name</label>
                        <input
                          type="text"
                          placeholder="Sharma"
                          value={registerForm.adminLastName}
                          onChange={(e) => setRegisterForm({ ...registerForm, adminLastName: e.target.value })}
                          className="w-full px-3 py-2 rounded-xl text-xs theme-surface border theme-border theme-text"
                        />
                      </div>
                      <div className="space-y-1">
                        <label className="text-[11px] font-bold theme-text">
                          Admin Corporate Email <span className="text-rose-500">*</span>
                        </label>
                        <input
                          type="email"
                          required
                          placeholder="raj@acmetech.com"
                          value={registerForm.adminEmail}
                          onChange={(e) => setRegisterForm({ ...registerForm, adminEmail: e.target.value })}
                          className="w-full px-3 py-2 rounded-xl text-xs theme-surface border theme-border theme-text"
                        />
                      </div>
                      <div className="space-y-1">
                        <label className="text-[11px] font-bold theme-text">Admin Phone Number</label>
                        <input
                          type="tel"
                          placeholder="+91 98765 43210"
                          value={registerForm.adminPhone}
                          onChange={(e) => setRegisterForm({ ...registerForm, adminPhone: e.target.value })}
                          className="w-full px-3 py-2 rounded-xl text-xs theme-surface border theme-border theme-text"
                        />
                      </div>
                    </div>
                  </div>
                </div>

                <div className="flex-shrink-0 p-4 sm:p-5 border-t theme-border flex items-center justify-end gap-2 bg-slate-50/50 dark:bg-slate-900/50">
                  <button
                    type="button"
                    onClick={() => setIsRegisterOpen(false)}
                    className="px-4 py-2 rounded-xl border theme-border theme-text font-bold text-xs cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={registering}
                    className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-black text-xs flex items-center gap-1.5 cursor-pointer"
                  >
                    {registering && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                    <span>Register Company</span>
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* ============================================================ */}
        {/* DYNAMIC UPGRADE / CHANGE SUBSCRIPTION PLAN MODAL */}
        {/* ============================================================ */}
        {planTarget && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 md:p-6 bg-slate-950/75 backdrop-blur-sm animate-fade-in overflow-y-auto">
            <div className="relative w-full max-w-lg max-h-[90vh] my-auto flex flex-col theme-surface border theme-border rounded-2xl shadow-2xl overflow-hidden">
              <div className="flex-shrink-0 p-4 sm:p-5 border-b theme-border flex items-start justify-between gap-3 bg-slate-50/50 dark:bg-slate-900/50">
                <div className="min-w-0 flex-1">
                  <h3 className="text-sm font-black theme-text truncate">
                    Manage Subscription: {planTarget.name}
                  </h3>
                  <p className="text-[10px] theme-muted truncate">
                    Current Plan: <span className="font-bold">{planTarget.planName || planTarget.planCode}</span> ({planTarget.subscriptionStatus || 'NONE'})
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setPlanTarget(null);
                    setUpgradeMsg(null);
                  }}
                  className="p-1.5 rounded-xl theme-muted hover:theme-text hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <form onSubmit={handleUpgradePlan} className="flex flex-col flex-1 min-h-0 overflow-hidden">
                <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-2.5">
                  {upgradeMsg && (
                    <div className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/20 text-emerald-600 dark:text-emerald-400 text-xs font-semibold flex items-center gap-2">
                      <CheckCircle2 className="w-4 h-4" />
                      <span>{upgradeMsg}</span>
                    </div>
                  )}

                  {(plans.length > 0
                    ? plans
                    : ([
                        { id: 'free', code: 'FREE', name: 'Free Tier', maxActiveJobs: 2, maxResumeDownloads: 10, maxCandidateInvites: 10, maxTeamSeats: 1 },
                        { id: 'growth', code: 'GROWTH', name: 'Growth Plan', maxActiveJobs: 10, maxResumeDownloads: 100, maxCandidateInvites: 100, maxTeamSeats: 3 },
                        { id: 'pro', code: 'PRO', name: 'Pro Plan', maxActiveJobs: 50, maxResumeDownloads: 500, maxCandidateInvites: 500, maxTeamSeats: 10 },
                        { id: 'enterprise', code: 'ENTERPRISE', name: 'Enterprise', maxActiveJobs: -1, maxResumeDownloads: -1, maxCandidateInvites: -1, maxTeamSeats: 50 },
                      ] as SubscriptionPackageItem[])
                  ).map((pl) => (
                    <button
                      key={pl.code}
                      type="button"
                      onClick={() => setSelectedPlanCode(pl.code)}
                      className={`w-full text-left p-3.5 rounded-xl border transition-all cursor-pointer ${
                        selectedPlanCode === pl.code
                          ? 'border-indigo-500 bg-indigo-500/10 ring-1 ring-indigo-500'
                          : 'theme-border hover:bg-slate-50 dark:hover:bg-slate-800/40'
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-black text-xs theme-text">
                          {pl.name} <span className="text-[10px] theme-muted">({pl.code})</span>
                        </span>
                        {selectedPlanCode === pl.code && (
                          <span className="text-[10px] font-black text-indigo-500">SELECTED</span>
                        )}
                      </div>
                      <div className="text-[11px] theme-muted mt-1">
                        Jobs: {pl.maxActiveJobs === -1 ? 'Unlimited' : pl.maxActiveJobs} &bull; Resumes:{' '}
                        {pl.maxResumeDownloads === -1 ? 'Unlimited' : pl.maxResumeDownloads} &bull; Invites:{' '}
                        {(pl as any).maxCandidateInvites === -1 ? 'Unlimited' : (pl as any).maxCandidateInvites ?? 0} &bull; Seats: {pl.maxTeamSeats ?? 1}
                      </div>
                    </button>
                  ))}
                </div>

                <div className="flex-shrink-0 p-4 sm:p-5 border-t theme-border flex items-center justify-end gap-2 bg-slate-50/50 dark:bg-slate-900/50">
                  <button
                    type="button"
                    onClick={() => {
                      setPlanTarget(null);
                      setUpgradeMsg(null);
                    }}
                    className="px-4 py-2 rounded-xl border theme-border theme-text font-bold text-xs cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={isUpgrading}
                    className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-black text-xs flex items-center gap-1.5 cursor-pointer"
                  >
                    {isUpgrading && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                    <span>Apply Plan Change</span>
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
