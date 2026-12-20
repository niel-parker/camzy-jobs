'use client';

import React, { useEffect, useState } from 'react';
import { DashboardLayout } from '../../../components/DashboardLayout';
import { useTheme } from '../../../context/ThemeContext';
import { ShieldCheck, Plus, Trash2, Check, Loader2, Users } from 'lucide-react';

const ADMIN_MENU_OPTIONS = [
  { key: 'dashboard', label: 'Control Center' },
  { key: 'candidates', label: 'Candidates' },
  { key: 'employers', label: 'Employers' },
  { key: 'companies', label: 'Companies' },
  { key: 'internal-staff', label: 'Camzy Internal Staff' },
  { key: 'roles', label: 'Roles & Permissions' },
  { key: 'demo-requests', label: 'Demo / Callbacks / Contact' },
  { key: 'login-activity', label: 'Login Activity' },
  { key: 'jobs', label: 'Jobs (All Companies)' },
  { key: 'cms', label: 'CMS & Translations' },
  { key: 'govt-jobs', label: 'Govt. Jobs Portal' },
  { key: 'blogs', label: 'Manage Blogs' },
  { key: 'seo', label: 'SEO Meta Manager' },
  { key: 'faqs', label: 'FAQs Management' },
  { key: 'broadcast', label: 'Email Broadcast' },
  { key: 'packages', label: 'Subscription Packages' },
  { key: 'locations', label: 'Manage Locations' },
  { key: 'transactions', label: 'Payment & Invoices' },
  { key: 'taxonomies', label: 'Master Taxonomies' },
  { key: 'settings', label: 'Global Settings & Domains' },
];

