'use client';

import React, { useEffect, useState } from 'react';
import { DashboardLayout } from '../../../components/DashboardLayout';
import { useTheme } from '../../../context/ThemeContext';
import { ShieldCheck, Plus, Edit2, Trash2, Loader2, Search, X } from 'lucide-react';

export default function AdminInternalStaffPage() {
  const { sdk } = useTheme();
  const [staff, setStaff] = useState<any[]>([]);
  const [roles, setRoles] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');

  const [modalOpen, setModalOpen] = useState(false);
  const [editingUser, setEditingUser] = useState<any | null>(null);
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [email, setEmail] = useState('');
  const [phoneNumber, setPhoneNumber] = useState('');
  const [password, setPassword] = useState('');
  const [internalRoleId, setInternalRoleId] = useState('');
  const [status, setStatus] = useState('ACTIVE');
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const loadData = async () => {
    if (!sdk) return;
    setLoading(true);
    try {
      const [usersRes, rolesRes] = await Promise.all([
        sdk.getAdminProfiles('SUPER_ADMIN', search || undefined).catch(() => []),
        sdk.request<any[]>('/admin/internal-roles').catch(() => []),
      ]);
      setStaff(Array.isArray(usersRes) ? usersRes : []);
      setRoles(Array.isArray(rolesRes) ? rolesRes : []);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [sdk]);

  const openAddModal = () => {
    setEditingUser(null);
    setFirstName('');
    setLastName('');
    setEmail('');
    setPhoneNumber('');
    setPassword('');
    setInternalRoleId('');
    setStatus('ACTIVE');
    setErrorMsg(null);
    setModalOpen(true);
  };

  const openEditModal = (u: any) => {
    setEditingUser(u);
    setFirstName(u.firstName || '');
    setLastName(u.lastName || '');
    setEmail(u.email || '');
    setPhoneNumber(u.phoneNumber || u.phone || '');
    setPassword('');
    setInternalRoleId(u.internalRoleId || '');
    setStatus(u.status || 'ACTIVE');
    setErrorMsg(null);
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!sdk) return;
    setSaving(true);
    setErrorMsg(null);
    try {
      if (editingUser) {
        await sdk.request(`/admin/users/${editingUser.id}`, {
          method: 'PATCH',
          body: JSON.stringify({
            firstName: firstName.trim(),
            lastName: lastName.trim(),
            phoneNumber: phoneNumber.trim() || undefined,
            status,
            internalRoleId: internalRoleId || null,
            ...(password.trim() ? { password: password.trim() } : {}),
          }),
        });
      } else {
        const created: any = await sdk.createAdminUser({
          firstName: firstName.trim(),
          lastName: lastName.trim(),
          email: email.trim(),
          phoneNumber: phoneNumber.trim() || undefined,
          password: password.trim() || 'CamzyStaff@2026!',
          role: 'SUPER_ADMIN',
          internalRoleId: internalRoleId || null,
          status,
        });
        const createdId = created?.id || created?.user?.id || created?.data?.id;
        if (createdId && internalRoleId && !created?.internalRoleId) {
          await sdk.request(`/admin/users/${createdId}/internal-role`, {
            method: 'PATCH',
            body: JSON.stringify({ internalRoleId }),
          });
        }
      }
      setModalOpen(false);
      await loadData();
    } catch (err: any) {
      setErrorMsg(err?.message || 'Failed to save internal staff user.');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (u: any) => {
    if (!sdk || !confirm(`Delete internal staff user ${u.email}?`)) return;
    await sdk.request(`/admin/users/${u.id}`, { method: 'DELETE' });
    await loadData();
  };

  const roleMap = new Map(roles.map((r) => [r.id, r.name]));

  return (
    <DashboardLayout role="SUPER_ADMIN">
      <div className="max-w-7xl mx-auto space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-black theme-text flex items-center gap-2">
              <ShieldCheck className="w-6 h-6 text-indigo-500" />
              <span>Camzy Internal Staff</span>
            </h1>
            <p className="text-xs theme-muted mt-1">
              Manage internal Camzy Jobs team members and their RBAC roles.
            </p>
          </div>
          <button
            type="button"
            onClick={openAddModal}
            className="px-4 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs shadow-sm flex items-center gap-1.5 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>Add Internal Staff</span>
          </button>
        </div>

        <div className="p-4 rounded-2xl border theme-border theme-surface flex items-center gap-3">
          <Search className="w-4 h-4 theme-muted" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && loadData()}
            placeholder="Search internal staff by name or email..."
            className="flex-1 bg-transparent text-xs theme-text outline-none"
          />
          <button
            type="button"
            onClick={loadData}
            className="px-3 py-1.5 rounded-lg bg-slate-900 dark:bg-indigo-600 text-white text-xs font-bold cursor-pointer"
          >
            Search
          </button>
        </div>

        <div className="rounded-2xl border theme-border theme-surface overflow-x-auto">
          {loading ? (
            <div className="py-12 text-center text-xs theme-muted">
              <Loader2 className="w-5 h-5 animate-spin mx-auto" />
            </div>
          ) : staff.length === 0 ? (
            <p className="py-12 text-center text-xs theme-muted">No internal staff found.</p>
          ) : (
            <table className="w-full text-xs text-left">
              <thead>
                <tr className="border-b theme-border theme-muted">
                  <th className="py-3 px-4">Name</th>
                  <th className="py-3 px-4">Email</th>
                  <th className="py-3 px-4">Mobile</th>
                  <th className="py-3 px-4">Internal Role (RBAC)</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {staff.map((u) => (
                  <tr key={u.id} className="border-b theme-border/60">
                    <td className="py-3 px-4 font-bold theme-text">{`${u.firstName || ''} ${u.lastName || ''}`.trim() || 'Admin'}</td>
                    <td className="py-3 px-4 theme-muted">{u.email}</td>
                    <td className="py-3 px-4 theme-muted">{u.phoneNumber || u.phone || '—'}</td>
                    <td className="py-3 px-4">
                      <span className="px-2.5 py-0.5 rounded-full bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 font-bold text-[11px]">
                        {u.internalRoleName || (u.internalRoleId ? (roleMap.get(u.internalRoleId) || 'Custom Role') : 'Root Super Admin')}
                      </span>
                    </td>
                    <td className="py-3 px-4 font-bold theme-text">{u.status || 'ACTIVE'}</td>
                    <td className="py-3 px-4 text-right space-x-2">
                      <button
                        type="button"
                        onClick={() => openEditModal(u)}
                        className="p-1.5 rounded-lg border theme-border text-indigo-600 dark:text-indigo-400 hover:bg-indigo-500/10 cursor-pointer"
                        title="Edit"
                      >
                        <Edit2 className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDelete(u)}
                        className="p-1.5 rounded-lg border theme-border text-rose-500 hover:bg-rose-500/10 cursor-pointer"
                        title="Delete"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>

        {modalOpen && (
          <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
            <form onSubmit={handleSave} autoComplete="off" className="w-full max-w-lg rounded-2xl border theme-border theme-surface p-6 space-y-4 shadow-xl">
              <div className="flex items-center justify-between">
                <h2 className="text-base font-black theme-text">
                  {editingUser ? 'Edit Internal Staff' : 'Add Camzy Internal Staff'}
                </h2>
                <button type="button" onClick={() => setModalOpen(false)} className="p-1 theme-muted hover:theme-text cursor-pointer">
                  <X className="w-4 h-4" />
                </button>
              </div>

              {errorMsg && <p className="text-xs font-bold text-rose-500">{errorMsg}</p>}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="text-[11px] font-bold theme-text block mb-1">First Name *</label>
                  <input required value={firstName} onChange={(e) => setFirstName(e.target.value)} className="w-full px-3 py-2 rounded-xl border theme-border bg-slate-50 dark:bg-slate-900/50 text-xs theme-text outline-none" />
                </div>
                <div>
                  <label className="text-[11px] font-bold theme-text block mb-1">Last Name *</label>
                  <input required value={lastName} onChange={(e) => setLastName(e.target.value)} className="w-full px-3 py-2 rounded-xl border theme-border bg-slate-50 dark:bg-slate-900/50 text-xs theme-text outline-none" />
                </div>
                <div>
                  <label className="text-[11px] font-bold theme-text block mb-1">Email *</label>
                  <input required type="email" disabled={Boolean(editingUser)} value={email} onChange={(e) => setEmail(e.target.value)} className="w-full px-3 py-2 rounded-xl border theme-border bg-slate-50 dark:bg-slate-900/50 text-xs theme-text outline-none disabled:opacity-60" />
                </div>
                <div>
                  <label className="text-[11px] font-bold theme-text block mb-1">Mobile No</label>
                  <input type="tel" name="staff_mobile" autoComplete="off" value={phoneNumber} onChange={(e) => setPhoneNumber(e.target.value)} placeholder="e.g. +919876543210" className="w-full px-3 py-2 rounded-xl border theme-border bg-slate-50 dark:bg-slate-900/50 text-xs theme-text outline-none" />
                </div>
                <div>
                  <label className="text-[11px] font-bold theme-text block mb-1">{editingUser ? 'New Password (optional)' : 'Password *'}</label>
                  <input type="password" name="staff_password" autoComplete="new-password" required={!editingUser} value={password} onChange={(e) => setPassword(e.target.value)} className="w-full px-3 py-2 rounded-xl border theme-border bg-slate-50 dark:bg-slate-900/50 text-xs theme-text outline-none" />
                </div>
                <div>
                  <label className="text-[11px] font-bold theme-text block mb-1">Camzy Internal Role (RBAC)</label>
                  <select value={internalRoleId} onChange={(e) => setInternalRoleId(e.target.value)} className="w-full px-3 py-2 rounded-xl border theme-border bg-slate-50 dark:bg-slate-900/50 text-xs theme-text outline-none">
                    <option value="">Root Super Admin (Full Access)</option>
                    {roles.map((r) => (
                      <option key={r.id} value={r.id}>{r.name}</option>
                    ))}
                  </select>
                </div>
                <div className="sm:col-span-2">
                  <label className="text-[11px] font-bold theme-text block mb-1">Account Status</label>
                  <select value={status} onChange={(e) => setStatus(e.target.value)} className="w-full px-3 py-2 rounded-xl border theme-border bg-slate-50 dark:bg-slate-900/50 text-xs theme-text outline-none">
                    <option value="ACTIVE">Active</option>
                    <option value="INACTIVE">Inactive</option>
                    <option value="SUSPENDED">Suspended</option>
                  </select>
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setModalOpen(false)} className="px-4 py-2 rounded-xl border theme-border text-xs font-bold theme-muted cursor-pointer">Cancel</button>
                <button type="submit" disabled={saving} className="px-5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold cursor-pointer disabled:opacity-50">
                  {saving ? 'Saving...' : editingUser ? 'Update Staff' : 'Create Staff'}
                </button>
              </div>
            </form>
          </div>
        )}
      </div>
    </DashboardLayout>
  );
}
