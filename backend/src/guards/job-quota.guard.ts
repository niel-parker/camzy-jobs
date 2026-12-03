import { Injectable, CanActivate, ExecutionContext, ForbiddenException } from '@nestjs/common';
import { JobsService } from '../jobs/jobs.service';

@Injectable()
export class JobQuotaGuard implements CanActivate {
  constructor(private readonly jobsService: JobsService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest();
    const authUser = await this.jobsService.resolveUserFromAuthHeader(request.headers?.authorization);
    const effectiveRole = authUser?.role || request.user?.role || 'COMPANY_ADMIN';

    // If user is Super Admin, bypass quota limit
    if (effectiveRole === 'SUPER_ADMIN') {
      return true;
    }

    const effectiveTenantId = authUser?.tenantId || request.user?.tenantId || request.body?.tenantId;
    if (!effectiveTenantId) {
      return true;
    }

    // Retrieve active jobs count for company
    const activeJobs = await this.jobsService.getActiveJobsCountForTenant(effectiveTenantId);
    const planMaxJobs = await this.jobsService.getPlanJobLimitForTenant(effectiveTenantId);

    if (activeJobs >= planMaxJobs) {
      throw new ForbiddenException(
        `Job posting quota exceeded! Your plan limit is ${planMaxJobs} active jobs. Upgrade your company subscription to post more.`
      );
    }

    return true;
  }
}

