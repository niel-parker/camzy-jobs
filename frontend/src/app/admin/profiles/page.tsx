'use client';

import React, { useState, useEffect, Suspense } from 'react';
import { useSearchParams, useRouter } from 'next/navigation';
import Link from 'next/link';
import { DashboardLayout } from '../../../components/DashboardLayout';
import { useTheme } from '../../../context/ThemeContext';
import { AdminUserProfile, CompanyDirectoryItem, SubscriptionPackageItem } from '@job-portal/sdk';
import { 
  Users, UserCheck, ShieldCheck, Search, Plus, Download, Eye, 
  Building2, Mail, Phone, CheckCircle2, XCircle, Loader2, RefreshCw, X, AlertCircle, Activity, ArrowUpRight,
  Pencil, KeyRound, Copy, Check, EyeOff, Lock, Briefcase, MapPin, IndianRupee, Clock, Sparkles,
  ChevronLeft, ChevronRight, Trash2, PauseCircle, Upload, GraduationCap, Award, Languages, Globe
} from 'lucide-react';
import { ProfileResumeModal } from '../../../components/ProfileResumeModal';
import { SearchableSelect } from '../../../components/SearchableSelect';
import { AdminCandidateProfileFields } from '../../../components/AdminCandidateProfileFields';
import { stripCommas } from '../../../components/FormattedSalaryInput';
import { downloadResumeDirect } from '../../../utils/media';