export default function AdminRolesPage() {
  const { sdk } = useTheme();
  const [roles, setRoles] = useState<any[]>([]);
  const [staffUsers, setStaffUsers] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [selectedMenus, setSelectedMenus] = useState<string[]>(['dashboard']);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);

  const loadData = async () => {
    if (!sdk) return;
    setLoading(true);
    try {
      const [rRes, uRes] = await Promise.all([
        sdk.request<any[]>('/admin/internal-roles').catch(() => []),
        sdk.request<any>('/admin/users?role=SUPER_ADMIN&limit=100').catch(() => ({ data: [] })),
      ]);
      setRoles(Array.isArray(rRes) ? rRes : []);
      const usersList = Array.isArray(uRes) ? uRes : (uRes?.data || []);
      setStaffUsers(usersList);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [sdk]);

  const toggleMenu = (key: string) => {
    setSelectedMenus((prev) =>
      prev.includes(key) ? prev.filter((k) => k !== key) : [...prev, key]
    );
  };

  const handleSaveRole = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!sdk || !name.trim()) return;
    setSaving(true);
    setFeedback(null);
    try {
      if (editingId) {
        await sdk.request(`/admin/internal-roles/${editingId}`, {
          method: 'PATCH',
          body: JSON.stringify({ name, description, allowedMenus: selectedMenus }),
        });
        setFeedback('Role updated.');
      } else {
        await sdk.request('/admin/internal-roles', {
          method: 'POST',
          body: JSON.stringify({ name, description, allowedMenus: selectedMenus }),
        });
        setFeedback('Role created.');
      }
      setName('');
      setDescription('');
      setSelectedMenus(['dashboard']);
      setEditingId(null);
      await loadData();
    } catch (err: any) {
      setFeedback(err?.message || 'Failed to save role.');
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteRole = async (id: string) => {
    if (!sdk || !confirm('Delete this role?')) return;
    await sdk.request(`/admin/internal-roles/${id}`, { method: 'DELETE' });
    await loadData();
  };

  const handleAssignRole = async (userId: string, internalRoleId: string) => {
    if (!sdk) return;
    await sdk.request(`/admin/users/${userId}/internal-role`, {
      method: 'PATCH',
      body: JSON.stringify({ internalRoleId: internalRoleId || null }),
    });
    setStaffUsers((prev) =>
      prev.map((u) => (u.id === userId ? { ...u, internalRoleId: internalRoleId || null } : u))
    );
  };

  return (
    <DashboardLayout role="SUPER_ADMIN">
      <div className="max-w-7xl mx-auto space-y-6">
        <div>
          <h1 className="text-2xl font-black theme-text flex items-center gap-2">
            <ShieldCheck className="w-6 h-6 text-indigo-500" />
            <span>Internal Roles &amp; Permissions (RBAC)</span>
          </h1>
          <p className="text-xs theme-muted mt-1">
            Create internal staff roles, configure which admin menus each role can access, and assign roles to Camzy Internal Staff.
          </p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Create / Edit Role */}
          <form onSubmit={handleSaveRole} className="p-6 rounded-2xl border theme-border theme-surface space-y-4">
            <h2 className="text-sm font-black theme-text flex items-center gap-2">
              <Plus className="w-4 h-4 text-indigo-500" />
              <span>{editingId ? 'Edit Internal Role' : 'Create Internal Role'}</span>
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Role Name (e.g. Support, Sales)"
                className="px-3 py-2 rounded-xl border theme-border bg-slate-50 dark:bg-slate-900/50 text-xs theme-text outline-none"
              />
              <input
                type="text"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Short description (optional)"
                className="px-3 py-2 rounded-xl border theme-border bg-slate-50 dark:bg-slate-900/50 text-xs theme-text outline-none"
              />
            </div>

            <div>
              <p className="text-xs font-bold theme-text mb-2">Allowed Admin Menus:</p>
              <div className="grid grid-cols-2 gap-2 max-h-64 overflow-y-auto pr-1">
                {ADMIN_MENU_OPTIONS.map((m) => {
                  const checked = selectedMenus.includes(m.key);
                  return (
                    <label
                      key={m.key}
                      className={`flex items-center gap-2 px-3 py-2 rounded-xl border text-xs cursor-pointer transition-all ${
                        checked
                          ? 'border-indigo-500/50 bg-indigo-500/10 text-indigo-600 dark:text-indigo-300 font-bold'
                          : 'theme-border theme-text'
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => toggleMenu(m.key)}
                        className="rounded border-slate-300 text-indigo-600"
                      />
                      <span className="truncate">{m.label}</span>
                    </label>
                  );
                })}
              </div>
            </div>

            <div className="flex items-center gap-3">
              <button
                type="submit"
                disabled={saving}
                className="px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs shadow-sm cursor-pointer disabled:opacity-50"
              >
                {saving ? 'Saving...' : editingId ? 'Update Role' : 'Create Role'}
              </button>
              {editingId && (
                <button
                  type="button"
                  onClick={() => {
                    setEditingId(null);
                    setName('');
                    setDescription('');
                    setSelectedMenus(['dashboard']);
                  }}
                  className="px-4 py-2.5 rounded-xl border theme-border text-xs font-bold theme-muted cursor-pointer"
                >
                  Cancel
                </button>
              )}
              {feedback && <span className="text-xs font-bold text-emerald-600 dark:text-emerald-400">{feedback}</span>}
            </div>
          </form>

          {/* Existing Roles */}
          <div className="p-6 rounded-2xl border theme-border theme-surface space-y-4">
            <h2 className="text-sm font-black theme-text">Configured Roles ({roles.length})</h2>
            {loading ? (
              <div className="py-8 text-center text-xs theme-muted"><Loader2 className="w-5 h-5 animate-spin mx-auto" /></div>
            ) : roles.length === 0 ? (
              <p className="text-xs theme-muted py-6 text-center">No custom roles yet. Create one on the left.</p>
            ) : (
              <div className="space-y-3 max-h-96 overflow-y-auto pr-1">
                {roles.map((r) => (
                  <div key={r.id} className="p-4 rounded-xl border theme-border bg-slate-50/50 dark:bg-slate-900/40 space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <div>
                        <span className="text-xs font-black theme-text">{r.name}</span>
                        {r.description && <p className="text-[11px] theme-muted">{r.description}</p>}
                      </div>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            setEditingId(r.id);
                            setName(r.name);
                            setDescription(r.description || '');
                            setSelectedMenus(Array.isArray(r.allowedMenus) ? r.allowedMenus : []);
                          }}
                          className="px-2.5 py-1 rounded-lg border theme-border text-[11px] font-bold text-indigo-600 dark:text-indigo-400 cursor-pointer"
                        >
                          Edit
                        </button>
                        {!r.isSystem && (
                          <button
                            type="button"
                            onClick={() => handleDeleteRole(r.id)}
                            className="p-1.5 rounded-lg text-rose-500 hover:bg-rose-500/10 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </div>
                    <div className="flex flex-wrap gap-1">
                      {(r.allowedMenus || []).map((m: string) => (
                        <span key={m} className="px-2 py-0.5 rounded bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 text-[10px] font-bold">
                          {m}
                        </span>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Assign Roles to Camzy Internal Staff */}
        <div className="p-6 rounded-2xl border theme-border theme-surface space-y-4">
          <h2 className="text-sm font-black theme-text flex items-center gap-2">
            <Users className="w-4 h-4 text-indigo-500" />
            <span>Assign Roles to Camzy Internal Staff</span>
          </h2>
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead>
                <tr className="border-b theme-border theme-muted">
                  <th className="py-2 pr-4">Staff Name</th>
                  <th className="py-2 pr-4">Email</th>
                  <th className="py-2">Assigned Internal Role</th>
                </tr>
              </thead>
              <tbody>
                {staffUsers.map((u) => (
                  <tr key={u.id} className="border-b theme-border/60">
                    <td className="py-2.5 pr-4 font-bold theme-text">{`${u.firstName || ''} ${u.lastName || ''}`.trim() || 'Admin'}</td>
                    <td className="py-2.5 pr-4 theme-muted">{u.email}</td>
                    <td className="py-2.5">
                      <select
                        value={u.internalRoleId || ''}
                        onChange={(e) => handleAssignRole(u.id, e.target.value)}
                        className="px-3 py-1.5 rounded-lg border theme-border bg-slate-50 dark:bg-slate-900 text-xs theme-text outline-none cursor-pointer"
                      >
                        <option value="">Root Super Admin (Full Access)</option>
                        {roles.map((r) => (
                          <option key={r.id} value={r.id}>{r.name}</option>
                        ))}
                      </select>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </DashboardLayout>
  );
}
