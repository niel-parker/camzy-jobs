'use client';

import React, { useEffect, useState } from 'react';
import { DashboardLayout } from '../../../components/DashboardLayout';
import { Building2, ShieldCheck, ShieldAlert, Search, Sparkles, Loader2, Zap, Award, ArrowUpRight, Plus, X, AlertCircle, CheckCircle2, Pencil, Trash2 } from 'lucide-react';
import { useTheme } from '../../../context/ThemeContext';

interface TenantItem {
  id: string;
  name: string;
  slug: string;
  industry: string;
  type?: 'COMPANY' | 'CONSULTANCY';
  planCode: 'FREE' | 'GROWTH' | 'PRO' | 'ENTERPRISE';
  planName: string;
  status: 'ACTIVE' | 'PENDING' | 'SUSPENDED' | 'INACTIVE';
  maxActiveJobs: number;
  maxResumeDownloads: number;
  maxTeamSeats: number;
  maxCandidateInvites?: number;
  activeJobsCount: number;
  createdAt: string;
}

export default function SuperAdminTenantsPage() {
  const { sdk } = useTheme();
  const [tenants, setTenants] = useState<TenantItem[]>([]);
  const [searchTerm, setSearchTerm] = useState('');
  const [loading, setLoading] = useState(true);

  // Upgrade Modal State
  const [selectedTenant, setSelectedTenant] = useState<TenantItem | null>(null);
  const [selectedPlanCode, setSelectedPlanCode] = useState<'FREE' | 'GROWTH' | 'PRO' | 'ENTERPRISE'>('PRO');
  const [isUpgrading, setIsUpgrading] = useState(false);
  const [upgradeMsg, setUpgradeMsg] = useState<string | null>(null);

  // Edit Tenant Modal State
  const [editingTenant, setEditingTenant] = useState<TenantItem | null>(null);
  const [editSaving, setEditSaving] = useState(false);
  const [editError, setEditError] = useState<string | null>(null);
  const [editForm, setEditForm] = useState({
    name: '',
    industry: '',
    type: 'COMPANY',
    status: 'ACTIVE',
  });

  // Register Company Modal State
  const [isRegisterOpen, setIsRegisterOpen] = useState(false);
  const [registering, setRegistering] = useState(false);
  const [registerError, setRegisterError] = useState<string | null>(null);
  const [registerForm, setRegisterForm] = useState({
    name: '',
    industry: 'Technology & Software',
    type: 'COMPANY',
    planCode: 'GROWTH',
    adminEmail: '',
    adminFirstName: '',
    adminLastName: '',
  });

  const loadTenants = async () => {
    setLoading(true);
    try {
      const data = await sdk.request<TenantItem[]>('/admin/tenants');
      setTenants(data);
    } catch (err) {
      console.error('Error loading tenants:', err);
      setTenants([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadTenants();
  }, [sdk]);

  const setTenantStatus = async (id: string, nextStatus: string) => {
    try {
      await sdk.request(`/admin/tenants/${id}/status`, {
        method: 'PUT',
        body: JSON.stringify({ status: nextStatus }),
      });
      loadTenants();
    } catch (err) {
      console.error('Error updating tenant status:', err);
    }
  };

  const openEditTenant = (tenant: TenantItem) => {
    setEditingTenant(tenant);
    setEditError(null);
    setEditForm({
      name: tenant.name || '',
      industry: tenant.industry || '',
      type: tenant.type || 'COMPANY',
      status: tenant.status || 'ACTIVE',
    });
  };

  const handleSaveEditTenant = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingTenant || !editForm.name.trim()) {
      setEditError('Company name is required.');
      return;
    }
    setEditSaving(true);
    setEditError(null);
    try {
      await sdk.updateAdminTenant(editingTenant.id, {
        name: editForm.name.trim(),
        industry: editForm.industry.trim(),
        type: editForm.type,
        status: editForm.status,
      });
      setEditingTenant(null);
      loadTenants();
    } catch (err: any) {
      setEditError(err?.message || 'Failed to update company');
    } finally {
      setEditSaving(false);
    }
  };

  const handleDeleteTenant = async (tenant: TenantItem) => {
    if (
      !confirm(
        `Delete company "${tenant.name}" (${tenant.activeJobsCount} jobs)? All jobs, applications, and subscriptions under this company will be permanently removed.`
      )
    ) {
      return;
    }
    try {
      await sdk.deleteAdminTenant(tenant.id, false);
      setTenants((prev) => prev.filter((t) => t.id !== tenant.id));
    } catch (err: any) {
      alert(err?.message || 'Failed to delete company');
    }
  };

  const handleUpgradePlan = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedTenant) return;
    setIsUpgrading(true);
    setUpgradeMsg(null);

    try {
      await sdk.request(`/admin/tenants/${selectedTenant.id}/plan`, {
        method: 'PUT',
        body: JSON.stringify({ planCode: selectedPlanCode }),
      });
      setUpgradeMsg(`Plan successfully updated to ${selectedPlanCode}!`);
      setTimeout(() => {
        setSelectedTenant(null);
        setUpgradeMsg(null);
        loadTenants();
      }, 1200);
    } catch (err: any) {
      setUpgradeMsg(err.message || 'Error updating plan');
    } finally {
      setIsUpgrading(false);
    }
  };

  const handleRegisterCompany = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!registerForm.name || !registerForm.adminEmail || !registerForm.adminFirstName) {
      setRegisterError('Company name, admin email, and first name are required');
      return;
    }

    setRegistering(true);
    setRegisterError(null);

    try {
      await sdk.registerCompanyDirect({
        name: registerForm.name.trim(),
        type: registerForm.type,
        planCode: registerForm.planCode,
        adminEmail: registerForm.adminEmail.trim(),
        adminFirstName: registerForm.adminFirstName.trim(),
        adminLastName: registerForm.adminLastName.trim(),
      });

      setIsRegisterOpen(false);
      setRegisterForm({
        name: '',
        industry: 'Technology & Software',
        type: 'COMPANY',
        planCode: 'GROWTH',
        adminEmail: '',
        adminFirstName: '',
        adminLastName: '',
      });
      loadTenants();
    } catch (err: any) {
      setRegisterError(err.message || 'Failed to register company');
    } finally {
      setRegistering(false);
    }
  };

  const filteredTenants = tenants.filter(
    (t) =>
      t.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      t.industry.toLowerCase().includes(searchTerm.toLowerCase())
  );

  return (
    <DashboardLayout role="SUPER_ADMIN">
      <div className="space-y-6">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-extrabold tracking-tight theme-text">
              Companies Directory & Quota Governance
            </h1>
            <p className="mt-1 text-xs theme-muted">
              Inspect company tenants, provision direct enterprise registrations, and upgrade plan quotas.
            </p>
          </div>

          <button
            onClick={() => {
              setIsRegisterOpen(true);
              setRegisterError(null);
            }}
            className="px-4 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-black text-xs shadow-md shadow-indigo-600/20 flex items-center space-x-2 transition-all cursor-pointer self-start sm:self-auto"
          >
            <Plus className="w-4 h-4" />
            <span>Register New Company</span>
          </button>
        </div>

        {/* Search Bar */}
        <div className="max-w-md">
          <div className="relative">
            <Search className="absolute left-3.5 top-3 h-4 w-4 theme-muted" />
            <input
              type="text"
              placeholder="Search tenant by company name or industry..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pl-10 pr-4 py-2.5 rounded-xl border theme-border theme-input theme-text text-xs focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
          </div>
        </div>

        {/* Tenants Table */}
        <div className="theme-surface border theme-border rounded-xl overflow-hidden shadow-sm">
          {loading ? (
            <div className="p-12 text-center theme-muted text-xs flex items-center justify-center gap-2">
              <Loader2 className="w-5 h-5 animate-spin text-indigo-500" />
              <span>Loading tenant directory from database...</span>
            </div>
          ) : filteredTenants.length === 0 ? (
            <div className="p-12 text-center theme-muted text-xs space-y-2">
              <Building2 className="w-8 h-8 mx-auto text-indigo-500 opacity-50" />
              <p className="font-bold theme-text">No Company Tenants Found</p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b theme-border bg-slate-50/50 dark:bg-slate-900/50 text-[11px] font-bold theme-muted uppercase tracking-wider">
                    <th className="py-3.5 px-6">Company Tenant</th>
                    <th className="py-3.5 px-6">Subscription Tier</th>
                    <th className="py-3.5 px-6">Active Quotas (Jobs / Downloads / Seats)</th>
                    <th className="py-3.5 px-6">Status</th>
                    <th className="py-3.5 px-6 text-right">Admin Governance Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y theme-border text-xs">
                  {filteredTenants.map((tenant) => (
                    <tr key={tenant.id} className="hover:bg-slate-50/30 dark:hover:bg-slate-800/30 transition-colors">
                      <td className="py-4 px-6">
                        <div className="font-bold theme-text text-sm flex items-center space-x-2">
                          <Building2 className="h-4 w-4 text-indigo-500" />
                          <span>{tenant.name}</span>
                        </div>
                        <div className="text-xs theme-muted mt-0.5">{tenant.industry}</div>
                      </td>

                      <td className="py-4 px-6">
                        <span className="inline-flex items-center px-2.5 py-1 rounded-full text-[10px] font-extrabold bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 border border-indigo-500/20">
                          <Sparkles className="h-3 w-3 mr-1 text-amber-500" /> {tenant.planCode} PLAN
                        </span>
                      </td>

                      <td className="py-4 px-6 theme-muted text-xs space-y-0.5">
                        <div className="font-semibold theme-text">
                          {tenant.activeJobsCount} / {tenant.maxActiveJobs} Active Jobs
                        </div>
                        <div>
                          {tenant.maxResumeDownloads} Resumes • {tenant.maxCandidateInvites ?? 0} Invites • {tenant.maxTeamSeats} Seats
                        </div>
                      </td>

                      <td className="py-4 px-6">
                        <div className="flex flex-col items-start gap-1">
                          <span
                            className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold ${
                              tenant.status === 'ACTIVE'
                                ? 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20'
                                : tenant.status === 'INACTIVE'
                                ? 'bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/20'
                                : 'bg-rose-500/10 text-rose-600 dark:text-rose-400 border border-rose-500/20'
                            }`}
                          >
                            {tenant.status === 'INACTIVE' ? 'DEACTIVATED' : tenant.status}
                          </span>
                          <select
                            aria-label={`Change status for ${tenant.name}`}
                            value={tenant.status}
                            onChange={(e) => setTenantStatus(tenant.id, e.target.value)}
                            className="text-[10px] font-bold px-2 py-0.5 rounded-md border theme-border theme-surface theme-text cursor-pointer"
                          >
                            <option value="ACTIVE">Activate</option>
                            <option value="INACTIVE">Deactivate</option>
                            <option value="SUSPENDED">Suspend</option>
                            <option value="PENDING">Pending</option>
                          </select>
                        </div>
                      </td>

                      <td className="py-4 px-6 text-right">
                        <div className="flex items-center justify-end space-x-2">
                          <button
                            onClick={() => {
                              setSelectedTenant(tenant);
                              setSelectedPlanCode(tenant.planCode);
                            }}
                            className="px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs shadow-sm transition-all flex items-center gap-1 cursor-pointer"
                          >
                            <Zap className="w-3.5 h-3.5" /> Plan
                          </button>

                          <button
                            type="button"
                            onClick={() => openEditTenant(tenant)}
                            className="px-3 py-1.5 rounded-lg border theme-border text-xs font-bold theme-text hover:bg-slate-100 dark:hover:bg-slate-800 transition-all inline-flex items-center gap-1 cursor-pointer"
                            title="Edit Company"
                          >
                            <Pencil className="w-3.5 h-3.5 text-amber-500" /> Edit
                          </button>

                          <button
                            type="button"
                            onClick={() => handleDeleteTenant(tenant)}
                            className="px-3 py-1.5 rounded-lg border border-rose-500/30 text-rose-600 dark:text-rose-400 hover:bg-rose-500/10 text-xs font-bold transition-all inline-flex items-center gap-1 cursor-pointer"
                            title="Delete Company"
                          >
                            <Trash2 className="w-3.5 h-3.5" /> Delete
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

        {/* Upgrade Plan Modal */}
        {selectedTenant && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 backdrop-blur-md p-3 sm:p-4 md:p-6 overflow-y-auto">
            <div className="relative w-full max-w-lg max-h-[90vh] my-auto flex flex-col bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-2xl overflow-hidden">
              <div className="flex-shrink-0 p-4 sm:p-5 border-b theme-border flex items-start justify-between gap-3">
                <div className="min-w-0 flex-1">
                  <h3 className="text-base font-extrabold theme-text flex items-center gap-2 truncate">
                    <Award className="w-5 h-5 text-indigo-500 flex-shrink-0" />
                    <span>Admin Support: Upgrade Company Plan & Billing</span>
                  </h3>
                  <p className="text-xs theme-muted mt-0.5 truncate">{selectedTenant.name}</p>
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedTenant(null)}
                  className="flex-shrink-0 p-1.5 rounded-xl theme-muted hover:theme-text hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                  aria-label="Close modal"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <form onSubmit={handleUpgradePlan} className="flex flex-col flex-1 min-h-0 overflow-hidden">
                <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-5">
                  {upgradeMsg && (
                    <div className="p-3.5 rounded-xl bg-indigo-500/10 border border-indigo-500/20 text-indigo-600 dark:text-indigo-400 text-xs font-bold text-center">
                      {upgradeMsg}
                    </div>
                  )}

                  <div>
                    <label className="block text-xs font-bold theme-text uppercase tracking-wider mb-2">
                      Select Target Subscription Tier
                    </label>

                    <div className="grid grid-cols-2 gap-3">
                      {[
                        { code: 'FREE', name: 'Starter (FREE)', jobs: '2 Jobs', downloads: '0 Downloads', seats: '1 Seat' },
                        { code: 'GROWTH', name: 'Growth (₹99/mo)', jobs: '5 Jobs', downloads: '50 Downloads', seats: '3 Seats' },
                        { code: 'PRO', name: 'Professional (₹199/mo)', jobs: '15 Jobs', downloads: '150 Downloads', seats: '5 Seats' },
                        { code: 'ENTERPRISE', name: 'Enterprise (₹499/mo)', jobs: '50 Jobs', downloads: '500 Downloads', seats: '15 Seats' },
                      ].map((p) => (
                        <button
                          type="button"
                          key={p.code}
                          onClick={() => setSelectedPlanCode(p.code as any)}
                          className={`p-3.5 rounded-xl border text-left transition-all space-y-1 cursor-pointer ${
                            selectedPlanCode === p.code
                              ? 'border-indigo-600 bg-indigo-50/50 dark:bg-indigo-950/40 text-indigo-600 shadow-sm ring-2 ring-indigo-500/30'
                              : 'theme-border theme-surface hover:bg-slate-50 dark:hover:bg-slate-800'
                          }`}
                        >
                          <div className="font-extrabold text-xs theme-text flex items-center justify-between">
                            <span>{p.name}</span>
                          </div>
                          <p className="text-[11px] theme-muted">{p.jobs} • {p.downloads}</p>
                          <p className="text-[10px] font-semibold text-indigo-500">{p.seats}</p>
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                <div className="flex-shrink-0 p-4 sm:p-5 border-t theme-border flex items-center justify-end gap-3 bg-slate-50/50 dark:bg-slate-900/50">
                  <button
                    type="button"
                    onClick={() => setSelectedTenant(null)}
                    className="px-4 py-2 rounded-xl border theme-border theme-text text-xs font-bold hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                  >
                    Cancel
                  </button>

                  <button
                    type="submit"
                    disabled={isUpgrading}
                    className="px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white text-xs font-bold shadow-md transition-all flex items-center gap-1.5 cursor-pointer"
                  >
                    <Zap className="w-4 h-4" />
                    <span>{isUpgrading ? 'Upgrading Quota...' : 'Apply Plan Upgrade'}</span>
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* Register Company Direct Modal */}
        {isRegisterOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 md:p-6 bg-slate-950/75 backdrop-blur-sm animate-fade-in overflow-y-auto">
            <div className="relative w-full max-w-md max-h-[90vh] my-auto flex flex-col theme-surface border theme-border rounded-2xl shadow-2xl overflow-hidden">
              <div className="flex-shrink-0 p-4 sm:p-5 border-b theme-border flex items-start justify-between gap-3 bg-slate-50/50 dark:bg-slate-900/50">
                <div className="min-w-0 flex-1">
                  <h3 className="text-sm font-black theme-text flex items-center gap-1.5 truncate">
                    <Building2 className="w-4 h-4 text-indigo-500 flex-shrink-0" />
                    <span>Register New Company Tenant</span>
                  </h3>
                  <p className="text-[10px] theme-muted truncate">Provision tenant organization and company admin account</p>
                </div>
                <button
                  type="button"
                  onClick={() => setIsRegisterOpen(false)}
                  className="flex-shrink-0 p-1.5 rounded-xl theme-muted hover:theme-text hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                  aria-label="Close modal"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <form onSubmit={handleRegisterCompany} className="flex flex-col flex-1 min-h-0 overflow-hidden">
                <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-3.5">
                {registerError && (
                  <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/20 text-rose-500 text-xs font-semibold flex items-center gap-2">
                    <AlertCircle className="w-4 h-4 flex-shrink-0" />
                    <span>{registerError}</span>
                  </div>
                )}

                <div className="space-y-1">
                  <label className="text-[11px] font-black uppercase tracking-wider theme-text">
                    Company Legal Name <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Acme Technologies Inc."
                    value={registerForm.name}
                    onChange={(e) => setRegisterForm({ ...registerForm, name: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl text-xs theme-surface border theme-border theme-text focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <label className="text-[11px] font-black uppercase tracking-wider theme-text">
                      Organization Type
                    </label>
                    <select
                      value={registerForm.type}
                      onChange={(e) => setRegisterForm({ ...registerForm, type: e.target.value })}
                      className="w-full px-3 py-2 rounded-xl text-xs theme-surface border theme-border theme-text focus:outline-none focus:ring-2 focus:ring-indigo-500"
                    >
                      <option value="COMPANY">Direct Employer (Company)</option>
                      <option value="CONSULTANCY">Recruitment Consultancy</option>
                    </select>
                  </div>

                  <div className="space-y-1">
                    <label className="text-[11px] font-black uppercase tracking-wider theme-text">
                      Assigned Plan
                    </label>
                    <select
                      value={registerForm.planCode}
                      onChange={(e) => setRegisterForm({ ...registerForm, planCode: e.target.value })}
                      className="w-full px-3 py-2 rounded-xl text-xs theme-surface border theme-border theme-text focus:outline-none focus:ring-2 focus:ring-indigo-500"
                    >
                      <option value="GROWTH">Growth (20 Jobs)</option>
                      <option value="PRO">Pro (50 Jobs)</option>
                      <option value="ENTERPRISE">Enterprise (200 Jobs)</option>
                    </select>
                  </div>
                </div>

                <div className="pt-2 border-t theme-border space-y-1">
                  <span className="text-[10px] font-black uppercase tracking-wider text-indigo-500">
                    Designated Company Administrator
                  </span>
                  <p className="text-[10px] theme-muted">Will receive initial login credentials</p>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <label className="text-[11px] font-black uppercase tracking-wider theme-text">
                      Admin First Name <span className="text-rose-500">*</span>
                    </label>
                    <input
                      type="text"
                      required
                      placeholder="Jane"
                      value={registerForm.adminFirstName}
                      onChange={(e) => setRegisterForm({ ...registerForm, adminFirstName: e.target.value })}
                      className="w-full px-3 py-2 rounded-xl text-xs theme-surface border theme-border theme-text focus:outline-none focus:ring-2 focus:ring-indigo-500"
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="text-[11px] font-black uppercase tracking-wider theme-text">
                      Admin Last Name
                    </label>
                    <input
                      type="text"
                      placeholder="Smith"
                      value={registerForm.adminLastName}
                      onChange={(e) => setRegisterForm({ ...registerForm, adminLastName: e.target.value })}
                      className="w-full px-3 py-2 rounded-xl text-xs theme-surface border theme-border theme-text focus:outline-none focus:ring-2 focus:ring-indigo-500"
                    />
                  </div>
                </div>

                <div className="space-y-1">
                  <label className="text-[11px] font-black uppercase tracking-wider theme-text">
                    Admin Corporate Email <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="email"
                    required
                    placeholder="admin@company.com"
                    value={registerForm.adminEmail}
                    onChange={(e) => setRegisterForm({ ...registerForm, adminEmail: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl text-xs theme-surface border theme-border theme-text focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                </div>

                </div>

                <div className="flex-shrink-0 p-4 sm:p-5 border-t theme-border flex items-center justify-end space-x-2 bg-slate-50/50 dark:bg-slate-900/50">
                  <button
                    type="button"
                    onClick={() => setIsRegisterOpen(false)}
                    className="px-4 py-2 rounded-xl border theme-border theme-text font-bold text-xs hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={registering}
                    className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-black text-xs shadow-md shadow-indigo-600/20 transition-all flex items-center gap-1.5 cursor-pointer"
                  >
                    {registering && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                    <span>Register Company</span>
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* Edit Company Modal */}
        {editingTenant && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 backdrop-blur-md p-3 sm:p-4 md:p-6 overflow-y-auto">
            <div className="relative w-full max-w-md max-h-[90vh] my-auto flex flex-col bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-2xl overflow-hidden">
              <div className="flex-shrink-0 p-4 sm:p-5 border-b theme-border flex items-start justify-between gap-3">
                <div className="min-w-0 flex-1">
                  <h3 className="text-base font-extrabold theme-text flex items-center gap-2 truncate">
                    <Pencil className="w-4 h-4 text-amber-500 flex-shrink-0" />
                    <span>Edit Company: {editingTenant.name}</span>
                  </h3>
                  <p className="text-xs theme-muted mt-0.5 truncate">Update company profile and status</p>
                </div>
                <button
                  type="button"
                  onClick={() => setEditingTenant(null)}
                  className="p-1.5 rounded-xl theme-muted hover:theme-text hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <form onSubmit={handleSaveEditTenant} className="p-5 space-y-4">
                {editError && (
                  <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/20 text-rose-500 text-xs font-bold">
                    {editError}
                  </div>
                )}

                <div className="space-y-1">
                  <label className="text-[11px] font-bold theme-text">Company Name *</label>
                  <input
                    type="text"
                    required
                    value={editForm.name}
                    onChange={(e) => setEditForm({ ...editForm, name: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl text-xs theme-surface border theme-border theme-text focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                </div>

                <div className="space-y-1">
                  <label className="text-[11px] font-bold theme-text">Industry</label>
                  <input
                    type="text"
                    value={editForm.industry}
                    onChange={(e) => setEditForm({ ...editForm, industry: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl text-xs theme-surface border theme-border theme-text focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <label className="text-[11px] font-bold theme-text">Account Type</label>
                    <select
                      value={editForm.type}
                      onChange={(e) => setEditForm({ ...editForm, type: e.target.value })}
                      className="w-full px-3 py-2 rounded-xl text-xs theme-surface border theme-border theme-text focus:outline-none focus:ring-2 focus:ring-indigo-500"
                    >
                      <option value="COMPANY">Direct Employer</option>
                      <option value="CONSULTANCY">Placement Agency</option>
                    </select>
                  </div>
                  <div className="space-y-1">
                    <label className="text-[11px] font-bold theme-text">Status</label>
                    <select
                      value={editForm.status}
                      onChange={(e) => setEditForm({ ...editForm, status: e.target.value })}
                      className="w-full px-3 py-2 rounded-xl text-xs theme-surface border theme-border theme-text focus:outline-none focus:ring-2 focus:ring-indigo-500"
                    >
                      <option value="ACTIVE">ACTIVE</option>
                      <option value="INACTIVE">DEACTIVATED</option>
                      <option value="SUSPENDED">SUSPENDED</option>
                      <option value="PENDING">PENDING</option>
                    </select>
                  </div>
                </div>

                <div className="pt-2 flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setEditingTenant(null)}
                    className="px-4 py-2 rounded-xl border theme-border theme-text font-bold text-xs hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={editSaving}
                    className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-black text-xs flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
                  >
                    {editSaving && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                    <span>Save Company</span>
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
