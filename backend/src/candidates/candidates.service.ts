import {
  Injectable,
  NotFoundException,
  ForbiddenException,
  BadRequestException,
  UnauthorizedException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import * as path from 'path';
import { buildBooleanSearchCondition } from '../common/utils/boolean-search.util';
import { Candidate, ProfileVisibility } from './entities/candidate.entity';
import { User, UserRole, UserStatus } from '../users/entities/user.entity';
import { JobPosting } from '../jobs/entities/job-posting.entity';
import { Tenant, TenantStatus } from '../tenants/entities/tenant.entity';
import { JobApplication } from '../applications/entities/job-application.entity';
import { TenantSubscription, SubscriptionStatus } from '../subscriptions/entities/tenant-subscription.entity';
import { MailService } from '../mail/mail.service';
import { SubscriptionsService } from '../subscriptions/subscriptions.service';
import { AuthService } from '../auth/auth.service';

export interface CandidateProfileDto {
  id: string;
  userId: string;
  headline: string;
  summary: string;
  currentTitle: string;
  experienceYears: number;
  currentSalary?: number;
  expectedSalary?: number;
  noticePeriod?: string;
  preferredLocations?: string[];
  resumeUrl?: string;
  resumes?: Array<{
    id: string;
    title: string;
    resumeUrl: string;
    url?: string;
    isDefault?: boolean;
    uploadedAt?: string;
  }>;
  savedJobIds?: string[];
  skills: string[];
  updatedAt?: Date | string;
  createdAt?: Date | string;
  user?: {
    email: string;
    firstName: string;
    lastName: string;
    phoneNumber?: string;
    avatarUrl?: string;
    isEmailVerified?: boolean;
    isPhoneVerified?: boolean;
    lastLoginAt?: Date | string;
    createdAt?: Date | string;
  };
  experience?: Array<{
    id?: string;
    designation: string;
    title?: string;
    companyName: string;
    company?: string;
    isCurrentJob?: boolean;
    isCurrent?: boolean;
    startDate?: string;
    endDate?: string;
    noticePeriod?: string;
    location?: string;
    jobSummary?: string;
    rolesAndResponsibilities?: string;
    description?: string;
  }>;
  education?: Array<{
    id?: string;
    degree: string;
    degree_title?: string;
    fieldOfStudy?: string;
    institution: string;
    startYear?: string;
    endYear?: string;
    year?: string;
    grade?: string;
    result?: string;
  }>;
  certifications?: Array<{
    id?: string;
    title: string;
    issuingOrganization: string;
    issueDate?: string;
    expiryDate?: string;
    credentialUrl?: string;
  }>;
  projects?: Array<{
    id?: string;
    projectTitle: string;
    client?: string;
    role?: string;
    projectDescription?: string;
    technologies?: string[];
    projectUrl?: string;
  }>;
  languages?: Array<{
    language: string;
    proficiency: 'BASIC' | 'CONVERSATIONAL' | 'FLUENT' | 'NATIVE';
  }>;
  socialLinks?: {
    github?: string;
    linkedin?: string;
    website?: string;
  };
  visibility: ProfileVisibility;
}

@Injectable()
export class CandidatesService {
  constructor(
    @InjectRepository(Candidate)
    private readonly candidateRepo: Repository<Candidate>,
    @InjectRepository(User)
    private readonly userRepo: Repository<User>,
    @InjectRepository(JobPosting)
    private readonly jobRepo: Repository<JobPosting>,
    @InjectRepository(Tenant)
    private readonly tenantRepo: Repository<Tenant>,
    @InjectRepository(JobApplication)
    private readonly appRepo: Repository<JobApplication>,
    @InjectRepository(TenantSubscription)
    private readonly subRepo: Repository<TenantSubscription>,
    private readonly mailService: MailService,
    private readonly subscriptionsService: SubscriptionsService,
    private readonly authService: AuthService,
  ) {}

  private async resolveUserFromAuthHeader(authHeader?: string): Promise<User | null> {
    if (!authHeader) return null;
    const token = authHeader.replace(/^Bearer\s+/i, '').trim();
    if (!token) return null;
    const uuidMatch = token.match(/([0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12})/);
    if (uuidMatch && uuidMatch[1]) {
      return await this.userRepo.findOne({ where: { id: uuidMatch[1] } });
    }
    return null;
  }

  async findAll(params?: {
    skill?: string;
    query?: string;
    excludeKeywords?: string;
    searchIn?: string;
    noticePeriod?: string;
    city?: string;
    location?: string;
    minExp?: number;
    maxExp?: number;
    minSalary?: number;
    maxSalary?: number;
    company?: string;
    designation?: string;
    activeIn?: string;
    page?: number;
    limit?: number;
    sortBy?: string;
  }): Promise<{ candidates: CandidateProfileDto[]; total: number; page: number; limit: number; totalPages: number }> {
    const qb = this.candidateRepo.createQueryBuilder('candidate')
      .innerJoinAndSelect('candidate.user', 'user')
      .where('user.role = :candRole', { candRole: UserRole.CANDIDATE })
      .andWhere('user.status = :candStatus', { candStatus: UserStatus.ACTIVE });

    const searchKeyword = (params?.query || params?.skill || '').trim();
    if (searchKeyword) {
      const searchResult = buildBooleanSearchCondition(
        searchKeyword,
        [
          'candidate.headline',
          'candidate.currentTitle',
          'candidate.skills',
          'candidate.summary',
          'candidate.resumeParsedText',
          'user.firstName',
          'user.lastName',
        ],
        'cand_q',
      );
      if (searchResult) {
        qb.andWhere(searchResult.clause, searchResult.params);
      }
    }

    if (params?.excludeKeywords && params.excludeKeywords.trim()) {
      const exTerms = params.excludeKeywords.split(',').map((s) => s.trim().toLowerCase()).filter(Boolean);
      exTerms.forEach((exTerm, idx) => {
        const pName = `exTerm_${idx}`;
        qb.andWhere(`NOT (LOWER(candidate.headline) LIKE :${pName} OR LOWER(candidate.currentTitle) LIKE :${pName} OR LOWER(candidate.skills) LIKE :${pName} OR LOWER(candidate.summary) LIKE :${pName})`, { [pName]: `%${exTerm}%` });
      });
    }

    const loc = (params?.city || params?.location || '').trim();
    if (loc) {
      const locTerms = loc.split(',').map((l) => l.trim().toLowerCase()).filter(Boolean);
      if (locTerms.length > 0) {
        const locClauses: string[] = [];
        const locParams: Record<string, string> = {};
        locTerms.forEach((l, idx) => {
          const pName = `loc_${idx}`;
          locParams[pName] = `%${l}%`;
          locClauses.push(`(LOWER(candidate.preferredLocations) LIKE :${pName} OR LOWER(candidate.summary) LIKE :${pName})`);
        });
        qb.andWhere(`(${locClauses.join(' OR ')})`, locParams);
      }
    }

    if (params?.noticePeriod && params.noticePeriod !== 'Any' && params.noticePeriod !== 'all') {
      const npTerms = params.noticePeriod.split(',').map((n) => n.trim().toLowerCase()).filter((n) => n && n !== 'any' && n !== 'all');
      if (npTerms.length > 0) {
        const npClauses: string[] = [];
        const npParams: Record<string, string> = {};
        npTerms.forEach((np, idx) => {
          if (np.includes('immediate') || np.includes('0-15')) {
            npParams[`np_${idx}_a`] = '%immediate%';
            npParams[`np_${idx}_b`] = '%15%';
            npClauses.push(`(LOWER(candidate.noticePeriod) LIKE :np_${idx}_a OR LOWER(candidate.noticePeriod) LIKE :np_${idx}_b)`);
          } else if (np.includes('30') || np.includes('1 month')) {
            npParams[`np_${idx}_a`] = '%30%';
            npParams[`np_${idx}_b`] = '%1 month%';
            npClauses.push(`(LOWER(candidate.noticePeriod) LIKE :np_${idx}_a OR LOWER(candidate.noticePeriod) LIKE :np_${idx}_b)`);
          } else if (np.includes('60') || np.includes('2 month')) {
            npParams[`np_${idx}_a`] = '%60%';
            npParams[`np_${idx}_b`] = '%2 month%';
            npClauses.push(`(LOWER(candidate.noticePeriod) LIKE :np_${idx}_a OR LOWER(candidate.noticePeriod) LIKE :np_${idx}_b)`);
          } else if (np.includes('90') || np.includes('3 month')) {
            npParams[`np_${idx}_a`] = '%90%';
            npParams[`np_${idx}_b`] = '%3 month%';
            npClauses.push(`(LOWER(candidate.noticePeriod) LIKE :np_${idx}_a OR LOWER(candidate.noticePeriod) LIKE :np_${idx}_b)`);
          } else if (np.includes('serving')) {
            npParams[`np_${idx}`] = '%serving%';
            npClauses.push(`(LOWER(candidate.noticePeriod) LIKE :np_${idx} OR LOWER(candidate.headline) LIKE :np_${idx})`);
          } else {
            npParams[`np_${idx}`] = `%${np}%`;
            npClauses.push(`LOWER(candidate.noticePeriod) LIKE :np_${idx}`);
          }
        });
        if (npClauses.length > 0) {
          qb.andWhere(`(${npClauses.join(' OR ')})`, npParams);
        }
      }
    }

    if (params?.company && params.company.trim()) {
      qb.andWhere('LOWER(candidate.experience) LIKE :comp', { comp: `%${params.company.toLowerCase().trim()}%` });
    }

    if (params?.designation && params.designation.trim()) {
      qb.andWhere('(LOWER(candidate.currentTitle) LIKE :desig OR LOWER(candidate.headline) LIKE :desig OR LOWER(candidate.experience) LIKE :desig)', { desig: `%${params.designation.toLowerCase().trim()}%` });
    }

    if (params?.minExp !== undefined && !isNaN(Number(params.minExp))) {
      qb.andWhere('candidate.experienceYears >= :minExp', { minExp: Number(params.minExp) });
    }
    if (params?.maxExp !== undefined && !isNaN(Number(params.maxExp))) {
      qb.andWhere('candidate.experienceYears <= :maxExp', { maxExp: Number(params.maxExp) });
    }

    if (params?.minSalary !== undefined && !isNaN(Number(params.minSalary))) {
      qb.andWhere('candidate.expectedSalary >= :minSalary', { minSalary: Number(params.minSalary) });
    }
    if (params?.maxSalary !== undefined && !isNaN(Number(params.maxSalary))) {
      qb.andWhere('(candidate.expectedSalary IS NULL OR candidate.expectedSalary <= :maxSalary)', { maxSalary: Number(params.maxSalary) });
    }

    if (params?.activeIn) {
      let days = 365;
      if (params.activeIn === '15d') days = 15;
      else if (params.activeIn === '30d') days = 30;
      else if (params.activeIn === '3m') days = 90;
      else if (params.activeIn === '6m') days = 180;
      else if (params.activeIn === '1y') days = 365;
      const sinceDate = new Date(Date.now() - days * 24 * 60 * 60 * 1000);
      qb.andWhere('(user.lastLoginAt >= :sinceDate OR candidate.updatedAt >= :sinceDate)', { sinceDate });
    }

    if (params?.sortBy === 'exp_desc') {
      qb.orderBy('candidate.experienceYears', 'DESC');
    } else if (params?.sortBy === 'exp_asc') {
      qb.orderBy('candidate.experienceYears', 'ASC');
    } else if (params?.sortBy === 'salary_desc') {
      qb.orderBy('candidate.expectedSalary', 'DESC');
    } else if (params?.sortBy === 'salary_asc') {
      qb.orderBy('candidate.expectedSalary', 'ASC');
    } else if (params?.sortBy === 'active') {
      qb.orderBy('user.lastLoginAt', 'DESC');
    } else {
      qb.orderBy('candidate.updatedAt', 'DESC');
    }

    const limit = Math.min(Math.max(params?.limit || 20, 1), 100);
    const page = Math.max(params?.page || 1, 1);
    const offset = (page - 1) * limit;

    qb.skip(offset).take(limit);

    const [items, total] = await qb.getManyAndCount();
    const dtos = items.map((c) => this.mapToDto(c));

    return {
      candidates: dtos,
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit),
    };
  }

  async findOne(id: string): Promise<CandidateProfileDto> {
    let candidate = await this.candidateRepo.findOne({
      where: [{ id }, { userId: id }],
      relations: { user: true },
    });

    if (candidate) {
      if (candidate.user && candidate.user.role !== UserRole.CANDIDATE) {
        throw new NotFoundException(`Candidate profile ${id} not found.`);
      }
      return this.mapToDto(candidate);
    }

    const user = await this.userRepo.findOne({ where: { id } });
    if (!user) {
      throw new NotFoundException(`Candidate profile ${id} not found`);
    }

    // CRITICAL: NEVER auto-create candidate profiles for employers, recruiters, or admins!
    if (user.role !== UserRole.CANDIDATE) {
      throw new NotFoundException(`User ${id} is an employer/admin (${user.role}) and does not have a candidate profile.`);
    }

    try {
      const newCand = this.candidateRepo.create({
        userId: user.id,
        headline: `${user.firstName} ${user.lastName}`,
        currentTitle: 'Job Seeker',
        experienceYears: 0,
        currentSalary: 0,
        expectedSalary: 0,
        noticePeriod: 'Immediate',
        preferredLocations: ['Remote'],
        resumes: [],
        skills: [],
      });
      candidate = await this.candidateRepo.save(newCand);
      candidate = await this.candidateRepo.findOne({
        where: { id: candidate.id },
        relations: { user: true },
      });
      return this.mapToDto(candidate);
    } catch (err) {
      throw new NotFoundException(`Candidate profile ${id} not found`);
    }
  }

  async updateProfile(id: string, partial: Partial<CandidateProfileDto>): Promise<CandidateProfileDto> {
    let candidate = await this.candidateRepo.findOne({
      where: [{ id }, { userId: id }],
      relations: { user: true },
    });

    if (candidate) {
      if (candidate.user && candidate.user.role !== UserRole.CANDIDATE) {
        throw new ForbiddenException(`User has role ${candidate.user.role} and cannot manage candidate profiles.`);
      }
    } else {
      const user = await this.userRepo.findOne({ where: { id } });
      if (!user || user.role !== UserRole.CANDIDATE) {
        throw new ForbiddenException(`User ${id} is not a candidate.`);
      }
      candidate = this.candidateRepo.create({
        userId: user.id,
        headline: partial.headline || `${user.firstName} ${user.lastName}`,
        summary: partial.summary || '',
        currentTitle: partial.currentTitle || 'Job Seeker',
        experienceYears: partial.experienceYears || 0,
        expectedSalary: partial.expectedSalary || 0,
        resumeUrl: partial.resumeUrl || '',
        skills: partial.skills || [],
      });
    }

    const sanitizeSalary = (val: any) => {
      if (val === null || val === undefined || val === '') return null;
      if (typeof val === 'number') return isNaN(val) ? null : val;
      if (typeof val === 'string') {
        const cleaned = val.replace(/[^0-9.]/g, '');
        const num = parseFloat(cleaned);
        return isNaN(num) ? null : num;
      }
      return null;
    };

    if (partial.headline !== undefined) candidate.headline = partial.headline;
    if (partial.summary !== undefined) candidate.summary = partial.summary;
    if (partial.currentTitle !== undefined) candidate.currentTitle = partial.currentTitle;
    if (partial.experienceYears !== undefined) candidate.experienceYears = Number(partial.experienceYears) || 0;
    if (partial.currentSalary !== undefined) candidate.currentSalary = sanitizeSalary(partial.currentSalary) as any;
    if (partial.expectedSalary !== undefined) candidate.expectedSalary = sanitizeSalary(partial.expectedSalary) as any;
    if (partial.noticePeriod !== undefined) candidate.noticePeriod = partial.noticePeriod;
    if (partial.preferredLocations !== undefined) candidate.preferredLocations = partial.preferredLocations;
    if (partial.resumeUrl !== undefined) candidate.resumeUrl = partial.resumeUrl;
    if (partial.resumes !== undefined) candidate.resumes = partial.resumes;
    if (partial.skills !== undefined) candidate.skills = partial.skills;
    if (partial.experience !== undefined) candidate.experience = partial.experience;
    if (partial.education !== undefined) candidate.education = partial.education;
    if (partial.certifications !== undefined) candidate.certifications = partial.certifications;
    if (partial.projects !== undefined) candidate.projects = partial.projects;
    if (partial.languages !== undefined) candidate.languages = partial.languages;
    if (partial.socialLinks !== undefined) candidate.socialLinks = partial.socialLinks;
    const userUpdates: any = {};
    const anyPartial = partial as any;
    if (anyPartial.firstName !== undefined) userUpdates.firstName = anyPartial.firstName;
    if (anyPartial.lastName !== undefined) userUpdates.lastName = anyPartial.lastName;
    if (anyPartial.phoneNumber !== undefined) userUpdates.phoneNumber = anyPartial.phoneNumber;
    if (anyPartial.avatarUrl !== undefined) userUpdates.avatarUrl = anyPartial.avatarUrl;
    if (partial.user) {
      if (partial.user.firstName !== undefined) userUpdates.firstName = partial.user.firstName;
      if (partial.user.lastName !== undefined) userUpdates.lastName = partial.user.lastName;
      if (partial.user.phoneNumber !== undefined) userUpdates.phoneNumber = partial.user.phoneNumber;
      if (partial.user.avatarUrl !== undefined) userUpdates.avatarUrl = partial.user.avatarUrl;
    }
    if (Object.keys(userUpdates).length > 0 && candidate.userId) {
      await this.userRepo.update(candidate.userId, userUpdates);
    }

    const saved = await this.candidateRepo.save(candidate);
    return this.findOne(saved.id);
  }

  async toggleSaveJob(candidateOrUserId: string, jobId: string): Promise<{ saved: boolean; savedJobIds: string[] }> {
    let candidate = await this.candidateRepo.findOne({
      where: [{ id: candidateOrUserId }, { userId: candidateOrUserId }],
      relations: { user: true },
    });

    if (!candidate) {
      const user = await this.userRepo.findOne({ where: { id: candidateOrUserId } });
      if (!user || user.role !== UserRole.CANDIDATE) {
        return { saved: false, savedJobIds: [] };
      }
      const newCand = this.candidateRepo.create({
        userId: user.id,
        headline: `${user.firstName} ${user.lastName}`,
        savedJobIds: [jobId],
      });
      candidate = await this.candidateRepo.save(newCand);
      return { saved: true, savedJobIds: candidate.savedJobIds || [jobId] };
    }

    if (candidate.user && candidate.user.role !== UserRole.CANDIDATE) {
      return { saved: false, savedJobIds: [] };
    }

    const currentSaved = Array.isArray(candidate.savedJobIds) ? [...candidate.savedJobIds] : [];
    const index = currentSaved.indexOf(jobId);
    let isSavedNow = false;

    if (index >= 0) {
      currentSaved.splice(index, 1);
      isSavedNow = false;
    } else {
      currentSaved.push(jobId);
      isSavedNow = true;
    }

    candidate.savedJobIds = currentSaved;
    await this.candidateRepo.save(candidate);
    return { saved: isSavedNow, savedJobIds: currentSaved };
  }

  async getSavedJobs(candidateOrUserId: string): Promise<any[]> {
    const candidate = await this.candidateRepo.findOne({
      where: [{ id: candidateOrUserId }, { userId: candidateOrUserId }],
      relations: { user: true },
    });

    if (!candidate || (candidate.user && candidate.user.role !== UserRole.CANDIDATE) || !candidate.savedJobIds || candidate.savedJobIds.length === 0) {
      return [];
    }

    const jobs = await this.jobRepo.createQueryBuilder('job')
      .leftJoinAndSelect('job.tenant', 'tenant')
      .where('job.id IN (:...ids)', { ids: candidate.savedJobIds })
      .getMany();

    return jobs.map((job) => ({
      id: job.id,
      tenantId: job.tenantId,
      title: job.title,
      companyName: job.tenant ? job.tenant.name : 'Camzy Enterprise',
      companyLogoUrl: job.tenant?.logoUrl || 'https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?auto=format&fit=crop&q=80&w=120',
      isConsultancy: false,
      location: job.locationCity || 'Remote',
      isRemote: job.isRemote,
      employmentType: job.employmentType || 'Full-time',
      salaryMin: job.salaryMin ? Number(job.salaryMin) : undefined,
      salaryMax: job.salaryMax ? Number(job.salaryMax) : undefined,
      currency: job.currency || 'INR',
      isSalaryVisible: job.isSalaryVisible,
      category: job.category,
      experienceLevel: job.experienceLevel || 'Mid',
      description: job.description,
      isFeatured: job.isFeatured,
      createdAt: job.createdAt ? job.createdAt.toISOString() : new Date().toISOString(),
    }));
  }

  private parseArrayField(raw: any): any[] {
    if (Array.isArray(raw)) return raw;
    if (typeof raw === 'string') {
      const trimmed = raw.trim();
      if (!trimmed) return [];
      try {
        const parsed = JSON.parse(trimmed);
        if (Array.isArray(parsed)) return parsed;
      } catch {
        return trimmed
          .split(',')
          .map((item) => item.trim())
          .filter(Boolean);
      }
    }
    return [];
  }

  private parseObjectField(raw: any): Record<string, any> {
    if (raw && typeof raw === 'object' && !Array.isArray(raw)) return raw;
    if (typeof raw === 'string') {
      try {
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) return parsed;
      } catch {
        // ignore parse failure
      }
    }
    return {};
  }

  private mapToDto(c: Candidate): CandidateProfileDto {
    const rawExp = this.parseArrayField(c.experience);
    const normalizedExp = rawExp.map((e: any, idx: number) => {
      const designation = e.designation || e.title || '';
      const companyName = e.companyName || e.company || '';
      const rolesAndResponsibilities = e.rolesAndResponsibilities || e.description || '';
      const jobSummary = e.jobSummary || '';
      return {
        id: e.id || `exp_${idx}`,
        designation,
        title: designation,
        companyName,
        company: companyName,
        startDate: e.startDate ? String(e.startDate).substring(0, 10) : '',
        endDate: e.endDate ? String(e.endDate).substring(0, 10) : '',
        isCurrentJob: Boolean(e.isCurrentJob ?? e.isCurrent),
        isCurrent: Boolean(e.isCurrent ?? e.isCurrentJob),
        location: e.location || '',
        noticePeriod: e.noticePeriod || '',
        jobSummary,
        rolesAndResponsibilities,
        description: rolesAndResponsibilities || jobSummary,
      };
    });

    const rawEdu = this.parseArrayField(c.education);
    const normalizedEdu = rawEdu.map((ed: any, idx: number) => {
      const degree = ed.degree || ed.degree_title || '';
      const institution = ed.institution || '';
      const endYear = ed.endYear || ed.year || '';
      const grade = ed.grade || ed.result || '';
      return {
        id: ed.id || `edu_${idx}`,
        degree,
        degree_title: degree,
        institution,
        fieldOfStudy: ed.fieldOfStudy || '',
        startYear: ed.startYear || '',
        endYear,
        year: endYear,
        grade,
        result: grade,
      };
    });

    const rawResumes = this.parseArrayField(c.resumes);
    let normalizedResumes = rawResumes.map((r: any, idx: number) => {
      const url = r.resumeUrl || r.url || c.resumeUrl || '';
      const defaultTitle = url ? url.split('/').pop() : `Resume_${idx + 1}.pdf`;
      return {
        id: r.id || `res_${idx}`,
        title: r.title || defaultTitle || 'Resume.pdf',
        resumeUrl: url,
        url: url,
        isDefault: Boolean(r.isDefault ?? (idx === 0)),
        uploadedAt: r.uploadedAt || r.created_at || new Date().toISOString(),
      };
    });

    if (normalizedResumes.length === 0 && c.resumeUrl) {
      const parts = c.resumeUrl.split('/');
      const title = parts[parts.length - 1] || 'Primary Resume.pdf';
      normalizedResumes.push({
        id: 'res_default',
        title,
        resumeUrl: c.resumeUrl,
        url: c.resumeUrl,
        isDefault: true,
        uploadedAt: new Date().toISOString(),
      });
    }

    const normalizedSkills = this.parseArrayField(c.skills)
      .map((s: any) => (typeof s === 'string' ? s.trim() : String(s?.name || s?.label || '').trim()))
      .filter(Boolean);

    const normalizedCerts = this.parseArrayField(c.certifications).map((cert: any, idx: number) => ({
      id: cert.id || `cert_${idx}`,
      title: cert.title || cert.name || '',
      issuingOrganization: cert.issuingOrganization || cert.issuingOrg || '',
      issueDate: cert.issueDate || '',
      expiryDate: cert.expiryDate || '',
      credentialUrl: cert.credentialUrl || '',
    }));

    const normalizedProjects = this.parseArrayField(c.projects).map((proj: any, idx: number) => ({
      id: proj.id || `proj_${idx}`,
      projectTitle: proj.projectTitle || proj.title || proj.name || '',
      client: proj.client || '',
      role: proj.role || '',
      projectDescription: proj.projectDescription || proj.description || '',
      technologies: this.parseArrayField(proj.technologies)
        .map((t: any) => String(t).trim())
        .filter(Boolean),
      projectUrl: proj.projectUrl || proj.url || '',
    }));

    const defaultResume = normalizedResumes.find((r) => r.isDefault) || normalizedResumes[0];
    const effectiveResumeUrl = c.resumeUrl || (defaultResume ? defaultResume.resumeUrl : undefined);

    return {
      id: c.id,
      userId: c.userId,
      headline: c.headline || 'Software Engineer',
      summary: c.summary || '',
      currentTitle: c.currentTitle || 'Engineer',
      experienceYears: c.experienceYears != null ? Number(c.experienceYears) : (normalizedExp.length > 0 ? Math.min(25, normalizedExp.length * 2) : 0),
      currentSalary: c.currentSalary !== null && c.currentSalary !== undefined && (c.currentSalary as any) !== '' ? Number(c.currentSalary) : undefined,
      expectedSalary: c.expectedSalary !== null && c.expectedSalary !== undefined && (c.expectedSalary as any) !== '' ? Number(c.expectedSalary) : undefined,
      noticePeriod: c.noticePeriod || 'Immediate',
      preferredLocations: this.parseArrayField(c.preferredLocations),
      resumeUrl: effectiveResumeUrl,
      resumes: normalizedResumes,
      savedJobIds: this.parseArrayField(c.savedJobIds),
      skills: normalizedSkills,
      user: c.user
        ? {
            email: c.user.email,
            firstName: c.user.firstName,
            lastName: c.user.lastName,
            phoneNumber: c.user.phoneNumber || undefined,
            avatarUrl: c.user.avatarUrl || undefined,
            isEmailVerified: c.user.isEmailVerified,
            isPhoneVerified: c.user.isPhoneVerified,
            lastLoginAt: c.user.lastLoginAt,
            createdAt: c.user.createdAt,
          }
        : undefined,
      experience: normalizedExp,
      education: normalizedEdu,
      certifications: normalizedCerts,
      projects: normalizedProjects,
      languages: this.parseArrayField(c.languages),
      socialLinks: this.parseObjectField(c.socialLinks),
      visibility: c.visibility || ProfileVisibility.PUBLIC,
      updatedAt: c.updatedAt,
      createdAt: c.createdAt,
    };
  }

  /**
   * Employer / Recruiter: Send candidate job opening invitation email
   */
  async inviteCandidate(
    dto: {
      tenantId?: string;
      candidateId?: string;
      candidateIds?: string[];
      candidateEmail?: string;
      candidateEmails?: string[];
      jobId?: string;
      jobTitle?: string;
      companyName?: string;
      location?: string;
      salary?: string;
      message?: string;
      subject?: string;
      cc?: string | string[];
      bcc?: string | string[];
    },
    currentUser?: any,
    authHeader?: string,
  ): Promise<{
    success: boolean;
    message: string;
    sentCount: number;
    failedCount: number;
    recipients: Array<{ email: string; name: string }>;
    inviteQuota?: { used: number; limit: number; remaining: number };
  }> {
    interface Target {
      email: string;
      name: string;
    }
    const targetsMap = new Map<string, Target>();

    // 1. Direct candidate emails
    const rawEmails: string[] = [
      ...(dto.candidateEmail ? [dto.candidateEmail] : []),
      ...(Array.isArray(dto.candidateEmails) ? dto.candidateEmails : []),
    ];
    for (const em of rawEmails) {
      const clean = em.trim().toLowerCase();
      if (clean && clean.includes('@')) {
        targetsMap.set(clean, { email: clean, name: clean.split('@')[0] });
      }
    }

    // 2. Candidate IDs (from Candidate entity or User entity)
    const rawIds: string[] = [
      ...(dto.candidateId ? [dto.candidateId] : []),
      ...(Array.isArray(dto.candidateIds) ? dto.candidateIds : []),
    ];
    if (rawIds.length > 0) {
      try {
        const candidates = await this.candidateRepo
          .createQueryBuilder('candidate')
          .innerJoinAndSelect('candidate.user', 'user')
          .where('candidate.id IN (:...ids) OR user.id IN (:...ids) OR user.email IN (:...ids)', { ids: rawIds })
          .getMany();

        for (const c of candidates) {
          if (c.user?.email) {
            const clean = c.user.email.toLowerCase();
            targetsMap.set(clean, {
              email: clean,
              name: `${c.user.firstName || ''} ${c.user.lastName || ''}`.trim() || clean.split('@')[0],
            });
          }
        }
      } catch (err) {
        // Fallback or partial
      }
    }

    // 3. Enrich missing names from user records
    if (targetsMap.size > 0) {
      try {
        const emails = Array.from(targetsMap.keys());
        const users = await this.userRepo
          .createQueryBuilder('user')
          .where('LOWER(user.email) IN (:...emails)', { emails })
          .getMany();
        for (const u of users) {
          const clean = u.email.toLowerCase();
          const t = targetsMap.get(clean);
          if (t && u.firstName) {
            t.name = `${u.firstName} ${u.lastName || ''}`.trim();
          }
        }
      } catch (err) {
        // ignore
      }
    }

    if (targetsMap.size === 0) {
      throw new BadRequestException('No valid candidate recipient email or ID provided for invitation.');
    }

    // Resolve Job Details
    let resolvedJobTitle = dto.jobTitle || 'Key Career Opportunity';
    let resolvedCompanyName = dto.companyName || '';
    let resolvedLocation = dto.location || '';
    let resolvedSalary = dto.salary || '';
    let resolvedJobUrl = 'https://jobs.camzytech.com/jobs';
    let jobTenantId: string | undefined;

    if (dto.jobId) {
      try {
        const job = await this.jobRepo.findOne({
          where: { id: dto.jobId },
          relations: { tenant: true },
        });
        if (job) {
          jobTenantId = job.tenantId || undefined;
          resolvedJobTitle = dto.jobTitle || job.title;
          resolvedCompanyName = dto.companyName || job.tenant?.name || resolvedCompanyName;
          resolvedLocation = dto.location || job.locationCity || job.locationCountry || (job.isRemote ? 'Remote' : '');
          if (!resolvedSalary && (job.salaryMin || job.salaryMax)) {
            resolvedSalary = `₹${(job.salaryMin ? Number(job.salaryMin) : 0).toLocaleString()} - ₹${(job.salaryMax ? Number(job.salaryMax) : 0).toLocaleString()}`;
          }
          resolvedJobUrl = `https://jobs.camzytech.com/jobs/${job.id}`;
        }
      } catch (err) {
        // ignore
      }
    }

    const authUser = currentUser?.id ? currentUser : await this.resolveUserFromAuthHeader(authHeader);
    const actingTenantId = dto.tenantId || authUser?.tenantId || jobTenantId;
    const targets = Array.from(targetsMap.values());

    // Enforce monthly Candidate Email Invite quota on subscription plan
    const quotaCheck = await this.subscriptionsService.checkCandidateInviteQuota(actingTenantId, targets.length);
    if (!quotaCheck.allowed) {
      throw new ForbiddenException(
        `Candidate email invite quota exceeded (Used ${quotaCheck.used}/${quotaCheck.limit}, Remaining ${quotaCheck.remaining}, Requested ${targets.length}). Please upgrade your subscription plan or purchase an invite add-on pack.`,
      );
    }

    // Fallback company name from authenticated user tenant
    if (!resolvedCompanyName && quotaCheck.tenantId) {
      try {
        const t = await this.tenantRepo.findOne({ where: { id: quotaCheck.tenantId } });
        if (t?.name) resolvedCompanyName = t.name;
      } catch (err) {
        // ignore
      }
    }
    if (!resolvedCompanyName) {
      resolvedCompanyName = 'Camzy Infotech Talent Team';
    }

    const recruiterName = authUser
      ? `${authUser.firstName || ''} ${authUser.lastName || ''}`.trim() || 'Hiring Recruiter'
      : 'Hiring Team';

    const defaultMsg =
      dto.message ||
      `We reviewed your profile on Camzy Jobs and were impressed by your background. We would like to invite you to consider this opportunity with ${resolvedCompanyName}.`;

    let sentCount = 0;
    let failedCount = 0;

    for (const target of targets) {
      try {
        const ok = await this.mailService.sendCandidateInviteEmail({
          toEmail: target.email,
          candidateName: target.name,
          recruiterName,
          companyName: resolvedCompanyName,
          jobTitle: resolvedJobTitle,
          jobUrl: resolvedJobUrl,
          location: resolvedLocation,
          salary: resolvedSalary,
          message: defaultMsg,
          subject: dto.subject,
          cc: dto.cc,
          bcc: dto.bcc,
        });
        if (ok) sentCount++;
        else failedCount++;
      } catch (err) {
        failedCount++;
      }
    }

    const updatedQuota = await this.subscriptionsService.recordCandidateInvitesUsed(quotaCheck.tenantId, sentCount);

    return {
      success: sentCount > 0,
      message: `Invitation successfully sent to ${sentCount} candidate(s)${failedCount > 0 ? ` (${failedCount} failed)` : ''}!`,
      sentCount,
      failedCount,
      recipients: targets,
      inviteQuota: {
        used: updatedQuota.used,
        limit: updatedQuota.limit,
        remaining: updatedQuota.remaining,
      },
    };
  }

  private extractResumeBasename(rawUrl?: string | null): string {
    if (!rawUrl || typeof rawUrl !== 'string') return '';
    const clean = rawUrl.split('?')[0].split('#')[0].trim();
    return clean ? path.basename(clean) : '';
  }

  private candidateOwnsFilename(candidate: Candidate | null | undefined, safeFilename: string): boolean {
    if (!candidate) return false;
    if (this.extractResumeBasename(candidate.resumeUrl) === safeFilename) {
      return true;
    }
    if (Array.isArray(candidate.resumes)) {
      return candidate.resumes.some(
        (r: any) =>
          this.extractResumeBasename(r?.resumeUrl) === safeFilename ||
          this.extractResumeBasename(r?.url) === safeFilename,
      );
    }
    return false;
  }

  /**
   * Verifies caller authentication & authorization before streaming/downloading any candidate resume.
   * Blocks unauthenticated direct links, cross-candidate snooping, and unauthorized employers.
   */
  async assertCanAccessResume(filename: string, authHeader?: string): Promise<void> {
    const safeFilename = path.basename((filename || '').split('?')[0].trim());
    if (!safeFilename) {
      throw new NotFoundException('Invalid resume filename.');
    }

    const token =
      authHeader && authHeader.toLowerCase().startsWith('bearer ')
        ? authHeader.slice(7).trim()
        : '';

    if (!token) {
      throw new UnauthorizedException('Authentication required to access candidate resumes.');
    }

    const currentUser = await this.authService.getCurrentUser(token);
    const role = String(currentUser.role || '').toUpperCase();

    if (role === UserRole.SUPER_ADMIN) {
      return;
    }

    if (role === UserRole.CANDIDATE) {
      const ownCandidate = await this.candidateRepo.findOne({ where: { userId: currentUser.id } });
      if (this.candidateOwnsFilename(ownCandidate, safeFilename)) {
        return;
      }

      if (ownCandidate) {
        const ownApps = await this.appRepo.find({
          where: { candidateId: ownCandidate.id },
          select: { id: true, resumeUrlSnapshot: true },
        });
        if (ownApps.some((a) => this.extractResumeBasename(a.resumeUrlSnapshot) === safeFilename)) {
          return;
        }
      }

      throw new ForbiddenException('You are not authorized to access another candidate’s resume.');
    }

    const employerRoles = new Set<string>([
      UserRole.COMPANY_ADMIN,
      UserRole.RECRUITER,
      UserRole.CONSULTANCY_ADMIN,
      UserRole.AGENCY_AGENT,
    ]);

    if (!employerRoles.has(role)) {
      throw new ForbiddenException('You are not authorized to access candidate resumes.');
    }

    if (!currentUser.tenantId) {
      throw new ForbiddenException('Employer company association required to access candidate resumes.');
    }

    const tenant = await this.tenantRepo.findOne({ where: { id: currentUser.tenantId } });
    if (!tenant || tenant.status !== TenantStatus.ACTIVE) {
      throw new ForbiddenException('Active company account required to access candidate resumes.');
    }

    // Check 1: Candidate applied to one of this company's jobs with this resume
    const tenantApplications = await this.appRepo
      .createQueryBuilder('app')
      .innerJoinAndSelect('app.job', 'job')
      .leftJoinAndSelect('app.candidate', 'cand')
      .where('job.tenantId = :tenantId', { tenantId: currentUser.tenantId })
      .getMany();

    const matchedApplicant = tenantApplications.some(
      (app) =>
        this.extractResumeBasename(app.resumeUrlSnapshot) === safeFilename ||
        this.candidateOwnsFilename(app.candidate, safeFilename),
    );
    if (matchedApplicant) {
      return;
    }

    // Check 2: Searchable Talent DB candidate (non-PRIVATE) + active Resume DB subscription
    const candidateMatches = await this.candidateRepo
      .createQueryBuilder('cand')
      .where('cand.resumeUrl LIKE :pattern OR CAST(cand.resumes AS CHAR) LIKE :pattern', {
        pattern: `%${safeFilename}%`,
      })
      .getMany();

    const owningCandidates = candidateMatches.filter((c) => this.candidateOwnsFilename(c, safeFilename));
    if (owningCandidates.length === 0) {
      throw new NotFoundException('Requested resume was not found.');
    }

    const hasSearchableCandidate = owningCandidates.some((c) => c.visibility !== ProfileVisibility.PRIVATE);
    if (!hasSearchableCandidate) {
      throw new ForbiddenException('This candidate’s resume is private.');
    }

    const sub = await this.subRepo.findOne({
      where: { tenantId: currentUser.tenantId },
      relations: { plan: true },
      order: { createdAt: 'DESC' },
    });

    const isActiveSub =
      sub &&
      sub.status === SubscriptionStatus.ACTIVE &&
      (!sub.currentPeriodEnd || new Date(sub.currentPeriodEnd).getTime() > Date.now());
    const resumeLimit = (sub?.plan?.maxResumeDownloads || 0) + (sub?.extraResumeDownloads || 0);

    if (!isActiveSub || resumeLimit <= 0) {
      throw new ForbiddenException(
        'An active subscription with Resume DB access is required to download candidate resumes.',
      );
    }
  }
}
