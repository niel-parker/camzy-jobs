import { Injectable, NotFoundException, BadRequestException, ForbiddenException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { ApplicationStage, JobApplication } from './entities/job-application.entity';
import { ExternalApplyClick } from './entities/external-apply-click.entity';
import { JobPosting, JobStatus } from '../jobs/entities/job-posting.entity';
import { Candidate } from '../candidates/entities/candidate.entity';
import { User, UserRole } from '../users/entities/user.entity';
import { MailService } from '../mail/mail.service';

export interface ApplicationDto {
  id: string;
  jobId: string;
  jobTitle: string;
  companyName: string;
  companyLogo?: string;
  tenantId?: string;
  location?: string;
  employmentType?: string;
  category?: string;
  candidateId: string;
  candidateName: string;
  candidateEmail?: string;
  candidatePhone?: string;
  candidateHeadline: string;
  coverLetter?: string;
  resumeUrlSnapshot: string;
  answersJson?: Record<string, any>;
  stage: ApplicationStage;
  rating: number;
  createdAt: string;
}

export interface FindApplicationsOptions {
  jobId?: string;
  tenantId?: string;
  candidateId?: string;
  userId?: string;
  currentUser?: {
    id: string;
    role: string;
    tenantId?: string;
    candidateId?: string;
  } | null;
}

@Injectable()
export class ApplicationsService {
  constructor(
    @InjectRepository(JobApplication)
    private readonly appRepo: Repository<JobApplication>,
    @InjectRepository(ExternalApplyClick)
    private readonly externalClickRepo: Repository<ExternalApplyClick>,
    @InjectRepository(JobPosting)
    private readonly jobRepo: Repository<JobPosting>,
    @InjectRepository(Candidate)
    private readonly candidateRepo: Repository<Candidate>,
    @InjectRepository(User)
    private readonly userRepo: Repository<User>,
    private readonly mailService: MailService,
  ) {}

  async findAll(options: FindApplicationsOptions = {}): Promise<ApplicationDto[]> {
    const { jobId, tenantId, candidateId, userId, currentUser } = options;

    const qb = this.appRepo.createQueryBuilder('app')
      .leftJoinAndSelect('app.job', 'job')
      .leftJoinAndSelect('job.tenant', 'tenant')
      .leftJoinAndSelect('app.candidate', 'candidate')
      .leftJoinAndSelect('candidate.user', 'user');

    // 1. Candidate Role: Strictly isolate to current candidate's own applications
    if (currentUser?.role === UserRole.CANDIDATE || currentUser?.role === 'CANDIDATE') {
      const candId = currentUser.candidateId;
      const uId = currentUser.id;
      if (candId) {
        qb.where('(app.candidateId = :candId OR candidate.userId = :uId)', { candId, uId });
      } else {
        qb.where('candidate.userId = :uId', { uId });
      }
    }
    // 2. Employer Role: Strictly isolate to the employer's own company tenant
    else if (
      currentUser?.role === UserRole.COMPANY_ADMIN ||
      currentUser?.role === 'COMPANY_ADMIN' ||
      currentUser?.role === UserRole.RECRUITER ||
      currentUser?.role === 'RECRUITER'
    ) {
      const effectiveTenantId = currentUser.tenantId || tenantId;
      if (effectiveTenantId) {
        qb.where('(job.tenantId = :tenantId OR tenant.slug = :tenantId)', { tenantId: effectiveTenantId });
      } else {
        return [];
      }

      if (jobId) {
        qb.andWhere('app.jobId = :jobId', { jobId });
      }
    }
    // 3. Super Admin Role: Unrestricted, but respects optional filters
    else if (currentUser?.role === UserRole.SUPER_ADMIN || currentUser?.role === 'SUPER_ADMIN') {
      if (tenantId) {
        qb.andWhere('(job.tenantId = :tenantId OR tenant.slug = :tenantId)', { tenantId });
      }
      if (jobId) {
        qb.andWhere('app.jobId = :jobId', { jobId });
      }
      if (candidateId) {
        qb.andWhere('(app.candidateId = :candidateId OR candidate.userId = :candidateId)', { candidateId });
      }
      if (userId) {
        qb.andWhere('candidate.userId = :userId', { userId });
      }
    }
    // 4. Query-param based access (when caller is unauthenticated or SDK passing explicit parameters)
    else {
      let hasFilter = false;

      if (candidateId) {
        qb.andWhere('(app.candidateId = :candidateId OR candidate.userId = :candidateId)', { candidateId });
        hasFilter = true;
      } else if (userId) {
        qb.andWhere('candidate.userId = :userId', { userId });
        hasFilter = true;
      }

      if (tenantId) {
        qb.andWhere('(job.tenantId = :tenantId OR tenant.slug = :tenantId)', { tenantId });
        hasFilter = true;
      }

      if (jobId) {
        qb.andWhere('app.jobId = :jobId', { jobId });
        hasFilter = true;
      }

      // Safety guard: If completely unauthenticated and no filters supplied, NEVER leak all applications
      if (!hasFilter) {
        return [];
      }
    }

    qb.orderBy('app.createdAt', 'DESC');

    const apps = await qb.getMany();
    return apps.map((a) => this.mapToDto(a));
  }

  // Backwards compatibility wrapper
  async findAllByJob(jobId?: string): Promise<ApplicationDto[]> {
    return await this.findAll({ jobId });
  }

  async submitApplication(
    data: Partial<ApplicationDto> & { answersJson?: Record<string, any> },
    currentUser?: { id: string; role: string; candidateId?: string } | null,
  ): Promise<ApplicationDto> {
    const jobId = data.jobId;
    if (!jobId) {
      throw new BadRequestException('Job posting ID is required to apply.');
    }

    const job = await this.jobRepo.findOne({
      where: { id: jobId },
      relations: { tenant: true },
    });
    if (!job) {
      throw new NotFoundException(`Job posting with ID ${jobId} not found`);
    }

    // 1. Expired job should not accept applications
    const isExpired = job.status === JobStatus.EXPIRED || (job.expiresAt && new Date(job.expiresAt) <= new Date());
    if (isExpired) {
      throw new BadRequestException('This job posting has expired and is no longer accepting applications.');
    }

    // 2. Resolve Candidate strictly to the authenticated user or provided candidateId
    let targetCand: Candidate | null = null;
    const candIdentifier = data.candidateId || currentUser?.candidateId || currentUser?.id;

    if (candIdentifier) {
      targetCand = await this.candidateRepo.findOne({
        where: [{ id: candIdentifier }, { userId: candIdentifier }],
        relations: { user: true },
      });
    }

    if (!targetCand && currentUser?.id) {
      targetCand = await this.candidateRepo.findOne({
        where: { userId: currentUser.id },
        relations: { user: true },
      });

      if (!targetCand) {
        // Auto-create Candidate record for authenticated candidate user
        const newCand = this.candidateRepo.create({
          userId: currentUser.id,
          headline: 'Job Seeker',
          skills: [],
        });
        targetCand = await this.candidateRepo.save(newCand);
      }
    }

    if (!targetCand) {
      throw new BadRequestException('A valid candidate profile is required to submit an application.');
    }

    // 3. Prevent duplicate application to the same job by the same candidate
    const existing = await this.appRepo.findOne({
      where: { jobId: job.id, candidateId: targetCand.id },
    });
    if (existing) {
      return this.mapToDto(existing);
    }

    const newApp = this.appRepo.create({
      jobId: job.id,
      candidateId: targetCand.id,
      coverLetter: data.coverLetter || '',
      resumeUrlSnapshot: data.resumeUrlSnapshot || 'https://example.com/resumes/resume.pdf',
      answersJson: data.answersJson || {},
      stage: ApplicationStage.APPLIED,
      rating: 0,
    });

    const saved = await this.appRepo.save(newApp);
    await this.jobRepo
      .createQueryBuilder()
      .update(JobPosting)
      .set({ applicationsCount: () => 'applicationsCount + 1' })
      .where('id = :jobId', { jobId: job.id })
      .execute()
      .catch(() => {});

    const fullApp = await this.appRepo.findOne({
      where: { id: saved.id },
      relations: { job: { tenant: true }, candidate: { user: true } },
    });

    // Notify job poster (TO) + company COMPANY_ADMIN(s) & custom notificationCcEmail (CC)
    if (job.tenantId) {
      Promise.resolve().then(async () => {
        const companyAdmins = await this.userRepo.find({
          where: { tenantId: job.tenantId, role: UserRole.COMPANY_ADMIN },
        });
        const poster = job.postedByUserId
          ? await this.userRepo.findOne({ where: { id: job.postedByUserId } })
          : companyAdmins[0] || null;
        const toEmail = poster?.email || companyAdmins[0]?.email;
        if (!toEmail) return;

        const ccEmails: string[] = companyAdmins.map((a) => a.email).filter(Boolean);
        if (poster?.notificationCcEmail) {
          poster.notificationCcEmail
            .split(',')
            .map((e) => e.trim())
            .filter(Boolean)
            .forEach((e) => ccEmails.push(e));
        }

        const cand = fullApp?.candidate;
        const candName = cand?.user
          ? `${cand.user.firstName} ${cand.user.lastName}`.trim()
          : 'Candidate';
        const candEmail = cand?.user?.email || '';
        const candPhone = cand?.user?.phoneNumber || '';
        const candHeadline = cand?.headline || cand?.currentTitle || '';
        const expYears = cand?.experienceYears ?? 0;
        const expText = expYears > 0 ? `${expYears} Years` : 'Fresher';
        const curSal = Number(cand?.currentSalary || 0);
        const ctcText = curSal > 0
          ? (curSal >= 100000 ? `${(curSal / 100000).toFixed(2)} Lacs` : `₹${curSal.toLocaleString('en-IN')}`)
          : '00';
        const prefLocs = Array.isArray(cand?.preferredLocations) && cand.preferredLocations.length > 0
          ? cand.preferredLocations.join(', ')
          : '';
        const expList = Array.isArray(cand?.experience) ? cand.experience : [];
        const pastExpObj = expList.length > 1 ? expList[1] : expList[0];
        const pastExpText = pastExpObj
          ? `${pastExpObj.designation || 'Role'} at ${pastExpObj.companyName || 'Company'}`
          : '';
        const eduList = Array.isArray(cand?.education) ? cand.education : [];
        const eduObj = eduList[0];
        const eduText = eduObj
          ? `${eduObj.degree || ''}${eduObj.institution ? ` at ${eduObj.institution}` : ''}`
          : '';
        const skillsText = Array.isArray(cand?.skills) && cand.skills.length > 0 ? cand.skills.join(', ') : '';
        const jobLoc = [job.locationCity, job.locationState, job.locationCountry].filter(Boolean).join(', ');
        const daysAgo = job.createdAt ? Math.max(0, Math.floor((Date.now() - new Date(job.createdAt).getTime()) / 86400000)) : 0;
        const postedAgoText = daysAgo === 0 ? 'Posted today' : `Posted ${daysAgo} day${daysAgo > 1 ? 's' : ''} ago`;

        let resumeAttachment: { filename: string; content: Buffer } | null = null;
        const rawResumeUrl = saved.resumeUrlSnapshot || cand?.resumeUrl || '';
        if (rawResumeUrl && !rawResumeUrl.includes('example.com')) {
          try {
            if (/^https?:\/\//i.test(rawResumeUrl)) {
              const r = await fetch(rawResumeUrl);
              if (r.ok) {
                const buf = Buffer.from(await r.arrayBuffer());
                const fname = rawResumeUrl.split('/').pop()?.split('?')[0] || `${candName.replace(/\s+/g, '_')}_Resume.pdf`;
                resumeAttachment = { filename: fname, content: buf };
              }
            }
          } catch {}
        }

        const frontendUrl = process.env.FRONTEND_URL || 'https://jobs.camzytech.com';
        await this.mailService.sendApplicationNotificationEmail({
          toEmail,
          ccEmails,
          candidateName: candName,
          candidateEmail: candEmail,
          candidatePhone: candPhone,
          candidateHeadline: candHeadline,
          experienceText: expText,
          currentCtcText: ctcText,
          locationText: prefLocs,
          pastExperienceText: pastExpText,
          noticePeriodText: cand?.noticePeriod || '',
          educationText: eduText,
          skillsText,
          jobTitle: job.title,
          jobLocation: jobLoc,
          applicantsCount: (job.applicationsCount || 0) + 1,
          postedAgoText,
          companyName: fullApp?.job?.tenant?.name || 'Your Company',
          applicationUrl: `${frontendUrl}/employer/candidates/kanban`,
          candidateProfileUrl: cand?.id ? `${frontendUrl}/employer/candidates/${cand.id}` : undefined,
          resumeAttachment,
        });
      }).catch(() => {});
    }

    return this.mapToDto(fullApp || saved);
  }

  async updateStage(
    id: string,
    stage: ApplicationStage,
    rating?: number,
    currentUser?: { id: string; role: string; tenantId?: string } | null,
  ): Promise<ApplicationDto> {
    const app = await this.appRepo.findOne({
      where: { id },
      relations: { job: { tenant: true }, candidate: { user: true } },
    });

    if (!app) {
      throw new NotFoundException(`Application ${id} not found`);
    }

    // Authorization guard: Ensure employer only modifies applications for their own company
    if (
      currentUser?.role === UserRole.COMPANY_ADMIN ||
      currentUser?.role === 'COMPANY_ADMIN' ||
      currentUser?.role === UserRole.RECRUITER ||
      currentUser?.role === 'RECRUITER'
    ) {
      if (currentUser.tenantId && app.job?.tenantId !== currentUser.tenantId) {
        throw new ForbiddenException('You do not have permission to modify applications for another company.');
      }
    }

    app.stage = stage;
    if (rating !== undefined) app.rating = rating;

    await this.appRepo.save(app);
    return this.mapToDto(app);
  }

  private mapToDto(app: JobApplication): ApplicationDto {
    const candidateName = app.candidate?.user
      ? `${app.candidate.user.firstName} ${app.candidate.user.lastName}`.trim()
      : 'Candidate';
    const candidateEmail = app.candidate?.user?.email || '';
    const candidatePhone = app.candidate?.user?.phoneNumber || '';

    const companyName = app.job?.tenant?.name || (app.job as any)?.companyName || 'Hiring Company';
    const companyLogo = app.job?.tenant?.logoUrl || '';
    const tenantId = app.job?.tenantId || app.job?.tenant?.id || '';
    const location = [app.job?.locationCity, app.job?.locationState, app.job?.locationCountry]
      .filter(Boolean)
      .join(', ') || 'Remote';
    const employmentType = app.job?.employmentType || 'Full-time';
    const category = app.job?.category || 'General';

    const cand = app.candidate as any;
    const parseArr = (val: any): any[] => {
      if (Array.isArray(val)) return val;
      if (typeof val === 'string') {
        try { const parsed = JSON.parse(val); return Array.isArray(parsed) ? parsed : []; } catch { return []; }
      }
      return [];
    };
    const expArr = parseArr(cand?.experience);
    const projArr = parseArr(cand?.projects);
    const curCompany = expArr.find((e: any) => e.isCurrentJob || e.isCurrent)?.companyName || expArr[0]?.companyName || '';

    return {
      id: app.id,
      jobId: app.jobId,
      jobTitle: app.job?.title || 'Job Opening',
      companyName,
      companyLogo,
      tenantId,
      location,
      employmentType,
      category,
      candidateId: app.candidateId,
      candidateName,
      candidateEmail,
      candidatePhone,
      candidateHeadline: cand?.headline || 'Candidate',
      candidateDesignation: cand?.currentTitle || cand?.headline || '',
      candidateAddress: cand?.address || cand?.city || '',
      candidateCurrentSalary: cand?.currentSalary ?? '',
      candidateExpectedSalary: cand?.expectedSalary ?? '',
      candidateSkills: Array.isArray(cand?.skills) ? cand.skills.join(', ') : '',
      candidateLocation: Array.isArray(cand?.preferredLocations) ? cand.preferredLocations.join(', ') : '',
      candidateExperienceYears: cand?.experienceYears ?? '',
      candidateExperience: expArr.map((e: any) => `${e.designation || ''} at ${e.companyName || ''}`.trim()).filter(Boolean).join('; '),
      candidateProjects: projArr.map((p: any) => {
        const t = p.projectTitle || p.title || p.name || '';
        return t ? (p.client ? `${t} (${p.client})` : t) : '';
      }).filter(Boolean).join('; '),
      candidateCurrentCompany: curCompany,
      candidateNoticePeriod: cand?.noticePeriod || '',
      coverLetter: app.coverLetter || '',
      resumeUrlSnapshot: app.resumeUrlSnapshot || '',
      answersJson: app.answersJson || {},
      stage: app.stage || ApplicationStage.APPLIED,
      rating: app.rating || 0,
      createdAt: app.createdAt ? app.createdAt.toISOString() : new Date().toISOString(),
    } as any;
  }

  async recordExternalClick(data: {
    jobId: string;
    targetUrl?: string;
    candidateId?: string | null;
    candidateName?: string | null;
    candidateEmail?: string | null;
    ipAddress?: string;
    userAgent?: string;
  }) {
    const job = await this.jobRepo.findOne({ where: { id: data.jobId } });
    if (!job) throw new NotFoundException('Job not found');

    const ua = data.userAgent || '';
    const deviceType = /mobile|android|iphone|ipad/i.test(ua) ? (/ipad|tablet/i.test(ua) ? 'Tablet' : 'Mobile') : 'Desktop';
    const browser = /edg\//i.test(ua) ? 'Edge' : /chrome/i.test(ua) ? 'Chrome' : /safari/i.test(ua) ? 'Safari' : /firefox/i.test(ua) ? 'Firefox' : 'Other';
    const os = /windows/i.test(ua) ? 'Windows' : /mac os|macintosh/i.test(ua) ? 'macOS' : /android/i.test(ua) ? 'Android' : /iphone|ipad|ios/i.test(ua) ? 'iOS' : /linux/i.test(ua) ? 'Linux' : 'Other';

    const click = this.externalClickRepo.create({
      jobId: job.id,
      tenantId: job.tenantId || null,
      candidateId: data.candidateId || null,
      candidateName: data.candidateName || null,
      candidateEmail: data.candidateEmail || null,
      ipAddress: data.ipAddress || 'Unknown',
      userAgent: ua || 'Unknown',
      deviceType,
      browser,
      os,
      targetUrl: data.targetUrl || job.applyUrl || '',
    });
    return this.externalClickRepo.save(click);
  }

  async getExternalClicks(tenantId?: string, jobId?: string) {
    const qb = this.externalClickRepo
      .createQueryBuilder('c')
      .orderBy('c.createdAt', 'DESC')
      .take(200);
    if (tenantId) qb.andWhere('c.tenantId = :tenantId', { tenantId });
    if (jobId) qb.andWhere('c.jobId = :jobId', { jobId });

    const clicks = await qb.getMany();
    const jobIds = Array.from(new Set(clicks.map((c) => c.jobId).filter(Boolean)));
    const jobs = jobIds.length > 0 ? await this.jobRepo.createQueryBuilder('j').whereInIds(jobIds).getMany() : [];
    const jobMap = new Map(jobs.map((j) => [j.id, j.title]));

    const mapped = clicks.map((c) => ({
      ...c,
      jobTitle: jobMap.get(c.jobId) || 'Job Posting',
      createdAt: c.createdAt ? c.createdAt.toISOString() : new Date().toISOString(),
    }));

    return {
      identified: mapped.filter((c) => Boolean(c.candidateId || c.candidateEmail)),
      unknown: mapped.filter((c) => !c.candidateId && !c.candidateEmail),
    };
  }
}
