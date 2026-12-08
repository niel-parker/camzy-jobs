'use client';

import React, { useRef } from 'react';
import {
  Briefcase,
  Upload,
  Loader2,
  Plus,
  Trash2,
  GraduationCap,
  Award,
  Languages,
  Globe,
  Eye,
} from 'lucide-react';
import { SkillKeywordAutocomplete } from './SkillKeywordAutocomplete';
import { FormattedSalaryInput } from './FormattedSalaryInput';

export interface CandidateExperienceItem {
  designation: string;
  companyName: string;
  startDate: string;
  endDate: string;
  isCurrentJob: boolean;
  rolesAndResponsibilities: string;
}

export interface CandidateEducationItem {
  degree: string;
  fieldOfStudy: string;
  institution: string;
  startYear: string;
  endYear: string;
  grade: string;
}

export interface CandidateCertificationItem {
  title: string;
  issuingOrganization: string;
  issueDate: string;
}

export interface CandidateLanguageItem {
  language: string;
  proficiency: 'BASIC' | 'CONVERSATIONAL' | 'FLUENT' | 'NATIVE';
}

export interface CandidateProfileFieldsState {
  currentTitle: string;
  headline: string;
  experienceYears: string;
  skillsList: string[];
  noticePeriod: string;
  currentSalary: string;
  expectedSalary: string;
  preferredLocations: string;
  summary: string;
  resumeUrl: string;
  visibility: 'PUBLIC' | 'ANONYMOUS' | 'PRIVATE';
  linkedin: string;
  github: string;
  website: string;
  experience: CandidateExperienceItem[];
  education: CandidateEducationItem[];
  certifications: CandidateCertificationItem[];
  languages: CandidateLanguageItem[];
}

interface AdminCandidateProfileFieldsProps {
  form: CandidateProfileFieldsState;
  setForm: React.Dispatch<React.SetStateAction<any>>;
  onUploadResume: (file: File) => Promise<void>;
  uploadingResume: boolean;
}

/**
 * Shared candidate professional profile sections used in Super Admin onboarding and edit modals.
 */