function AdminUserProfilesContent() {
  const { sdk } = useTheme();
  const searchParams = useSearchParams();
  const router = useRouter();

  const currentTab = searchParams.get('tab') || 'candidates';
  const [activeTab, setActiveTab] = useState<'candidates' | 'employers' | 'admins'>(
    currentTab === 'employers' || currentTab === 'admins' ? currentTab : 'candidates'
  );

  useEffect(() => {
    const tabParam = searchParams.get('tab');
    if (tabParam === 'employers' || tabParam === 'admins' || tabParam === 'candidates') {
      setActiveTab(tabParam as any);
      setPage(1);
    }
  }, [searchParams]);

  const [profiles, setProfiles] = useState<AdminUserProfile[]>([]);
  const [companies, setCompanies] = useState<CompanyDirectoryItem[]>([]);
  const [plans, setPlans] = useState<SubscriptionPackageItem[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [page, setPage] = useState<number>(1);
  const PAGE_SIZE = 20;

  // Candidate Resume / Detail Preview Modal State
  const [previewCandidate, setPreviewCandidate] = useState<any>(null);
  const [loadingCandidateId, setLoadingCandidateId] = useState<string | null>(null);

  // Helper to resolve resume URLs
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

  const handleViewCandidate = async (candidateId: string) => {
    setLoadingCandidateId(candidateId);
    try {
      const data = await sdk.request<any>(`/candidates/${candidateId}`);
      setPreviewCandidate(data);
    } catch (err) {
      console.error('Failed to load candidate profile:', err);
    } finally {
      setLoadingCandidateId(null);
    }
  };

  const handleDownloadResume = async (cand: any) => {
    if (cand.resumeUrl && !cand.resumeUrl.includes('example.com')) {
      await downloadResumeDirect(cand.resumeUrl, `${cand.name || 'Candidate'}_Resume`);
    } else if (cand.candidateId) {
      await handleViewCandidate(cand.candidateId);
    }
  };

  const buildEmptyUserForm = (tab: 'candidates' | 'employers' | 'admins' = activeTab) => ({
    email: '',
    password: '',
    firstName: '',
    lastName: '',
    role: tab === 'employers' ? 'COMPANY_ADMIN' : tab === 'admins' ? 'SUPER_ADMIN' : 'CANDIDATE',
    status: 'ACTIVE',
    tenantId: '',
    phoneNumber: '',
    avatarUrl: '',
    isEmailVerified: true,
    isPhoneVerified: false,
    // Candidate full fields
    currentTitle: '',
    headline: '',
    experienceYears: '',
    noticePeriod: '',
    currentSalary: '',
    expectedSalary: '',
    preferredLocations: '',
    skillsList: [] as string[],
    summary: '',
    resumeUrl: '',
    visibility: 'PUBLIC' as 'PUBLIC' | 'ANONYMOUS' | 'PRIVATE',
    linkedin: '',
    github: '',
    website: '',
    experience: [] as Array<{ designation: string; companyName: string; startDate: string; endDate: string; isCurrentJob: boolean; rolesAndResponsibilities: string }>,
    education: [] as Array<{ degree: string; fieldOfStudy: string; institution: string; startYear: string; endYear: string; grade: string }>,
    certifications: [] as Array<{ title: string; issuingOrganization: string; issueDate: string }>,
    languages: [] as Array<{ language: string; proficiency: 'BASIC' | 'CONVERSATIONAL' | 'FLUENT' | 'NATIVE' }>,
    // Employer company creation mode
    companyMode: 'existing' as 'existing' | 'new',
    companyName: '',
    companyType: 'COMPANY' as 'COMPANY' | 'CONSULTANCY',
    companyIndustry: '',
    companyWebsite: '',
    companyGst: '',
    companyCin: '',
    companyTaxId: '',
    companyDescription: '',
    companyPlanCode: 'TRIAL',
  });

  // Add / Onboard User Modal State
  const [internalRoles, setInternalRoles] = useState<any[]>([]);
  const [selectedInternalRoleId, setSelectedInternalRoleId] = useState<string>('');
  const [isAddModalOpen, setIsAddModalOpen] = useState<boolean>(false);
  const [addingUser, setAddingUser] = useState<boolean>(false);
  const [addError, setAddError] = useState<string | null>(null);
  const [uploadingResumeAdd, setUploadingResumeAdd] = useState(false);
  const [uploadingAvatarAdd, setUploadingAvatarAdd] = useState(false);
  const [newUserForm, setNewUserForm] = useState(() => buildEmptyUserForm('candidates'));

  // Edit User Profile Modal State
  const [editingProfile, setEditingProfile] = useState<AdminUserProfile | null>(null);
  const [isEditModalOpen, setIsEditModalOpen] = useState<boolean>(false);
  const [savingEdit, setSavingEdit] = useState<boolean>(false);
  const [editError, setEditError] = useState<string | null>(null);
  const [editSuccess, setEditSuccess] = useState<string | null>(null);
  const [uploadingResumeEdit, setUploadingResumeEdit] = useState(false);
  const [uploadingAvatarEdit, setUploadingAvatarEdit] = useState(false);
  const [editForm, setEditForm] = useState({
    firstName: '',
    lastName: '',
    email: '',
    phoneNumber: '',
    avatarUrl: '',
    isEmailVerified: true,
    isPhoneVerified: false,
    status: 'ACTIVE',
    role: 'CANDIDATE',
    tenantId: '',
    password: '',
    currentTitle: '',
    headline: '',
    experienceYears: '',
    skillsList: [] as string[],
    noticePeriod: '',
    currentSalary: '',
    expectedSalary: '',
    preferredLocations: '',
    summary: '',
    resumeUrl: '',
    visibility: 'PUBLIC' as 'PUBLIC' | 'ANONYMOUS' | 'PRIVATE',
    linkedin: '',
    github: '',
    website: '',
    experience: [] as Array<{ designation: string; companyName: string; startDate: string; endDate: string; isCurrentJob: boolean; rolesAndResponsibilities: string }>,
    education: [] as Array<{ degree: string; fieldOfStudy: string; institution: string; startYear: string; endYear: string; grade: string }>,
    certifications: [] as Array<{ title: string; issuingOrganization: string; issueDate: string }>,
    languages: [] as Array<{ language: string; proficiency: 'BASIC' | 'CONVERSATIONAL' | 'FLUENT' | 'NATIVE' }>,
  });

  // Reset Password Modal State
  const [resetPasswordUser, setResetPasswordUser] = useState<AdminUserProfile | null>(null);
  const [isResetPasswordOpen, setIsResetPasswordOpen] = useState<boolean>(false);
  const [newPasswordInput, setNewPasswordInput] = useState<string>('');
  const [showPassword, setShowPassword] = useState<boolean>(false);
  const [copiedPassword, setCopiedPassword] = useState<boolean>(false);
  const [resettingPassword, setResettingPassword] = useState<boolean>(false);
  const [resetPasswordError, setResetPasswordError] = useState<string | null>(null);
  const [resetPasswordSuccess, setResetPasswordSuccess] = useState<string | null>(null);

  const loadProfiles = async () => {
    setLoading(true);
    try {
      let roleFilter: string | undefined = undefined;
      if (activeTab === 'candidates') roleFilter = 'CANDIDATE';
      else if (activeTab === 'employers') roleFilter = 'EMPLOYER';
      else if (activeTab === 'admins') roleFilter = 'SUPER_ADMIN';

      const [data, companiesList, planList, iRoles] = await Promise.all([
        sdk.getAdminProfiles(roleFilter, searchQuery || undefined),
        sdk.getAdminCompanies().catch(() => []),
        sdk.getPackages('PLAN').catch(() => []),
        sdk.request<any[]>('/admin/internal-roles').catch(() => []),
      ]);
      setProfiles(data);
      setCompanies(companiesList);
      setPlans(planList);
      setInternalRoles(Array.isArray(iRoles) ? iRoles : []);
    } catch (err: any) {
      console.error('Failed to load profiles:', err);
      setProfiles([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadProfiles();
  }, [activeTab, sdk]);

  const handleTabChange = (tab: 'candidates' | 'employers' | 'admins') => {
    setActiveTab(tab);
    setPage(1);
    router.push(`/admin/profiles?tab=${tab}`);
  };

  const handleSetStatus = async (userId: string, nextStatus: string) => {
    try {
      await sdk.updateAdminUserStatus(userId, nextStatus);
      setProfiles((prev) =>
        prev.map((p) => (p.id === userId ? { ...p, status: nextStatus } : p))
      );
    } catch (err: any) {
      alert(err.message || 'Failed to update user status');
    }
  };

  const handleToggleStatus = async (userId: string, currentStatus: string) => {
    const nextStatus = currentStatus === 'ACTIVE' ? 'SUSPENDED' : 'ACTIVE';
    await handleSetStatus(userId, nextStatus);
  };

  const handleDeleteUser = async (profile: AdminUserProfile) => {
    const label = profile.name || profile.email;
    if (!confirm(`Permanently delete "${label}" (${profile.email})? This cannot be undone.`)) {
      return;
    }
    try {
      await sdk.deleteAdminUser(profile.id);
      setProfiles((prev) => prev.filter((p) => p.id !== profile.id));
    } catch (err: any) {
      alert(err.message || 'Failed to delete user');
    }
  };

  const handleCreateUser = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newUserForm.email || !newUserForm.firstName) {
      setAddError('Email and First Name are required');
      return;
    }

    const isEmployerRole = ['COMPANY_ADMIN', 'RECRUITER', 'CONSULTANCY_ADMIN', 'AGENCY_AGENT'].includes(newUserForm.role);
    if (isEmployerRole && newUserForm.companyMode === 'existing' && !newUserForm.tenantId) {
      setAddError('Please select an existing company or switch to "Create New Company"');
      return;
    }
    if (isEmployerRole && newUserForm.companyMode === 'new' && !newUserForm.companyName.trim()) {
      setAddError('Company Name is required when provisioning a new company');
      return;
    }

    setAddingUser(true);
    setAddError(null);

    try {
      const payload: any = {
        email: newUserForm.email.trim(),
        password: newUserForm.password?.trim() || undefined,
        firstName: newUserForm.firstName.trim(),
        lastName: newUserForm.lastName.trim(),
        role: newUserForm.role,
        status: newUserForm.status,
        phoneNumber: newUserForm.phoneNumber.trim() || undefined,
        avatarUrl: newUserForm.avatarUrl.trim() || undefined,
        isEmailVerified: newUserForm.isEmailVerified,
        isPhoneVerified: newUserForm.isPhoneVerified,
      };

      if (isEmployerRole) {
        if (newUserForm.companyMode === 'new') {
          payload.newCompany = {
            name: newUserForm.companyName.trim(),
            type: newUserForm.companyType,
            industry: newUserForm.companyIndustry.trim() || undefined,
            website: newUserForm.companyWebsite.trim() || undefined,
            gstNumber: newUserForm.companyGst.trim() || undefined,
            cin: newUserForm.companyCin.trim() || undefined,
            taxId: newUserForm.companyTaxId.trim() || undefined,
            description: newUserForm.companyDescription.trim() || undefined,
            planCode: newUserForm.companyPlanCode || 'TRIAL',
          };
        } else {
          payload.tenantId = newUserForm.tenantId || undefined;
        }
      }

      if (newUserForm.role === 'CANDIDATE') {
        payload.currentTitle = newUserForm.currentTitle.trim() || undefined;
        payload.headline = newUserForm.headline.trim() || undefined;
        payload.experienceYears = newUserForm.experienceYears ? Number(newUserForm.experienceYears) : 0;
        payload.noticePeriod = newUserForm.noticePeriod.trim() || undefined;
        payload.currentSalary = newUserForm.currentSalary ? Number(stripCommas(newUserForm.currentSalary)) : null;
        payload.expectedSalary = newUserForm.expectedSalary ? Number(stripCommas(newUserForm.expectedSalary)) : null;
        payload.preferredLocations = newUserForm.preferredLocations
          ? newUserForm.preferredLocations.split(',').map((s) => s.trim()).filter(Boolean)
          : [];
        payload.skills = newUserForm.skillsList;
        payload.summary = newUserForm.summary.trim() || undefined;
        payload.resumeUrl = newUserForm.resumeUrl.trim() || undefined;
        payload.visibility = newUserForm.visibility;
        payload.socialLinks = {
          linkedin: newUserForm.linkedin.trim() || undefined,
          github: newUserForm.github.trim() || undefined,
          website: newUserForm.website.trim() || undefined,
        };
        payload.experience = newUserForm.experience.filter((x) => x.designation.trim() || x.companyName.trim());
        payload.education = newUserForm.education.filter((x) => x.degree.trim() || x.institution.trim());
        payload.certifications = newUserForm.certifications.filter((x) => x.title.trim() || x.issuingOrganization.trim());
        payload.languages = newUserForm.languages.filter((x) => x.language.trim());
      }

      const createdUser: any = await sdk.createAdminUser(payload);
      if (activeTab === 'admins' && selectedInternalRoleId && createdUser?.id) {
        await sdk.request(`/admin/users/${createdUser.id}/internal-role`, {
          method: 'PATCH',
          body: JSON.stringify({ internalRoleId: selectedInternalRoleId }),
        });
      }

      setIsAddModalOpen(false);
      setSelectedInternalRoleId('');
      setNewUserForm(buildEmptyUserForm(activeTab));
      loadProfiles();
    } catch (err: any) {
      setAddError(err.message || 'Failed to create user');
    } finally {
      setAddingUser(false);
    }
  };

  // Open Edit Profile Modal
  const handleOpenEditModal = (p: AdminUserProfile) => {
    setEditingProfile(p);
    setEditForm({
      firstName: p.firstName || '',
      lastName: p.lastName || '',
      email: p.email || '',
      phoneNumber: p.phone || '',
      avatarUrl: p.avatarUrl || '',
      isEmailVerified: p.isEmailVerified ?? true,
      isPhoneVerified: p.isPhoneVerified ?? false,
      status: p.status || 'ACTIVE',
      role: p.role || (activeTab === 'candidates' ? 'CANDIDATE' : activeTab === 'employers' ? 'COMPANY_ADMIN' : 'SUPER_ADMIN'),
      tenantId: p.tenantId || '',
      password: '',
      currentTitle: p.currentTitle || '',
      headline: p.headline || '',
      experienceYears: p.experienceYears !== undefined && p.experienceYears !== null ? String(p.experienceYears) : '',
      skillsList: Array.isArray(p.skills) ? p.skills : [],
      noticePeriod: p.noticePeriod || '',
      currentSalary: p.currentSalary ? String(p.currentSalary) : '',
      expectedSalary: p.expectedSalary ? String(p.expectedSalary) : '',
      preferredLocations: Array.isArray(p.preferredLocations) ? p.preferredLocations.join(', ') : '',
      summary: p.summary || '',
      resumeUrl: p.resumeUrl || '',
      visibility: (p.visibility as any) || 'PUBLIC',
      linkedin: p.socialLinks?.linkedin || '',
      github: p.socialLinks?.github || '',
      website: p.socialLinks?.website || '',
      experience: Array.isArray(p.experience) ? p.experience : [],
      education: Array.isArray(p.education) ? p.education : [],
      certifications: Array.isArray(p.certifications) ? p.certifications : [],
      languages: Array.isArray(p.languages) ? p.languages : [],
    });
    setEditError(null);
    setEditSuccess(null);
    setIsEditModalOpen(true);
  };

  // Save Edit Profile
  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingProfile) return;
    if (!editForm.firstName.trim() || !editForm.email.trim()) {
      setEditError('First Name and Email are required');
      return;
    }

    setSavingEdit(true);
    setEditError(null);
    setEditSuccess(null);

    try {
      const payload: any = {
        firstName: editForm.firstName.trim(),
        lastName: editForm.lastName.trim(),
        email: editForm.email.trim(),
        phoneNumber: editForm.phoneNumber.trim() || null,
        avatarUrl: editForm.avatarUrl.trim() || null,
        isEmailVerified: editForm.isEmailVerified,
        isPhoneVerified: editForm.isPhoneVerified,
        status: editForm.status,
        role: editForm.role,
        tenantId: editForm.tenantId || null,
      };

      if (editForm.password && editForm.password.trim()) {
        if (editForm.password.trim().length < 6) {
          setEditError('Password must be at least 6 characters long');
          setSavingEdit(false);
          return;
        }
        payload.password = editForm.password.trim();
      }

      const isCandidate = activeTab === 'candidates' || editingProfile.role === 'CANDIDATE' || editForm.role === 'CANDIDATE';
      if (isCandidate) {
        payload.currentTitle = editForm.currentTitle.trim();
        payload.headline = editForm.headline.trim();
        payload.experienceYears = editForm.experienceYears ? Number(editForm.experienceYears) : 0;
        payload.noticePeriod = editForm.noticePeriod.trim();
        payload.currentSalary = editForm.currentSalary ? Number(stripCommas(editForm.currentSalary)) : null;
        payload.expectedSalary = editForm.expectedSalary ? Number(stripCommas(editForm.expectedSalary)) : null;
        payload.skills = editForm.skillsList;
        payload.preferredLocations = editForm.preferredLocations ? editForm.preferredLocations.split(',').map((s) => s.trim()).filter(Boolean) : [];
        payload.summary = editForm.summary.trim();
        payload.resumeUrl = editForm.resumeUrl.trim();
        payload.visibility = editForm.visibility;
        payload.socialLinks = {
          linkedin: editForm.linkedin.trim() || undefined,
          github: editForm.github.trim() || undefined,
          website: editForm.website.trim() || undefined,
        };
        payload.experience = editForm.experience.filter((x) => x.designation?.trim() || x.companyName?.trim());
        payload.education = editForm.education.filter((x) => x.degree?.trim() || x.institution?.trim());
        payload.certifications = editForm.certifications.filter((x) => x.title?.trim() || x.issuingOrganization?.trim());
        payload.languages = editForm.languages.filter((x) => x.language?.trim());
      }

      await sdk.updateAdminUserProfile(editingProfile.id, payload);
      setEditSuccess('Profile saved successfully!');

      // Update in local state
      setProfiles((prev) =>
        prev.map((p) => {
          if (p.id === editingProfile.id) {
            const selectedCompany = companies.find((c) => c.id === payload.tenantId);
            return {
              ...p,
              firstName: payload.firstName,
              lastName: payload.lastName,
              name: `${payload.firstName} ${payload.lastName}`.trim(),
              email: payload.email,
              phone: payload.phoneNumber,
              avatarUrl: payload.avatarUrl,
              isEmailVerified: payload.isEmailVerified,
              isPhoneVerified: payload.isPhoneVerified,
              status: payload.status,
              role: payload.role,
              tenantId: payload.tenantId,
              companyName: selectedCompany ? selectedCompany.name : p.companyName,
              currentTitle: payload.currentTitle !== undefined ? payload.currentTitle : p.currentTitle,
              headline: payload.headline !== undefined ? payload.headline : p.headline,
              experienceYears: payload.experienceYears !== undefined ? payload.experienceYears : p.experienceYears,
              skills: payload.skills !== undefined ? payload.skills : p.skills,
              noticePeriod: payload.noticePeriod !== undefined ? payload.noticePeriod : p.noticePeriod,
              currentSalary: payload.currentSalary !== undefined ? payload.currentSalary : p.currentSalary,
              expectedSalary: payload.expectedSalary !== undefined ? payload.expectedSalary : p.expectedSalary,
              preferredLocations: payload.preferredLocations !== undefined ? payload.preferredLocations : p.preferredLocations,
              summary: payload.summary !== undefined ? payload.summary : p.summary,
              resumeUrl: payload.resumeUrl !== undefined ? payload.resumeUrl : p.resumeUrl,
              visibility: payload.visibility !== undefined ? payload.visibility : p.visibility,
              socialLinks: payload.socialLinks !== undefined ? payload.socialLinks : p.socialLinks,
              experience: payload.experience !== undefined ? payload.experience : p.experience,
              education: payload.education !== undefined ? payload.education : p.education,
              certifications: payload.certifications !== undefined ? payload.certifications : p.certifications,
              languages: payload.languages !== undefined ? payload.languages : p.languages,
            };
          }
          return p;
        })
      );

      setTimeout(() => {
        setIsEditModalOpen(false);
        setEditingProfile(null);
        setEditSuccess(null);
      }, 1200);
    } catch (err: any) {
      setEditError(err.message || 'Failed to update profile');
    } finally {
      setSavingEdit(false);
    }
  };

  // Open Reset Password Modal
  const handleOpenResetPasswordModal = (p: AdminUserProfile) => {
    setResetPasswordUser(p);
    setNewPasswordInput('');
    setShowPassword(false);
    setCopiedPassword(false);
    setResetPasswordError(null);
    setResetPasswordSuccess(null);
    setIsResetPasswordOpen(true);
  };

  // Generate Strong Random Password
  const generateStrongPassword = () => {
    const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789!@#$%&*';
    let pass = 'Camzy!';
    for (let i = 0; i < 8; i++) {
      pass += chars.charAt(Math.floor(Math.random() * chars.length));
    }
    setNewPasswordInput(pass);
  };

  // Copy Password to Clipboard
  const handleCopyPassword = () => {
    if (!newPasswordInput) return;
    navigator.clipboard.writeText(newPasswordInput);
    setCopiedPassword(true);
    setTimeout(() => setCopiedPassword(false), 2000);
  };

  const handleUploadAvatar = async (file: File, target: 'add' | 'edit') => {
    if (target === 'add') setUploadingAvatarAdd(true);
    else setUploadingAvatarEdit(true);
    try {
      const res = await sdk.uploadAvatar(file);
      const uploadedUrl = res.fullUrl || res.url;
      if (target === 'add') setNewUserForm((prev) => ({ ...prev, avatarUrl: uploadedUrl }));
      else setEditForm((prev) => ({ ...prev, avatarUrl: uploadedUrl }));
    } catch (err: any) {
      const msg = err.message || 'File upload service failed';
      if (target === 'add') setAddError(msg);
      else setEditError(msg);
    } finally {
      if (target === 'add') setUploadingAvatarAdd(false);
      else setUploadingAvatarEdit(false);
    }
  };

  const handleUploadResume = async (file: File, target: 'add' | 'edit') => {
    if (target === 'add') setUploadingResumeAdd(true);
    else setUploadingResumeEdit(true);
    try {
      const res = await sdk.uploadResume(file);
      const uploadedUrl = res.fullUrl || res.url;
      if (target === 'add') setNewUserForm((prev) => ({ ...prev, resumeUrl: uploadedUrl }));
      else setEditForm((prev) => ({ ...prev, resumeUrl: uploadedUrl }));
    } catch (err: any) {
      const msg = err.message || 'File upload service failed';
      if (target === 'add') setAddError(msg);
      else setEditError(msg);
    } finally {
      if (target === 'add') setUploadingResumeAdd(false);
      else setUploadingResumeEdit(false);
    }
  };

  // Submit Password Reset
  const handleResetPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!resetPasswordUser) return;
    if (!newPasswordInput || newPasswordInput.trim().length < 6) {
      setResetPasswordError('Password must be at least 6 characters long');
      return;
    }

    setResettingPassword(true);
    setResetPasswordError(null);
    setResetPasswordSuccess(null);

    try {
      const res = await sdk.resetAdminUserPassword(resetPasswordUser.id, newPasswordInput.trim());
      setResetPasswordSuccess(res.message || `Password successfully reset for ${resetPasswordUser.email}`);
      setTimeout(() => {
        setIsResetPasswordOpen(false);
        setResetPasswordUser(null);
        setResetPasswordSuccess(null);
      }, 1600);
    } catch (err: any) {
      setResetPasswordError(err.message || 'Failed to reset password');
    } finally {
      setResettingPassword(false);
    }
  };

  const filteredProfiles = profiles.filter((p) =>
    (p.name && p.name.toLowerCase().includes(searchQuery.toLowerCase())) ||
    p.email.toLowerCase().includes(searchQuery.toLowerCase()) ||
    (p.companyName && p.companyName.toLowerCase().includes(searchQuery.toLowerCase())) ||
    (p.headline && p.headline.toLowerCase().includes(searchQuery.toLowerCase()))
  );

  return (
    <DashboardLayout role="SUPER_ADMIN">
      <div className="space-y-6">
        {/* Header */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <div className="flex items-center space-x-2">
              <span className="px-2.5 py-1 rounded-full text-[10px] font-black uppercase tracking-wider bg-indigo-500/10 text-indigo-500 border border-indigo-500/20">
                Super Admin Console
              </span>
              <span className="text-xs font-semibold theme-muted">
                {activeTab === 'employers'
                  ? 'Employer Users & Recruiters'
                  : activeTab === 'admins'
                  ? 'Camzy Internal Team'
                  : 'Candidates Onboarding & Database'}
              </span>
            </div>
            <h1 className="text-2xl font-black theme-text tracking-tight mt-1 flex items-center gap-2">
              {activeTab === 'employers' ? (
                <UserCheck className="w-6 h-6 text-indigo-500" />
              ) : activeTab === 'admins' ? (
                <ShieldCheck className="w-6 h-6 text-indigo-500" />
              ) : (
                <Users className="w-6 h-6 text-indigo-500" />
              )}
              <span>
                {activeTab === 'employers'
                  ? 'Employers Onboarding & Directory'
                  : activeTab === 'admins'
                  ? 'Camzy Internal Staff'
                  : 'Candidates Onboarding & Directory'}
              </span>
            </h1>
            <p className="text-xs theme-muted mt-1 max-w-2xl">
              {activeTab === 'employers'
                ? 'Onboard employers and company accounts with full organizational profiles, subscription plans, and complete account controls.'
                : activeTab === 'admins'
                ? 'Manage internal Super Admin accounts, status, and credentials.'
                : 'Onboard and manage complete candidate profiles including skills, salaries, resumes, work experience, education, and social links.'}
            </p>
          </div>

          <div className="flex items-center gap-2">
            <Link
              href="/admin/login-activity"
              className="px-3.5 py-2.5 rounded-xl border theme-border theme-text hover:bg-slate-100 dark:hover:bg-slate-800 font-bold text-xs flex items-center space-x-2 transition-all"
              title="View Authentication & Login Activity Audit Logs"
            >
              <Activity className="w-4 h-4 text-indigo-500" />
              <span>Login Activity</span>
            </Link>
            <button
              onClick={loadProfiles}
              className="p-2.5 rounded-xl border theme-border theme-text hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
              title="Refresh"
            >
              <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
            </button>
            <button
              onClick={() => {
                setNewUserForm(buildEmptyUserForm(activeTab));
                setIsAddModalOpen(true);
                setAddError(null);
              }}
              className="px-4 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-black text-xs shadow-md shadow-indigo-600/20 flex items-center space-x-2 transition-all cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>
                {activeTab === 'employers'
                  ? 'Onboard Employer'
                  : activeTab === 'admins'
                  ? 'Add Internal Staff'
                  : 'Onboard Candidate'}
              </span>
            </button>
          </div>
        </div>

        {/* Search Bar */}
        <div className="theme-surface border theme-border rounded-2xl p-4 shadow-sm flex flex-col sm:flex-row items-center justify-between gap-3">
          <div className="relative w-full sm:w-80">
            <Search className="w-4 h-4 absolute left-3 top-3 theme-muted" />
            <input
              type="text"
              placeholder={`Search ${activeTab} by name, email, or headline...`}
              value={searchQuery}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                setPage(1);
              }}
              className="w-full pl-9 pr-4 py-2 rounded-xl text-xs theme-surface border theme-border theme-text focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
            {searchQuery && (
              <button
                onClick={() => {
                  setSearchQuery('');
                  setPage(1);
                }}
                className="absolute right-3 top-2.5 theme-muted hover:theme-text"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>

          <div className="text-xs theme-muted font-medium">
            Showing <span className="font-bold theme-text">{filteredProfiles.length}</span> profiles
          </div>
        </div>

        {/* Profiles Table */}
        <div className="theme-surface border theme-border rounded-2xl shadow-sm overflow-hidden">
          <div className="overflow-x-auto">
            {loading ? (
              <div className="py-20 text-center space-y-3">
                <Loader2 className="w-8 h-8 animate-spin text-indigo-500 mx-auto" />
                <p className="text-xs font-semibold theme-muted">Loading user profiles...</p>
              </div>
            ) : filteredProfiles.length === 0 ? (
              <div className="py-16 text-center space-y-3">
                <div className="w-12 h-12 rounded-2xl bg-indigo-500/10 text-indigo-500 flex items-center justify-center mx-auto">
                  <Users className="w-6 h-6" />
                </div>
                <h4 className="text-sm font-bold theme-text">No users found</h4>
                <p className="text-xs theme-muted max-w-sm mx-auto">
                  No {activeTab} matched your criteria. You can add one using the button above.
                </p>
              </div>
            ) : (
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b theme-border bg-slate-50/50 dark:bg-slate-900/50 text-[10px] uppercase font-black tracking-wider theme-muted">
                    <th className="py-3 px-4">User & Contact</th>
                    <th className="py-3 px-4">Role / Permissions</th>
                    {activeTab === 'employers' && <th className="py-3 px-4">Associated Company</th>}
                    {activeTab === 'candidates' && <th className="py-3 px-4">Headline / Professional Focus</th>}
                    {activeTab === 'candidates' && <th className="py-3 px-4">Experience</th>}
                    <th className="py-3 px-4 text-center">Status</th>
                    <th className="py-3 px-4">Joined Date</th>
                    <th className="py-3 px-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y theme-border text-xs">
                  {filteredProfiles
                    .slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE)
                    .map((p) => (
                    <tr
                      key={p.id}
                      className="hover:bg-slate-50/80 dark:hover:bg-slate-900/40 transition-colors"
                    >
                      <td className="py-3.5 px-4">
                        <div className="flex items-center space-x-3">
                          <div className="w-8 h-8 rounded-full bg-indigo-100 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400 font-extrabold flex items-center justify-center text-xs flex-shrink-0">
                            {p.firstName ? p.firstName[0].toUpperCase() : 'U'}
                          </div>
                          <div>
                            <span className="font-extrabold theme-text block">{p.name}</span>
                            <div className="flex items-center gap-1 text-[11px] theme-muted">
                              <Mail className="w-3 h-3 text-slate-400" />
                              <span>{p.email}</span>
                            </div>
                            {p.phone && (
                              <div className="flex items-center gap-1 text-[11px] theme-muted">
                                <Phone className="w-3 h-3 text-slate-400" />
                                <span>{p.phone}</span>
                              </div>
                            )}
                          </div>
                        </div>
                      </td>

                      <td className="py-3.5 px-4">
                        <span className="inline-block px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider bg-slate-100 dark:bg-slate-800 theme-text border theme-border">
                          {p.role}
                        </span>
                      </td>

                      {activeTab === 'employers' && (
                        <td className="py-3.5 px-4">
                          <div className="flex items-center gap-1.5 font-bold theme-text">
                            <Building2 className="w-3.5 h-3.5 text-indigo-500" />
                            <span>{p.companyName || 'Unassigned'}</span>
                          </div>
                        </td>
                      )}

                      {activeTab === 'candidates' && (
                        <td className="py-3.5 px-4 max-w-xs truncate theme-muted">
                          <div className="font-semibold theme-text truncate">{p.currentTitle || p.headline || 'Active Candidate'}</div>
                          {p.headline && p.headline !== p.currentTitle && (
                            <div className="text-[11px] theme-muted truncate">{p.headline}</div>
                          )}
                        </td>
                      )}

                      {activeTab === 'candidates' && (
                        <td className="py-3.5 px-4 whitespace-nowrap">
                          <span className="inline-flex items-center px-2 py-0.5 rounded-md text-[11px] font-bold bg-indigo-50 dark:bg-indigo-950/40 text-indigo-600 dark:text-indigo-400 border border-indigo-500/20">
                            {p.experienceYears ? `${p.experienceYears} Years` : 'Fresher'}
                          </span>
                        </td>
                      )}

                      <td className="py-3.5 px-4 text-center">
                        <div className="inline-flex flex-col items-center gap-1">
                          <span
                            className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-black uppercase tracking-wider ${
                              p.status === 'ACTIVE'
                                ? 'bg-emerald-500/10 text-emerald-500 border border-emerald-500/20'
                                : p.status === 'INACTIVE'
                                ? 'bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/20'
                                : 'bg-rose-500/10 text-rose-500 border border-rose-500/20'
                            }`}
                          >
                            {p.status === 'ACTIVE' ? (
                              <>
                                <CheckCircle2 className="w-3 h-3" />
                                Active
                              </>
                            ) : p.status === 'INACTIVE' ? (
                              <>
                                <PauseCircle className="w-3 h-3" />
                                Deactivated
                              </>
                            ) : p.status === 'BANNED' ? (
                              <>
                                <XCircle className="w-3 h-3" />
                                Banned
                              </>
                            ) : (
                              <>
                                <XCircle className="w-3 h-3" />
                                Suspended
                              </>
                            )}
                          </span>
                          <select
                            aria-label={`Change status for ${p.name || p.email}`}
                            value={p.status || 'ACTIVE'}
                            onChange={(e) => handleSetStatus(p.id, e.target.value)}
                            className="text-[10px] font-bold px-2 py-0.5 rounded-md border theme-border theme-surface theme-text cursor-pointer focus:outline-none focus:ring-1 focus:ring-indigo-500"
                          >
                            <option value="ACTIVE">Activate</option>
                            <option value="INACTIVE">Deactivate</option>
                            <option value="SUSPENDED">Suspend</option>
                            <option value="BANNED">Ban</option>
                          </select>
                        </div>
                      </td>

                      <td className="py-3.5 px-4 font-mono text-[11px] theme-muted">
                        {p.createdAt ? new Date(p.createdAt).toLocaleDateString() : '—'}
                      </td>

                      <td className="py-3.5 px-4 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5 justify-end">
                          {/* Candidate Specific View / Download */}
                          {activeTab === 'candidates' && p.candidateId && (
                            <>
                              <button
                                type="button"
                                onClick={() => handleViewCandidate(p.candidateId!)}
                                disabled={loadingCandidateId === p.candidateId}
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border theme-border text-xs font-bold theme-text hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                                title="View full candidate profile & resume preview"
                              >
                                {loadingCandidateId === p.candidateId ? (
                                  <Loader2 className="w-3.5 h-3.5 animate-spin text-indigo-500" />
                                ) : (
                                  <Eye className="w-3.5 h-3.5 text-indigo-500" />
                                )}
                                <span>CV</span>
                              </button>

                              <button
                                type="button"
                                onClick={() => handleDownloadResume(p)}
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold transition-colors shadow-sm cursor-pointer"
                                title="Download resume file"
                              >
                                <Download className="w-3.5 h-3.5" />
                              </button>
                            </>
                          )}

                          {/* Universal Edit Profile Action */}
                          <button
                            type="button"
                            onClick={() => handleOpenEditModal(p)}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border theme-border text-xs font-bold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                            title={`Edit ${p.name || p.email} details`}
                          >
                            <Pencil className="w-3.5 h-3.5 text-amber-500" />
                            <span>Edit</span>
                          </button>

                          {/* Universal Reset Password Action */}
                          <button
                            type="button"
                            onClick={() => handleOpenResetPasswordModal(p)}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-amber-500/30 text-amber-600 dark:text-amber-400 hover:bg-amber-50 dark:hover:bg-amber-950/40 text-xs font-bold transition-colors cursor-pointer"
                            title={`Reset password for ${p.name || p.email}`}
                          >
                            <KeyRound className="w-3.5 h-3.5" />
                            <span>Reset Pass</span>
                          </button>

                          {/* Universal Delete User Action */}
                          <button
                            type="button"
                            onClick={() => handleDeleteUser(p)}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-rose-500/30 text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 text-xs font-bold transition-colors cursor-pointer"
                            title={`Delete ${p.name || p.email}`}
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                            <span>Delete</span>
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}

            {/* Profiles Table Pagination */}
            {filteredProfiles.length > PAGE_SIZE && (
              <div className="flex flex-col sm:flex-row items-center justify-between p-3.5 border-t theme-border bg-slate-50/50 dark:bg-slate-900/40 text-xs theme-muted gap-3">
                <span className="font-medium">
                  Showing {(page - 1) * PAGE_SIZE + 1} &ndash;{' '}
                  {Math.min(page * PAGE_SIZE, filteredProfiles.length)} of {filteredProfiles.length} profiles
                </span>
                <div className="flex items-center space-x-1.5">
                  <button
                    type="button"
                    onClick={() => setPage((p) => Math.max(1, p - 1))}
                    disabled={page <= 1}
                    className="p-1.5 rounded-lg border theme-border font-bold text-xs theme-text hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-30 disabled:cursor-not-allowed transition-colors"
                    title="Previous page"
                  >
                    <ChevronLeft className="w-4 h-4" />
                  </button>
                  <span className="font-bold text-xs theme-text px-2">
                    Page {page} of {Math.max(1, Math.ceil(filteredProfiles.length / PAGE_SIZE))}
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      setPage((p) =>
                        Math.min(Math.max(1, Math.ceil(filteredProfiles.length / PAGE_SIZE)), p + 1)
                      )
                    }
                    disabled={page >= Math.max(1, Math.ceil(filteredProfiles.length / PAGE_SIZE))}
                    className="p-1.5 rounded-lg border theme-border font-bold text-xs theme-text hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-30 disabled:cursor-not-allowed transition-colors"
                    title="Next page"
                  >
                    <ChevronRight className="w-4 h-4" />
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* ============================================================ */}
        {/* EDIT USER PROFILE MODAL (CANDIDATE, EMPLOYER, STAFF) */}
        {/* ============================================================ */}
        {isEditModalOpen && editingProfile && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 md:p-6 bg-slate-950/75 backdrop-blur-sm animate-fade-in overflow-y-auto">
            <div className="relative w-full max-w-3xl max-h-[90vh] my-auto flex flex-col theme-surface border theme-border rounded-2xl shadow-2xl overflow-hidden">
              {/* Modal Header */}
              <div className="flex-shrink-0 p-4 sm:p-5 border-b theme-border flex items-start justify-between gap-3 bg-slate-50/50 dark:bg-slate-900/50">
                <div className="flex items-center gap-2.5 min-w-0 flex-1">
                  <div className="p-2 rounded-xl bg-amber-500/10 text-amber-500 flex-shrink-0">
                    <Pencil className="w-4 h-4" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <h3 className="text-sm font-black theme-text truncate">
                      Edit Profile: {editingProfile.name || editingProfile.email}
                    </h3>
                    <p className="text-[10px] theme-muted truncate">
                      Role: <span className="font-bold">{editingProfile.role}</span> &bull; User ID: {editingProfile.id.slice(0, 8)}...
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setIsEditModalOpen(false)}
                  className="flex-shrink-0 p-1.5 rounded-xl theme-muted hover:theme-text hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                  aria-label="Close modal"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {/* Modal Body */}
              <form onSubmit={handleSaveEdit} className="flex flex-col flex-1 min-h-0 overflow-hidden">
                <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-4">
                {editError && (
                  <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/20 text-rose-500 text-xs font-semibold flex items-center gap-2">
                    <AlertCircle className="w-4 h-4 flex-shrink-0" />
                    <span>{editError}</span>
                  </div>
                )}

                {editSuccess && (
                  <div className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/20 text-emerald-500 text-xs font-semibold flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4 flex-shrink-0" />
                    <span>{editSuccess}</span>
                  </div>
                )}

                {/* Section 1: User Identity & Account Details */}
                <div className="space-y-3">
                  <h4 className="text-[11px] font-black uppercase tracking-wider text-indigo-500 flex items-center gap-1.5">
                    <UserCheck className="w-3.5 h-3.5" />
                    Account & Contact Details
                  </h4>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="space-y-1">
                      <label className="text-[11px] font-bold theme-text">
                        First Name <span className="text-rose-500">*</span>
                      </label>
                      <input
                        type="text"
                        required
                        value={editForm.firstName}
                        onChange={(e) => setEditForm({ ...editForm, firstName: e.target.value })}
                        className="w-full px-3 py-2 rounded-xl text-xs theme-surface border theme-border theme-text focus:outline-none focus:ring-2 focus:ring-indigo-500"
                      />
                    </div>

                    <div className="space-y-1">
                      <label className="text-[11px] font-bold theme-text">Last Name</label>
                      <input
                        type="text"
                        value={editForm.lastName}
                        onChange={(e) => setEditForm({ ...editForm, lastName: e.target.value })}
                        className="w-full px-3 py-2 rounded-xl text-xs theme-surface border theme-border theme-text focus:outline-none focus:ring-2 focus:ring-indigo-500"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="space-y-1">
                      <label className="text-[11px] font-bold theme-text">
                        Email Address <span className="text-rose-500">*</span>
                      </label>
                      <input
                        type="email"
                        required
                        value={editForm.email}
                        onChange={(e) => setEditForm({ ...editForm, email: e.target.value })}
                        className="w-full px-3 py-2 rounded-xl text-xs theme-surface border theme-border theme-text focus:outline-none focus:ring-2 focus:ring-indigo-500"
                      />
                    </div>

                    <div className="space-y-1">
                      <label className="text-[11px] font-bold theme-text">Phone Number</label>
                      <input
                        type="tel"
                        placeholder="+91 98765 43210"
                        value={editForm.phoneNumber}
                        onChange={(e) => setEditForm({ ...editForm, phoneNumber: e.target.value })}
                        className="w-full px-3 py-2 rounded-xl text-xs theme-surface border theme-border theme-text focus:outline-none focus:ring-2 focus:ring-indigo-500"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="space-y-1">
                      <label className="text-[11px] font-bold theme-text">Account Status</label>
                      <select
                        value={editForm.status}
                        onChange={(e) => setEditForm({ ...editForm, status: e.target.value })}
                        className="w-full px-3 py-2 rounded-xl text-xs theme-surface border theme-border theme-text focus:outline-none focus:ring-2 focus:ring-indigo-500"
                      >
                        <option value="ACTIVE">ACTIVE (Full Access)</option>
                        <option value="INACTIVE">DEACTIVATED (Inactive)</option>
                        <option value="SUSPENDED">SUSPENDED (Temporarily Blocked)</option>
                        <option value="BANNED">BANNED (Permanently Blocked)</option>
                      </select>
                    </div>

                    <div className="space-y-1">
                      <label className="text-[11px] font-bold theme-text">System Role</label>
                      <select
                        value={editForm.role}
                        onChange={(e) => setEditForm({ ...editForm, role: e.target.value })}
                        className="w-full px-3 py-2 rounded-xl text-xs theme-surface border theme-border theme-text focus:outline-none focus:ring-2 focus:ring-indigo-500"
                      >
                        <option value="CANDIDATE">Candidate (Job Seeker)</option>
                        <option value="COMPANY_ADMIN">Company Admin (Employer Owner)</option>
                        <option value="RECRUITER">Recruiter (Team Member)</option>
                        <option value="CONSULTANCY_ADMIN">Consultancy Admin</option>
                        <option value="AGENCY_AGENT">Agency Agent</option>
                        <option value="SUPER_ADMIN">Super Admin (Camzy Internal Staff)</option>
                      </select>
                    </div>
                  </div>

                  {/* Avatar Upload & Verification Flags */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                    <div className="space-y-1">
                      <label className="text-[11px] font-bold theme-text">Profile Avatar URL (S3 or URL)</label>
                      <div className="flex gap-2">
                        <input
                          type="text"
                          placeholder="https://... or upload image"
                          value={editForm.avatarUrl}
                          onChange={(e) => setEditForm({ ...editForm, avatarUrl: e.target.value })}
                          className="flex-1 px-3 py-2 rounded-xl text-xs theme-surface border theme-border theme-text focus:outline-none focus:ring-2 focus:ring-indigo-500"
                        />
                        <label className="px-3 py-2 rounded-xl border theme-border hover:bg-indigo-500/10 hover:text-indigo-500 theme-text text-xs font-bold flex items-center gap-1 cursor-pointer whitespace-nowrap">
                          {uploadingAvatarEdit ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Upload className="w-3.5 h-3.5" />}
                          <span>Upload</span>
                          <input
                            type="file"
                            accept="image/*"
                            className="hidden"
                            onChange={async (e) => {
                              const file = e.target.files?.[0];
                              if (file) {
                                await handleUploadAvatar(file, 'edit');
                                e.target.value = '';
                              }
                            }}
                          />
                        </label>
                      </div>
                    </div>

                    <div className="flex items-end gap-4 pb-1.5">
                      <label className="flex items-center gap-2 text-xs font-bold theme-text cursor-pointer">
                        <input
                          type="checkbox"
                          checked={editForm.isEmailVerified}
                          onChange={(e) => setEditForm({ ...editForm, isEmailVerified: e.target.checked })}
                          className="rounded border-slate-400"
                        />
                        Email Verified
                      </label>
                      <label className="flex items-center gap-2 text-xs font-bold theme-text cursor-pointer">
                        <input
                          type="checkbox"
                          checked={editForm.isPhoneVerified}
                          onChange={(e) => setEditForm({ ...editForm, isPhoneVerified: e.target.checked })}
                          className="rounded border-slate-400"
                        />
                        Phone Verified
                      </label>
                    </div>
                  </div>

                  {/* Company Association (For Employers) */}
                  {['COMPANY_ADMIN', 'RECRUITER', 'CONSULTANCY_ADMIN', 'AGENCY_AGENT'].includes(editForm.role) && (
                    <div className="space-y-1 pt-1">
                      <label className="text-[11px] font-bold theme-text flex items-center gap-1">
                        <Building2 className="w-3.5 h-3.5 text-indigo-500" />
                        <span>Assigned Company / Tenant</span>
                      </label>
                      <SearchableSelect
                        value={editForm.tenantId}
                        onChange={(val) => setEditForm({ ...editForm, tenantId: val })}
                        placeholder="-- Choose Company / Tenant --"
                        searchPlaceholder="Search company..."
                        clearable
                        icon={<Building2 className="w-3.5 h-3.5" />}
                        options={[
                          { value: '', label: '-- No Company Assigned --' },
                          ...companies.map((c) => ({
                            value: c.id,
                            label: c.name,
                            sublabel: `${c.planName || 'Plan'} • ${c.activeJobs || 0} active jobs`,
                          })),
                        ]}
                      />
                    </div>
                  )}
                </div>

                {/* Section 2: Candidate Professional Details (Shown if Candidate) */}
                {editForm.role === 'CANDIDATE' && (
                  <AdminCandidateProfileFields
                    form={editForm}
                    setForm={setEditForm}
                    uploadingResume={uploadingResumeEdit}
                    onUploadResume={(file) => handleUploadResume(file, 'edit')}
                  />
                )}

                {/* Section 3: Optional Password Reset during Edit */}
                <div className="space-y-2 pt-3 border-t theme-border">
                  <h4 className="text-[11px] font-black uppercase tracking-wider text-indigo-500 flex items-center gap-1.5">
                    <Lock className="w-3.5 h-3.5" />
                    Security & Password Update (Optional)
                  </h4>
                  <p className="text-[10px] theme-muted">
                    Leave blank to preserve current credentials, or enter a new password to reset it now.
                  </p>
                  <input
                    type="password"
                    placeholder="Enter new password (min 6 characters) or leave blank"
                    value={editForm.password}
                    onChange={(e) => setEditForm({ ...editForm, password: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl text-xs theme-surface border theme-border theme-text focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                </div>
                </div>

                {/* Modal Footer */}
                <div className="flex-shrink-0 p-4 sm:p-5 border-t theme-border flex items-center justify-end space-x-2 bg-slate-50/50 dark:bg-slate-900/50">
                  <button
                    type="button"
                    onClick={() => setIsEditModalOpen(false)}
                    className="px-4 py-2 rounded-xl border theme-border theme-text font-bold text-xs hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={savingEdit}
                    className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-black text-xs shadow-md shadow-indigo-600/20 transition-all flex items-center gap-1.5 cursor-pointer"
                  >
                    {savingEdit && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                    <span>Save Changes</span>
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* ============================================================ */}
        {/* DEDICATED RESET PASSWORD MODAL (ALL ROLES) */}
        {/* ============================================================ */}
        {isResetPasswordOpen && resetPasswordUser && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 md:p-6 bg-slate-950/75 backdrop-blur-sm animate-fade-in overflow-y-auto">
            <div className="relative w-full max-w-md max-h-[90vh] my-auto flex flex-col theme-surface border theme-border rounded-2xl shadow-2xl overflow-hidden">
              {/* Header */}
              <div className="flex-shrink-0 p-4 sm:p-5 border-b theme-border flex items-start justify-between gap-3 bg-rose-500/5">
                <div className="flex items-center gap-2.5 min-w-0 flex-1">
                  <div className="p-2 rounded-xl bg-rose-500/10 text-rose-600 dark:text-rose-400 flex-shrink-0">
                    <KeyRound className="w-4 h-4" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <h3 className="text-sm font-black theme-text truncate">Reset Password</h3>
                    <p className="text-[10px] theme-muted truncate">Admin credential override & security reset</p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setIsResetPasswordOpen(false)}
                  className="flex-shrink-0 p-1.5 rounded-xl theme-muted hover:theme-text hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                  aria-label="Close modal"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {/* Body */}
              <form onSubmit={handleResetPassword} className="flex flex-col flex-1 min-h-0 overflow-hidden">
                <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-4">
                {/* Target User Summary Card */}
                <div className="p-3.5 rounded-xl border theme-border bg-slate-50/50 dark:bg-slate-900/40 flex items-center space-x-3">
                  <div className="w-9 h-9 rounded-full bg-indigo-100 dark:bg-indigo-950 text-indigo-600 dark:text-indigo-400 font-black flex items-center justify-center text-xs flex-shrink-0">
                    {resetPasswordUser.firstName ? resetPasswordUser.firstName[0].toUpperCase() : 'U'}
                  </div>
                  <div className="min-w-0 flex-1">
                    <h4 className="text-xs font-black theme-text truncate">{resetPasswordUser.name}</h4>
                    <p className="text-[11px] theme-muted truncate">{resetPasswordUser.email}</p>
                  </div>
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider bg-slate-200 dark:bg-slate-800 theme-text">
                    {resetPasswordUser.role}
                  </span>
                </div>

                {resetPasswordError && (
                  <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/20 text-rose-500 text-xs font-semibold flex items-center gap-2">
                    <AlertCircle className="w-4 h-4 flex-shrink-0" />
                    <span>{resetPasswordError}</span>
                  </div>
                )}

                {resetPasswordSuccess && (
                  <div className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/20 text-emerald-500 text-xs font-semibold flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4 flex-shrink-0" />
                    <span>{resetPasswordSuccess}</span>
                  </div>
                )}

                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <label className="text-[11px] font-black uppercase tracking-wider theme-text">
                      New Security Password <span className="text-rose-500">*</span>
                    </label>
                    <button
                      type="button"
                      onClick={generateStrongPassword}
                      className="text-[11px] font-bold text-indigo-600 dark:text-indigo-400 hover:underline flex items-center gap-1 cursor-pointer"
                    >
                      <Sparkles className="w-3 h-3" />
                      <span>Generate Strong</span>
                    </button>
                  </div>

                  <div className="relative">
                    <input
                      type={showPassword ? 'text' : 'password'}
                      required
                      placeholder="Minimum 6 characters"
                      value={newPasswordInput}
                      onChange={(e) => setNewPasswordInput(e.target.value)}
                      className="w-full pl-3 pr-20 py-2.5 rounded-xl text-xs font-mono theme-surface border theme-border theme-text focus:outline-none focus:ring-2 focus:ring-rose-500"
                    />
                    <div className="absolute right-2 top-2 flex items-center space-x-1">
                      {newPasswordInput && (
                        <button
                          type="button"
                          onClick={handleCopyPassword}
                          className="p-1 rounded-md text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                          title="Copy password to clipboard"
                        >
                          {copiedPassword ? (
                            <Check className="w-3.5 h-3.5 text-emerald-500" />
                          ) : (
                            <Copy className="w-3.5 h-3.5" />
                          )}
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => setShowPassword(!showPassword)}
                        className="p-1 rounded-md text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                        title={showPassword ? 'Hide password' : 'Show password'}
                      >
                        {showPassword ? (
                          <EyeOff className="w-3.5 h-3.5" />
                        ) : (
                          <Eye className="w-3.5 h-3.5" />
                        )}
                      </button>
                    </div>
                  </div>
                  {copiedPassword && (
                    <p className="text-[10px] text-emerald-500 font-bold flex items-center gap-1">
                      <Check className="w-3 h-3" /> Copied password to clipboard!
                    </p>
                  )}
                </div>

                <div className="p-3 rounded-xl bg-amber-500/10 border border-amber-500/20 text-amber-600 dark:text-amber-400 text-[11px] leading-relaxed">
                  <strong>Notice:</strong> This immediately updates the user's encrypted credentials in the database. Provide the user with the new password so they can log in.
                </div>
                </div>

                {/* Footer */}
                <div className="flex-shrink-0 p-4 sm:p-5 border-t theme-border flex items-center justify-end space-x-2 bg-slate-50/50 dark:bg-slate-900/50">
                  <button
                    type="button"
                    onClick={() => setIsResetPasswordOpen(false)}
                    className="px-4 py-2 rounded-xl border theme-border theme-text font-bold text-xs hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={resettingPassword}
                    className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-black text-xs shadow-md shadow-rose-600/20 transition-all flex items-center gap-1.5 cursor-pointer"
                  >
                    {resettingPassword && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                    <span>Reset Password</span>
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* ============================================================ */}
        {/* ADD NEW USER MODAL */}
        {/* ============================================================ */}
        {isAddModalOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 md:p-6 bg-slate-950/75 backdrop-blur-sm animate-fade-in overflow-y-auto">
            <div className="relative w-full max-w-3xl max-h-[90vh] my-auto flex flex-col theme-surface border theme-border rounded-2xl shadow-2xl overflow-hidden">
              <div className="flex-shrink-0 p-4 sm:p-5 border-b theme-border flex items-start justify-between gap-3 bg-slate-50/50 dark:bg-slate-900/50">
                <div className="min-w-0 flex-1">
                  <h3 className="text-sm font-black theme-text truncate">
                    {newUserForm.role === 'CANDIDATE'
                      ? 'Onboard Complete Candidate Profile'
                      : ['COMPANY_ADMIN', 'RECRUITER', 'CONSULTANCY_ADMIN', 'AGENCY_AGENT'].includes(newUserForm.role)
                        ? 'Onboard Employer & Company Account'
                        : 'Onboard New Account'}
                  </h3>
                  <p className="text-[10px] theme-muted truncate">
                    Complete onboarding with verification controls, company provisioning, and full profile fields
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setIsAddModalOpen(false)}
                  className="flex-shrink-0 p-1.5 rounded-xl theme-muted hover:theme-text hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                  aria-label="Close modal"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <form onSubmit={handleCreateUser} className="flex flex-col flex-1 min-h-0 overflow-hidden">
                <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-4">
                  {addError && (
                    <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/20 text-rose-500 text-xs font-semibold flex items-center gap-2">
                      <AlertCircle className="w-4 h-4 flex-shrink-0" />
                      <span>{addError}</span>
                    </div>
                  )}

                  {/* Section 1: Identity & Account Access */}
                  <div className="space-y-3">
                    <h4 className="text-[11px] font-black uppercase tracking-wider text-indigo-500 flex items-center gap-1.5">
                      <UserCheck className="w-3.5 h-3.5" />
                      Account Identity & Access
                    </h4>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div className="space-y-1">
                        <label className="text-[11px] font-bold theme-text">
                          First Name <span className="text-rose-500">*</span>
                        </label>
                        <input
                          type="text"
                          required
                          placeholder="Jane"
                          value={newUserForm.firstName}
                          onChange={(e) => setNewUserForm({ ...newUserForm, firstName: e.target.value })}
                          className="w-full px-3 py-2 rounded-xl text-xs theme-surface border theme-border theme-text focus:outline-none focus:ring-2 focus:ring-indigo-500"
                        />
                      </div>

                      <div className="space-y-1">
                        <label className="text-[11px] font-bold theme-text">Last Name</label>
                        <input
                          type="text"
                          placeholder="Doe"
                          value={newUserForm.lastName}
                          onChange={(e) => setNewUserForm({ ...newUserForm, lastName: e.target.value })}
                          className="w-full px-3 py-2 rounded-xl text-xs theme-surface border theme-border theme-text focus:outline-none focus:ring-2 focus:ring-indigo-500"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div className="space-y-1">
                        <label className="text-[11px] font-bold theme-text">
                          Email Address <span className="text-rose-500">*</span>
                        </label>
                        <input
                          type="email"
                          required
                          placeholder="jane.doe@example.com"
                          value={newUserForm.email}
                          onChange={(e) => setNewUserForm({ ...newUserForm, email: e.target.value })}
                          className="w-full px-3 py-2 rounded-xl text-xs theme-surface border theme-border theme-text focus:outline-none focus:ring-2 focus:ring-indigo-500"
                        />
                      </div>

                      <div className="space-y-1">
                        <label className="text-[11px] font-bold theme-text">Phone Number</label>
                        <input
                          type="tel"
                          placeholder="+91 98765 43210"
                          value={newUserForm.phoneNumber}
                          onChange={(e) => setNewUserForm({ ...newUserForm, phoneNumber: e.target.value })}
                          className="w-full px-3 py-2 rounded-xl text-xs theme-surface border theme-border theme-text focus:outline-none focus:ring-2 focus:ring-indigo-500"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      <div className="space-y-1">
                        <label className="text-[11px] font-bold theme-text">
                          {activeTab === 'admins' ? 'Camzy Internal Role (RBAC)' : 'Role'} <span className="text-rose-500">*</span>
                        </label>
                        {activeTab === 'admins' ? (
                          <select
                            value={selectedInternalRoleId}
                            onChange={(e) => {
                              setSelectedInternalRoleId(e.target.value);
                              setNewUserForm({ ...newUserForm, role: 'SUPER_ADMIN' });
                            }}
                            className="w-full px-3 py-2 rounded-xl text-xs theme-surface border theme-border theme-text focus:outline-none focus:ring-2 focus:ring-indigo-500"
                          >
                            <option value="">Root Super Admin (Full Access)</option>
                            {internalRoles.map((r) => (
                              <option key={r.id} value={r.id}>{r.name}</option>
                            ))}
                          </select>
                        ) : (
                          <select
                            value={newUserForm.role}
                            onChange={(e) => setNewUserForm({ ...newUserForm, role: e.target.value })}
                            className="w-full px-3 py-2 rounded-xl text-xs theme-surface border theme-border theme-text focus:outline-none focus:ring-2 focus:ring-indigo-500"
                          >
                            <option value="CANDIDATE">Candidate (Job Seeker)</option>
                            <option value="COMPANY_ADMIN">Company Admin (Employer Owner)</option>
                            <option value="RECRUITER">Recruiter (Team Member)</option>
                            <option value="CONSULTANCY_ADMIN">Consultancy Admin</option>
                            <option value="AGENCY_AGENT">Agency Agent</option>
                          </select>
                        )}
                      </div>

                      <div className="space-y-1">
                        <label className="text-[11px] font-bold theme-text">Account Status</label>
                        <select
                          value={newUserForm.status}
                          onChange={(e) => setNewUserForm({ ...newUserForm, status: e.target.value })}
                          className="w-full px-3 py-2 rounded-xl text-xs theme-surface border theme-border theme-text focus:outline-none focus:ring-2 focus:ring-indigo-500"
                        >
                          <option value="ACTIVE">ACTIVE</option>
                          <option value="INACTIVE">INACTIVE</option>
                          <option value="SUSPENDED">SUSPENDED</option>
                        </select>
                      </div>

                      <div className="space-y-1">
                        <label className="text-[11px] font-bold theme-text">Initial Password</label>
                        <div className="flex gap-1.5">
                          <input
                            type="text"
                            placeholder="Auto if blank"
                            value={newUserForm.password}
                            onChange={(e) => setNewUserForm({ ...newUserForm, password: e.target.value })}
                            className="flex-1 min-w-0 px-3 py-2 rounded-xl text-xs theme-surface border theme-border theme-text focus:outline-none focus:ring-2 focus:ring-indigo-500"
                          />
                          <button
                            type="button"
                            onClick={() => {
                              const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789!@#$%&*';
                              let pass = 'Camzy!';
                              for (let i = 0; i < 8; i++) {
                                pass += chars.charAt(Math.floor(Math.random() * chars.length));
                              }
                              setNewUserForm({ ...newUserForm, password: pass });
                            }}
                            className="px-2.5 py-2 rounded-xl border theme-border hover:bg-indigo-500/10 text-indigo-500 text-[10px] font-bold whitespace-nowrap cursor-pointer"
                            title="Generate strong password"
                          >
                            Generate
                          </button>
                        </div>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                      <div className="space-y-1">
                        <label className="text-[11px] font-bold theme-text">Profile Avatar (S3 or URL)</label>
                        <div className="flex gap-2">
                          <input
                            type="text"
                            placeholder="https://... or upload picture"
                            value={newUserForm.avatarUrl}
                            onChange={(e) => setNewUserForm({ ...newUserForm, avatarUrl: e.target.value })}
                            className="flex-1 px-3 py-2 rounded-xl text-xs theme-surface border theme-border theme-text focus:outline-none focus:ring-2 focus:ring-indigo-500"
                          />
                          <label className="px-3 py-2 rounded-xl border theme-border hover:bg-indigo-500/10 hover:text-indigo-500 theme-text text-xs font-bold flex items-center gap-1 cursor-pointer whitespace-nowrap">
                            {uploadingAvatarAdd ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Upload className="w-3.5 h-3.5" />}
                            <span>Upload</span>
                            <input
                              type="file"
                              accept="image/*"
                              className="hidden"
                              onChange={async (e) => {
                                const file = e.target.files?.[0];
                                if (file) {
                                  await handleUploadAvatar(file, 'add');
                                  e.target.value = '';
                                }
                              }}
                            />
                          </label>
                        </div>
                      </div>

                      <div className="flex items-end gap-4 pb-1.5">
                        <label className="flex items-center gap-2 text-xs font-bold theme-text cursor-pointer">
                          <input
                            type="checkbox"
                            checked={newUserForm.isEmailVerified}
                            onChange={(e) => setNewUserForm({ ...newUserForm, isEmailVerified: e.target.checked })}
                            className="rounded border-slate-400"
                          />
                          Email Verified
                        </label>
                        <label className="flex items-center gap-2 text-xs font-bold theme-text cursor-pointer">
                          <input
                            type="checkbox"
                            checked={newUserForm.isPhoneVerified}
                            onChange={(e) => setNewUserForm({ ...newUserForm, isPhoneVerified: e.target.checked })}
                            className="rounded border-slate-400"
                          />
                          Phone Verified
                        </label>
                      </div>
                    </div>
                  </div>

                  {/* Section 2: Employer Company Assignment OR Inline Creation */}
                  {['COMPANY_ADMIN', 'RECRUITER', 'CONSULTANCY_ADMIN', 'AGENCY_AGENT'].includes(newUserForm.role) && (
                    <div className="space-y-3 pt-3 border-t theme-border">
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                        <h4 className="text-[11px] font-black uppercase tracking-wider text-indigo-500 flex items-center gap-1.5">
                          <Building2 className="w-3.5 h-3.5" />
                          Company / Organization Onboarding
                        </h4>
                        <div className="flex p-0.5 rounded-xl bg-slate-100 dark:bg-slate-800/80 border theme-border w-fit">
                          <button
                            type="button"
                            onClick={() => setNewUserForm({ ...newUserForm, companyMode: 'existing' })}
                            className={`px-3 py-1 rounded-lg text-[11px] font-bold transition-all cursor-pointer ${
                              newUserForm.companyMode === 'existing'
                                ? 'bg-indigo-600 text-white shadow'
                                : 'theme-muted hover:theme-text'
                            }`}
                          >
                            Existing Company
                          </button>
                          <button
                            type="button"
                            onClick={() => setNewUserForm({ ...newUserForm, companyMode: 'new' })}
                            className={`px-3 py-1 rounded-lg text-[11px] font-bold transition-all cursor-pointer ${
                              newUserForm.companyMode === 'new'
                                ? 'bg-indigo-600 text-white shadow'
                                : 'theme-muted hover:theme-text'
                            }`}
                          >
                            Create New Company
                          </button>
                        </div>
                      </div>

                      {newUserForm.companyMode === 'existing' ? (
                        <div className="space-y-1">
                          <label className="text-[11px] font-bold theme-text">
                            Assign Existing Company <span className="text-rose-500">*</span>
                          </label>
                          <SearchableSelect
                            value={newUserForm.tenantId}
                            onChange={(val) => setNewUserForm({ ...newUserForm, tenantId: val })}
                            placeholder="-- Choose Company --"
                            searchPlaceholder="Search company..."
                            icon={<Building2 className="w-3.5 h-3.5" />}
                            options={companies.map((c) => ({
                              value: c.id,
                              label: c.name,
                              sublabel: `${c.planName || 'Plan'} • ${c.activeJobs || 0} active jobs`,
                            }))}
                          />
                        </div>
                      ) : (
                        <div className="p-3.5 rounded-2xl border theme-border bg-slate-50/50 dark:bg-slate-900/40 space-y-3">
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                            <div className="space-y-1">
                              <label className="text-[11px] font-bold theme-text">
                                Company Name <span className="text-rose-500">*</span>
                              </label>
                              <input
                                type="text"
                                placeholder="e.g. Acme Innovations Pvt Ltd"
                                value={newUserForm.companyName}
                                onChange={(e) => setNewUserForm({ ...newUserForm, companyName: e.target.value })}
                                className="w-full px-3 py-2 rounded-xl text-xs theme-surface border theme-border theme-text focus:outline-none focus:ring-2 focus:ring-indigo-500"
                              />
                            </div>
                            <div className="space-y-1">
                              <label className="text-[11px] font-bold theme-text">Organization Type</label>
                              <select
                                value={newUserForm.companyType}
                                onChange={(e) => setNewUserForm({ ...newUserForm, companyType: e.target.value as any })}
                                className="w-full px-3 py-2 rounded-xl text-xs theme-surface border theme-border theme-text focus:outline-none focus:ring-2 focus:ring-indigo-500"
                              >
                                <option value="COMPANY">Direct Company / Employer</option>
                                <option value="CONSULTANCY">Recruitment Consultancy / Agency</option>
                              </select>
                            </div>
                          </div>

                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                            <div className="space-y-1">
                              <label className="text-[11px] font-bold theme-text">Industry Sector</label>
                              <input
                                type="text"
                                placeholder="e.g. FinTech, IT Services, Healthcare"
                                value={newUserForm.companyIndustry}
                                onChange={(e) => setNewUserForm({ ...newUserForm, companyIndustry: e.target.value })}
                                className="w-full px-3 py-2 rounded-xl text-xs theme-surface border theme-border theme-text focus:outline-none focus:ring-2 focus:ring-indigo-500"
                              />
                            </div>
                            <div className="space-y-1">
                              <label className="text-[11px] font-bold theme-text">Company Website</label>
                              <input
                                type="url"
                                placeholder="https://company.com"
                                value={newUserForm.companyWebsite}
                                onChange={(e) => setNewUserForm({ ...newUserForm, companyWebsite: e.target.value })}
                                className="w-full px-3 py-2 rounded-xl text-xs theme-surface border theme-border theme-text focus:outline-none focus:ring-2 focus:ring-indigo-500"
                              />
                            </div>
                          </div>

                          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                            <div className="space-y-1">
                              <label className="text-[11px] font-bold theme-text">GST Number</label>
                              <input
                                type="text"
                                placeholder="29AAACC1206D1ZV"
                                value={newUserForm.companyGst}
                                onChange={(e) => setNewUserForm({ ...newUserForm, companyGst: e.target.value })}
                                className="w-full px-3 py-2 rounded-xl text-xs theme-surface border theme-border theme-text focus:outline-none focus:ring-2 focus:ring-indigo-500"
                              />
                            </div>
                            <div className="space-y-1">
                              <label className="text-[11px] font-bold theme-text">CIN / Reg Number</label>
                              <input
                                type="text"
                                placeholder="U72200KA2020PTC..."
                                value={newUserForm.companyCin}
                                onChange={(e) => setNewUserForm({ ...newUserForm, companyCin: e.target.value })}
                                className="w-full px-3 py-2 rounded-xl text-xs theme-surface border theme-border theme-text focus:outline-none focus:ring-2 focus:ring-indigo-500"
                              />
                            </div>
                            <div className="space-y-1">
                              <label className="text-[11px] font-bold theme-text">PAN / Tax ID</label>
                              <input
                                type="text"
                                placeholder="AAACC1206D"
                                value={newUserForm.companyTaxId}
                                onChange={(e) => setNewUserForm({ ...newUserForm, companyTaxId: e.target.value })}
                                className="w-full px-3 py-2 rounded-xl text-xs theme-surface border theme-border theme-text focus:outline-none focus:ring-2 focus:ring-indigo-500"
                              />
                            </div>
                          </div>

                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                            <div className="space-y-1">
                              <label className="text-[11px] font-bold theme-text">Subscription Plan</label>
                              <select
                                value={newUserForm.companyPlanCode}
                                onChange={(e) => setNewUserForm({ ...newUserForm, companyPlanCode: e.target.value })}
                                className="w-full px-3 py-2 rounded-xl text-xs theme-surface border theme-border theme-text focus:outline-none focus:ring-2 focus:ring-indigo-500"
                              >
                                {plans.length > 0 ? (
                                  plans.map((pl) => (
                                    <option key={pl.id} value={pl.code}>
                                      {pl.name} ({pl.code})
                                    </option>
                                  ))
                                ) : (
                                  <>
                                    <option value="TRIAL">Free Trial (TRIAL)</option>
                                    <option value="GROWTH">Growth Plan</option>
                                    <option value="PRO">Pro Plan</option>
                                    <option value="ENTERPRISE">Enterprise Plan</option>
                                  </>
                                )}
                              </select>
                            </div>
                            <div className="space-y-1">
                              <label className="text-[11px] font-bold theme-text">Company Overview</label>
                              <input
                                type="text"
                                placeholder="Brief description of the company..."
                                value={newUserForm.companyDescription}
                                onChange={(e) => setNewUserForm({ ...newUserForm, companyDescription: e.target.value })}
                                className="w-full px-3 py-2 rounded-xl text-xs theme-surface border theme-border theme-text focus:outline-none focus:ring-2 focus:ring-indigo-500"
                              />
                            </div>
                          </div>
                        </div>
                      )}
                    </div>
                  )}

                  {/* Section 3: Full Candidate Onboarding Profile */}
                  {newUserForm.role === 'CANDIDATE' && (
                    <AdminCandidateProfileFields
                      form={newUserForm}
                      setForm={setNewUserForm}
                      uploadingResume={uploadingResumeAdd}
                      onUploadResume={(file) => handleUploadResume(file, 'add')}
                    />
                  )}
                </div>

                <div className="flex-shrink-0 p-4 sm:p-5 border-t theme-border flex items-center justify-end space-x-2 bg-slate-50/50 dark:bg-slate-900/50">
                  <button
                    type="button"
                    onClick={() => setIsAddModalOpen(false)}
                    className="px-4 py-2 rounded-xl border theme-border theme-text font-bold text-xs hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={addingUser}
                    className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-black text-xs shadow-md shadow-indigo-600/20 transition-all flex items-center gap-1.5 cursor-pointer"
                  >
                    {addingUser && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                    <span>Complete Onboarding</span>
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* Candidate Resume & Full Profile Preview Modal */}
        <ProfileResumeModal
          isOpen={Boolean(previewCandidate)}
          onClose={() => setPreviewCandidate(null)}
          candidate={previewCandidate}
        />
      </div>
    </DashboardLayout>
  );
}

export default function AdminUserProfilesPage() {
  return (
    <Suspense fallback={<div className="min-h-screen flex items-center justify-center text-xs theme-muted">Loading user profiles...</div>}>
      <AdminUserProfilesContent />
    </Suspense>
  );
}