export function AdminCandidateProfileFields({
  form,
  setForm,
  onUploadResume,
  uploadingResume,
}: AdminCandidateProfileFieldsProps) {
  const resumeInputRef = useRef<HTMLInputElement>(null);

  const updateExperience = (idx: number, patch: Partial<CandidateExperienceItem>) => {
    const next = [...form.experience];
    next[idx] = { ...next[idx], ...patch };
    setForm((prev: any) => ({ ...prev, experience: next }));
  };

  const updateEducation = (idx: number, patch: Partial<CandidateEducationItem>) => {
    const next = [...form.education];
    next[idx] = { ...next[idx], ...patch };
    setForm((prev: any) => ({ ...prev, education: next }));
  };

  const updateCertification = (idx: number, patch: Partial<CandidateCertificationItem>) => {
    const next = [...form.certifications];
    next[idx] = { ...next[idx], ...patch };
    setForm((prev: any) => ({ ...prev, certifications: next }));
  };

  const updateLanguage = (idx: number, patch: Partial<CandidateLanguageItem>) => {
    const next = [...form.languages];
    next[idx] = { ...next[idx], ...patch };
    setForm((prev: any) => ({ ...prev, languages: next }));
  };

  return (
    <div className="space-y-4 pt-3 border-t theme-border">
      <div className="flex items-center justify-between gap-2">
        <h4 className="text-[11px] font-black uppercase tracking-wider text-indigo-500 flex items-center gap-1.5">
          <Briefcase className="w-3.5 h-3.5" />
          Candidate Professional Profile
        </h4>
        <div className="flex items-center gap-2">
          <Eye className="w-3.5 h-3.5 theme-muted" />
          <select
            value={form.visibility}
            onChange={(e) => setForm((prev: any) => ({ ...prev, visibility: e.target.value as any }))}
            className="px-2.5 py-1 rounded-lg text-[11px] font-bold theme-surface border theme-border theme-text focus:outline-none focus:ring-2 focus:ring-indigo-500"
            title="Profile Visibility"
          >
            <option value="PUBLIC">Visibility: PUBLIC</option>
            <option value="ANONYMOUS">Visibility: ANONYMOUS</option>
            <option value="PRIVATE">Visibility: PRIVATE</option>
          </select>
        </div>
      </div>

      {/* Title & Experience Years */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div className="space-y-1">
          <label className="text-[11px] font-bold theme-text">Current Job Title</label>
          <input
            type="text"
            placeholder="e.g. Senior Frontend Engineer"
            value={form.currentTitle}
            onChange={(e) => setForm((prev: any) => ({ ...prev, currentTitle: e.target.value }))}
            className="w-full px-3 py-2 rounded-xl text-xs theme-surface border theme-border theme-text focus:outline-none focus:ring-2 focus:ring-indigo-500"
          />
        </div>

        <div className="space-y-1">
          <label className="text-[11px] font-bold theme-text">Total Experience (Years)</label>
          <input
            type="number"
            min="0"
            max="50"
            step="0.5"
            placeholder="e.g. 5"
            value={form.experienceYears}
            onChange={(e) => setForm((prev: any) => ({ ...prev, experienceYears: e.target.value }))}
            className="w-full px-3 py-2 rounded-xl text-xs theme-surface border theme-border theme-text focus:outline-none focus:ring-2 focus:ring-indigo-500"
          />
        </div>
      </div>

      {/* Headline */}
      <div className="space-y-1">
        <label className="text-[11px] font-bold theme-text">Headline / Professional Tagline</label>
        <input
          type="text"
          placeholder="e.g. Full Stack Developer | React, Node.js & AWS"
          value={form.headline}
          onChange={(e) => setForm((prev: any) => ({ ...prev, headline: e.target.value }))}
          className="w-full px-3 py-2 rounded-xl text-xs theme-surface border theme-border theme-text focus:outline-none focus:ring-2 focus:ring-indigo-500"
        />
      </div>

      {/* Skills Autocomplete */}
      <SkillKeywordAutocomplete
        label="Key Skills (Type & Press Enter or Select)"
        placeholder="e.g. TypeScript, React, Next.js, Node.js, AWS..."
        selectedSkills={form.skillsList}
        onChange={(skills) => setForm((prev: any) => ({ ...prev, skillsList: skills }))}
      />

      {/* Notice Period & Salaries */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="space-y-1">
          <label className="text-[11px] font-bold theme-text">Notice Period</label>
          <select
            value={form.noticePeriod}
            onChange={(e) => setForm((prev: any) => ({ ...prev, noticePeriod: e.target.value }))}
            className="w-full px-3 py-2 rounded-xl text-xs theme-surface border theme-border theme-text focus:outline-none focus:ring-2 focus:ring-indigo-500"
          >
            <option value="">-- Select Notice --</option>
            <option value="Immediate">Immediate</option>
            <option value="15 Days">15 Days</option>
            <option value="30 Days">30 Days</option>
            <option value="60 Days">60 Days</option>
            <option value="90 Days">90 Days</option>
          </select>
        </div>

        <div className="space-y-1">
          <label className="text-[11px] font-bold theme-text">Current Salary (Annual ₹)</label>
          <FormattedSalaryInput
            placeholder="e.g. 9,00,000"
            value={form.currentSalary}
            onChangeValue={(cleanVal) => setForm((prev: any) => ({ ...prev, currentSalary: cleanVal }))}
            className="w-full px-3 py-2 rounded-xl text-xs theme-surface border theme-border theme-text focus:outline-none focus:ring-2 focus:ring-indigo-500"
          />
        </div>

        <div className="space-y-1">
          <label className="text-[11px] font-bold theme-text">Expected Salary (Annual ₹)</label>
          <FormattedSalaryInput
            placeholder="e.g. 12,00,000"
            value={form.expectedSalary}
            onChangeValue={(cleanVal) => setForm((prev: any) => ({ ...prev, expectedSalary: cleanVal }))}
            className="w-full px-3 py-2 rounded-xl text-xs theme-surface border theme-border theme-text focus:outline-none focus:ring-2 focus:ring-indigo-500"
          />
        </div>
      </div>

      {/* Preferred Job Locations */}
      <div className="space-y-1">
        <label className="text-[11px] font-bold theme-text">Preferred Job Locations (Comma separated)</label>
        <input
          type="text"
          placeholder="e.g. Bangalore, Mumbai, Remote"
          value={form.preferredLocations}
          onChange={(e) => setForm((prev: any) => ({ ...prev, preferredLocations: e.target.value }))}
          className="w-full px-3 py-2 rounded-xl text-xs theme-surface border theme-border theme-text focus:outline-none focus:ring-2 focus:ring-indigo-500"
        />
      </div>

      {/* Bio / Summary */}
      <div className="space-y-1">
        <label className="text-[11px] font-bold theme-text">Professional Bio / Summary</label>
        <textarea
          rows={2}
          placeholder="Candidate career summary and objectives..."
          value={form.summary}
          onChange={(e) => setForm((prev: any) => ({ ...prev, summary: e.target.value }))}
          className="w-full px-3 py-2 rounded-xl text-xs theme-surface border theme-border theme-text focus:outline-none focus:ring-2 focus:ring-indigo-500"
        />
      </div>

      {/* Resume Upload / URL */}
      <div className="space-y-1">
        <label className="text-[11px] font-bold theme-text">Resume Document (S3 Upload or Direct URL)</label>
        <div className="flex flex-col sm:flex-row gap-2">
          <input
            type="text"
            placeholder="https://... or upload PDF/DOCX to S3"
            value={form.resumeUrl}
            onChange={(e) => setForm((prev: any) => ({ ...prev, resumeUrl: e.target.value }))}
            className="flex-1 px-3 py-2 rounded-xl text-xs theme-surface border theme-border theme-text focus:outline-none focus:ring-2 focus:ring-indigo-500"
          />
          <input
            ref={resumeInputRef}
            type="file"
            accept=".pdf,.doc,.docx,.rtf,.odt"
            className="hidden"
            onChange={async (e) => {
              const file = e.target.files?.[0];
              if (file) {
                await onUploadResume(file);
                e.target.value = '';
              }
            }}
          />
          <button
            type="button"
            disabled={uploadingResume}
            onClick={() => resumeInputRef.current?.click()}
            className="px-3 py-2 rounded-xl border theme-border hover:bg-indigo-500/10 hover:text-indigo-500 theme-text text-xs font-bold flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer disabled:opacity-50"
          >
            {uploadingResume ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Upload className="w-3.5 h-3.5" />}
            <span>{uploadingResume ? 'Uploading...' : 'Upload Resume'}</span>
          </button>
        </div>
      </div>

      {/* Social Links */}
      <div className="space-y-2 pt-2 border-t theme-border">
        <h5 className="text-[10px] font-black uppercase tracking-wider theme-muted flex items-center gap-1.5">
          <Globe className="w-3 h-3 text-indigo-500" />
          Portfolio & Social Links
        </h5>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
          <input
            type="url"
            placeholder="LinkedIn URL"
            value={form.linkedin}
            onChange={(e) => setForm((prev: any) => ({ ...prev, linkedin: e.target.value }))}
            className="w-full px-3 py-2 rounded-xl text-xs theme-surface border theme-border theme-text focus:outline-none focus:ring-2 focus:ring-indigo-500"
          />
          <input
            type="url"
            placeholder="GitHub URL"
            value={form.github}
            onChange={(e) => setForm((prev: any) => ({ ...prev, github: e.target.value }))}
            className="w-full px-3 py-2 rounded-xl text-xs theme-surface border theme-border theme-text focus:outline-none focus:ring-2 focus:ring-indigo-500"
          />
          <input
            type="url"
            placeholder="Personal Website"
            value={form.website}
            onChange={(e) => setForm((prev: any) => ({ ...prev, website: e.target.value }))}
            className="w-full px-3 py-2 rounded-xl text-xs theme-surface border theme-border theme-text focus:outline-none focus:ring-2 focus:ring-indigo-500"
          />
        </div>
      </div>

      {/* Work Experience Section */}
      <div className="space-y-2 pt-2 border-t theme-border">
        <div className="flex items-center justify-between">
          <h5 className="text-[10px] font-black uppercase tracking-wider theme-muted flex items-center gap-1.5">
            <Briefcase className="w-3 h-3 text-indigo-500" />
            Work Experience ({form.experience.length})
          </h5>
          <button
            type="button"
            onClick={() =>
              setForm((prev: any) => ({
                ...prev,
                experience: [
                  ...prev.experience,
                  { designation: '', companyName: '', startDate: '', endDate: '', isCurrentJob: false, rolesAndResponsibilities: '' },
                ],
              }))
            }
            className="px-2.5 py-1 rounded-lg bg-indigo-500/10 text-indigo-500 hover:bg-indigo-500/20 text-[10px] font-bold flex items-center gap-1 cursor-pointer"
          >
            <Plus className="w-3 h-3" /> Add Experience
          </button>
        </div>
        {form.experience.map((exp, idx) => (
          <div key={idx} className="p-3 rounded-xl border theme-border bg-slate-50/40 dark:bg-slate-900/40 space-y-2">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <input
                type="text"
                placeholder="Designation (e.g. Software Engineer)"
                value={exp.designation}
                onChange={(e) => updateExperience(idx, { designation: e.target.value })}
                className="px-2.5 py-1.5 rounded-lg text-xs theme-surface border theme-border theme-text"
              />
              <input
                type="text"
                placeholder="Company Name"
                value={exp.companyName}
                onChange={(e) => updateExperience(idx, { companyName: e.target.value })}
                className="px-2.5 py-1.5 rounded-lg text-xs theme-surface border theme-border theme-text"
              />
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 items-center">
              <input
                type="text"
                placeholder="Start (YYYY-MM)"
                value={exp.startDate}
                onChange={(e) => updateExperience(idx, { startDate: e.target.value })}
                className="px-2.5 py-1.5 rounded-lg text-xs theme-surface border theme-border theme-text"
              />
              <input
                type="text"
                disabled={exp.isCurrentJob}
                placeholder={exp.isCurrentJob ? 'Present' : 'End (YYYY-MM)'}
                value={exp.isCurrentJob ? '' : exp.endDate}
                onChange={(e) => updateExperience(idx, { endDate: e.target.value })}
                className="px-2.5 py-1.5 rounded-lg text-xs theme-surface border theme-border theme-text disabled:opacity-50"
              />
              <div className="flex items-center justify-between col-span-2 sm:col-span-1">
                <label className="flex items-center gap-1.5 text-[11px] theme-text cursor-pointer">
                  <input
                    type="checkbox"
                    checked={exp.isCurrentJob}
                    onChange={(e) => updateExperience(idx, { isCurrentJob: e.target.checked })}
                    className="rounded border-slate-400"
                  />
                  Current
                </label>
                <button
                  type="button"
                  onClick={() =>
                    setForm((prev: any) => ({
                      ...prev,
                      experience: prev.experience.filter((_: any, i: number) => i !== idx),
                    }))
                  }
                  className="p-1 rounded-lg text-rose-500 hover:bg-rose-500/10 cursor-pointer"
                  title="Remove"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
            <textarea
              rows={2}
              placeholder="Roles & Responsibilities..."
              value={exp.rolesAndResponsibilities}
              onChange={(e) => updateExperience(idx, { rolesAndResponsibilities: e.target.value })}
              className="w-full px-2.5 py-1.5 rounded-lg text-xs theme-surface border theme-border theme-text"
            />
          </div>
        ))}
      </div>

      {/* Education Section */}
      <div className="space-y-2 pt-2 border-t theme-border">
        <div className="flex items-center justify-between">
          <h5 className="text-[10px] font-black uppercase tracking-wider theme-muted flex items-center gap-1.5">
            <GraduationCap className="w-3 h-3 text-indigo-500" />
            Education ({form.education.length})
          </h5>
          <button
            type="button"
            onClick={() =>
              setForm((prev: any) => ({
                ...prev,
                education: [
                  ...prev.education,
                  { degree: '', fieldOfStudy: '', institution: '', startYear: '', endYear: '', grade: '' },
                ],
              }))
            }
            className="px-2.5 py-1 rounded-lg bg-indigo-500/10 text-indigo-500 hover:bg-indigo-500/20 text-[10px] font-bold flex items-center gap-1 cursor-pointer"
          >
            <Plus className="w-3 h-3" /> Add Education
          </button>
        </div>
        {form.education.map((edu, idx) => (
          <div key={idx} className="p-3 rounded-xl border theme-border bg-slate-50/40 dark:bg-slate-900/40 space-y-2">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              <input
                type="text"
                placeholder="Degree (e.g. B.Tech)"
                value={edu.degree}
                onChange={(e) => updateEducation(idx, { degree: e.target.value })}
                className="px-2.5 py-1.5 rounded-lg text-xs theme-surface border theme-border theme-text"
              />
              <input
                type="text"
                placeholder="Field of Study (e.g. CS)"
                value={edu.fieldOfStudy}
                onChange={(e) => updateEducation(idx, { fieldOfStudy: e.target.value })}
                className="px-2.5 py-1.5 rounded-lg text-xs theme-surface border theme-border theme-text"
              />
              <input
                type="text"
                placeholder="Institution / University"
                value={edu.institution}
                onChange={(e) => updateEducation(idx, { institution: e.target.value })}
                className="px-2.5 py-1.5 rounded-lg text-xs theme-surface border theme-border theme-text"
              />
            </div>
            <div className="flex items-center gap-2">
              <input
                type="text"
                placeholder="Start Year"
                value={edu.startYear}
                onChange={(e) => updateEducation(idx, { startYear: e.target.value })}
                className="w-24 px-2.5 py-1.5 rounded-lg text-xs theme-surface border theme-border theme-text"
              />
              <input
                type="text"
                placeholder="End Year"
                value={edu.endYear}
                onChange={(e) => updateEducation(idx, { endYear: e.target.value })}
                className="w-24 px-2.5 py-1.5 rounded-lg text-xs theme-surface border theme-border theme-text"
              />
              <input
                type="text"
                placeholder="Grade / CGPA"
                value={edu.grade}
                onChange={(e) => updateEducation(idx, { grade: e.target.value })}
                className="flex-1 px-2.5 py-1.5 rounded-lg text-xs theme-surface border theme-border theme-text"
              />
              <button
                type="button"
                onClick={() =>
                  setForm((prev: any) => ({
                    ...prev,
                    education: prev.education.filter((_: any, i: number) => i !== idx),
                  }))
                }
                className="p-1.5 rounded-lg text-rose-500 hover:bg-rose-500/10 cursor-pointer"
                title="Remove"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        ))}
      </div>

      {/* Certifications & Languages */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t theme-border">
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <h5 className="text-[10px] font-black uppercase tracking-wider theme-muted flex items-center gap-1.5">
              <Award className="w-3 h-3 text-indigo-500" />
              Certifications ({form.certifications.length})
            </h5>
            <button
              type="button"
              onClick={() =>
                setForm((prev: any) => ({
                  ...prev,
                  certifications: [...prev.certifications, { title: '', issuingOrganization: '', issueDate: '' }],
                }))
              }
              className="px-2 py-0.5 rounded-lg bg-indigo-500/10 text-indigo-500 text-[10px] font-bold flex items-center gap-1 cursor-pointer"
            >
              <Plus className="w-3 h-3" /> Add
            </button>
          </div>
          {form.certifications.map((cert, idx) => (
            <div key={idx} className="p-2.5 rounded-xl border theme-border bg-slate-50/40 dark:bg-slate-900/40 space-y-1.5">
              <div className="flex items-center gap-1.5">
                <input
                  type="text"
                  placeholder="Certificate Title"
                  value={cert.title}
                  onChange={(e) => updateCertification(idx, { title: e.target.value })}
                  className="flex-1 px-2 py-1 rounded-lg text-xs theme-surface border theme-border theme-text"
                />
                <button
                  type="button"
                  onClick={() =>
                    setForm((prev: any) => ({
                      ...prev,
                      certifications: prev.certifications.filter((_: any, i: number) => i !== idx),
                    }))
                  }
                  className="p-1 text-rose-500 hover:bg-rose-500/10 rounded cursor-pointer"
                >
                  <Trash2 className="w-3 h-3" />
                </button>
              </div>
              <div className="grid grid-cols-2 gap-1.5">
                <input
                  type="text"
                  placeholder="Issuer"
                  value={cert.issuingOrganization}
                  onChange={(e) => updateCertification(idx, { issuingOrganization: e.target.value })}
                  className="px-2 py-1 rounded-lg text-xs theme-surface border theme-border theme-text"
                />
                <input
                  type="text"
                  placeholder="Date (YYYY-MM)"
                  value={cert.issueDate}
                  onChange={(e) => updateCertification(idx, { issueDate: e.target.value })}
                  className="px-2 py-1 rounded-lg text-xs theme-surface border theme-border theme-text"
                />
              </div>
            </div>
          ))}
        </div>

        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <h5 className="text-[10px] font-black uppercase tracking-wider theme-muted flex items-center gap-1.5">
              <Languages className="w-3 h-3 text-indigo-500" />
              Languages ({form.languages.length})
            </h5>
            <button
              type="button"
              onClick={() =>
                setForm((prev: any) => ({
                  ...prev,
                  languages: [...prev.languages, { language: '', proficiency: 'FLUENT' }],
                }))
              }
              className="px-2 py-0.5 rounded-lg bg-indigo-500/10 text-indigo-500 text-[10px] font-bold flex items-center gap-1 cursor-pointer"
            >
              <Plus className="w-3 h-3" /> Add
            </button>
          </div>
          {form.languages.map((lang, idx) => (
            <div key={idx} className="flex items-center gap-1.5 p-2 rounded-xl border theme-border bg-slate-50/40 dark:bg-slate-900/40">
              <input
                type="text"
                placeholder="Language"
                value={lang.language}
                onChange={(e) => updateLanguage(idx, { language: e.target.value })}
                className="flex-1 px-2 py-1 rounded-lg text-xs theme-surface border theme-border theme-text"
              />
              <select
                value={lang.proficiency}
                onChange={(e) => updateLanguage(idx, { proficiency: e.target.value as any })}
                className="px-2 py-1 rounded-lg text-xs theme-surface border theme-border theme-text"
              >
                <option value="BASIC">Basic</option>
                <option value="CONVERSATIONAL">Conversational</option>
                <option value="FLUENT">Fluent</option>
                <option value="NATIVE">Native</option>
              </select>
              <button
                type="button"
                onClick={() =>
                  setForm((prev: any) => ({
                    ...prev,
                    languages: prev.languages.filter((_: any, i: number) => i !== idx),
                  }))
                }
                className="p-1 text-rose-500 hover:bg-rose-500/10 rounded cursor-pointer"
              >
                <Trash2 className="w-3 h-3" />
              </button>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
