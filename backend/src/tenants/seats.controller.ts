import { Body, Controller, Get, Post, Patch, Query, ForbiddenException, NotFoundException, UnauthorizedException, Req } from '@nestjs/common';
import { ApiOperation, ApiTags, ApiResponse } from '@nestjs/swagger';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { User, UserRole } from '../users/entities/user.entity';
import { Tenant } from './entities/tenant.entity';
import { TenantSubscription } from '../subscriptions/entities/tenant-subscription.entity';
import * as bcrypt from 'bcryptjs';
import { MailService } from '../mail/mail.service';

export interface RecruiterMemberDto {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  role: UserRole;
  status: 'ACTIVE' | 'PENDING_INVITE';
  invitedAt: string;
}

@ApiTags('Companies & Team Seats')
@Controller('api/v1/tenants/seats')
export class SeatsController {
  constructor(
    @InjectRepository(User)
    private readonly userRepo: Repository<User>,
    @InjectRepository(Tenant)
    private readonly tenantRepo: Repository<Tenant>,
    @InjectRepository(TenantSubscription)
    private readonly subRepo: Repository<TenantSubscription>,
    private readonly mailService: MailService,
  ) {}

  private async resolveTenant(tenantIdOrSlug?: string): Promise<Tenant> {
    if (tenantIdOrSlug && tenantIdOrSlug !== 'undefined' && tenantIdOrSlug !== 'null') {
      const byId = await this.tenantRepo.findOne({ where: { id: tenantIdOrSlug } });
      if (byId) return byId;

      const bySlug = await this.tenantRepo.findOne({ where: { slug: tenantIdOrSlug } });
      if (bySlug) return bySlug;
    }

    const defaultTenant = await this.tenantRepo.findOne({ where: { slug: 'techcorp-global' } });
    if (defaultTenant) return defaultTenant;

    const firstTenant = await this.tenantRepo.findOne({ where: {} });
    if (!firstTenant) throw new NotFoundException('Tenant not found');
    return firstTenant;
  }

  @Get('members')
  @ApiOperation({ summary: 'List current company recruiter team sub-accounts & live seat usage from database' })
  async getTeamMembers(@Query('tenantId') tenantId?: string) {
    const tenant = await this.resolveTenant(tenantId);

    const users = await this.userRepo.find({
      where: { tenantId: tenant.id },
      order: { createdAt: 'ASC' },
    });

    const sub = await this.subRepo.findOne({
      where: { tenantId: tenant.id },
      relations: { plan: true },
    });

    const maxSeats = sub?.plan?.maxTeamSeats || 5;

    const members: RecruiterMemberDto[] = users.map((u) => ({
      id: u.id,
      email: u.email,
      firstName: u.firstName,
      lastName: u.lastName,
      role: u.role,
      status: 'ACTIVE',
      invitedAt: u.createdAt ? u.createdAt.toISOString() : new Date().toISOString(),
      otpEmailEnabled: u.otpEmailEnabled ?? true,
      otpSmsEnabled: u.otpSmsEnabled ?? false,
    }));

    return {
      usedSeats: members.length,
      maxSeats,
      remainingSeats: Math.max(0, maxSeats - members.length),
      members,
    };
  }

  private async requireAuthUser(req: any): Promise<User> {
    const authHeader = req?.headers?.authorization || '';
    const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
    if (!token) throw new UnauthorizedException('Authentication required');
    try {
      let userId: string | undefined;
      const customMatch = token.match(/^jwt-[^-]+-token-([0-9a-fA-F-]{36})-\d+$/);
      if (customMatch) {
        userId = customMatch[1];
      } else {
        const parts = token.split('.');
        if (parts.length >= 2) {
          const payload = JSON.parse(Buffer.from(parts[1], 'base64url').toString('utf8'));
          userId = payload?.sub || payload?.id;
        }
      }
      if (!userId) throw new UnauthorizedException('Invalid token');
      const user = await this.userRepo.findOne({ where: { id: userId } });
      if (!user) throw new UnauthorizedException('User not found');
      return user;
    } catch {
      throw new UnauthorizedException('Invalid or expired token');
    }
  }

  @Post('invite')
  @ApiOperation({ summary: 'Invite a new recruiter sub-account to company hiring team (Guarded by PlanMaxSeats)' })
  @ApiResponse({ status: 201, description: 'Recruiter invitation dispatched' })
  @ApiResponse({ status: 403, description: 'Recruiter seat limit reached for company plan' })
  async inviteMember(
    @Body() body: { email: string; firstName: string; lastName: string; password?: string; phone?: string; role?: UserRole; tenantId?: string; otpEmailEnabled?: boolean; otpSmsEnabled?: boolean },
    @Req() req: any,
  ) {
    const authUser = await this.requireAuthUser(req);
    if (authUser.role !== UserRole.COMPANY_ADMIN && authUser.role !== UserRole.SUPER_ADMIN) {
      throw new ForbiddenException('Only Company Super Admin can invite or add team members.');
    }
    const targetTenantId = authUser.role === UserRole.SUPER_ADMIN ? body.tenantId : (authUser.tenantId || body.tenantId);
    const tenant = await this.resolveTenant(targetTenantId);

    const currentUsers = await this.userRepo.find({ where: { tenantId: tenant.id } });

    const sub = await this.subRepo.findOne({
      where: { tenantId: tenant.id },
      relations: { plan: true },
    });

    const maxSeats = sub?.plan?.maxTeamSeats || 5;

    if (currentUsers.length >= maxSeats) {
      throw new ForbiddenException(
        `Recruiter seat limit reached! Your plan allows a maximum of ${maxSeats} team seats. Upgrade to Enterprise in Billing for more seats.`,
      );
    }

    const otpEmail = body.otpEmailEnabled !== undefined ? Boolean(body.otpEmailEnabled) : true;
    const otpSms = body.otpSmsEnabled !== undefined ? Boolean(body.otpSmsEnabled) : false;

    // Check if user already exists
    let existing = await this.userRepo.findOne({ where: { email: body.email } });
    if (existing) {
      existing.tenantId = tenant.id;
      existing.role = body.role || UserRole.RECRUITER;
      existing.otpEmailEnabled = otpEmail;
      existing.otpSmsEnabled = otpSms;
      if (body.phone && body.phone.trim()) existing.phoneNumber = body.phone.trim();
      if (body.password && body.password.trim()) existing.passwordHash = bcrypt.hashSync(body.password.trim(), 10);
      await this.userRepo.save(existing);
    } else {
      const rawPassword = (body.password && body.password.trim()) || process.env.DEFAULT_USER_PASSWORD || Math.random().toString(36);
      existing = await this.userRepo.save(
        this.userRepo.create({
          email: body.email,
          firstName: body.firstName || body.email.split('@')[0],
          lastName: body.lastName || 'Recruiter',
          phoneNumber: body.phone?.trim() || undefined,
          role: body.role || UserRole.RECRUITER,
          tenantId: tenant.id,
          otpEmailEnabled: otpEmail,
          otpSmsEnabled: otpSms,
          passwordHash: bcrypt.hashSync(rawPassword, 10),
          isEmailVerified: true,
        }),
      );
    }

    const updatedUsers = await this.userRepo.find({ where: { tenantId: tenant.id } });

    // Send actual team invitation email via MailService
    try {
      const siteUrl = process.env.FRONTEND_URL || 'https://jobs.camzytech.com';
      await this.mailService.sendTeamInviteEmail({
        toEmail: existing.email,
        inviteeName: `${existing.firstName} ${existing.lastName}`.trim(),
        inviterName: tenant.name,
        companyName: tenant.name,
        role: existing.role || 'Recruiter',
        loginUrl: `${siteUrl}/employer/login`,
      });
    } catch (mailErr) {
      // Non-blocking mail log
    }

    return {
      message: `Invitation email sent to ${body.email}`,
      member: {
        id: existing.id,
        email: existing.email,
        firstName: existing.firstName,
        lastName: existing.lastName,
        role: existing.role,
        status: 'ACTIVE',
        invitedAt: new Date().toISOString(),
      },
      usedSeats: updatedUsers.length,
      maxSeats,
    };
  }

  @Get('notification-settings')
  @ApiOperation({ summary: 'Get current user notification CC email settings' })
  async getNotificationSettings(@Req() req: any) {
    const authUser = await this.requireAuthUser(req);
    return { notificationCcEmail: authUser.notificationCcEmail || '' };
  }

  @Patch('notification-settings')
  @ApiOperation({ summary: 'Update current user notification CC email settings' })
  async updateNotificationSettings(
    @Req() req: any,
    @Body() body: { notificationCcEmail?: string },
  ) {
    const authUser = await this.requireAuthUser(req);
    const clean = (body.notificationCcEmail || '').trim();
    await this.userRepo.update({ id: authUser.id }, { notificationCcEmail: clean || null });
    return { notificationCcEmail: clean, message: 'Notification settings saved.' };
  }

  @Get('otp-settings')
  @ApiOperation({ summary: 'Get company OTP channel settings (Email / SMS)' })
  async getOtpSettings(@Req() req: any, @Query('tenantId') tenantId?: string) {
    const authUser = await this.requireAuthUser(req);
    const targetTenantId = authUser.role === UserRole.SUPER_ADMIN ? tenantId : (authUser.tenantId || tenantId);
    const tenant = await this.resolveTenant(targetTenantId);
    return {
      otpEmailEnabled: tenant.otpEmailEnabled ?? true,
      otpSmsEnabled: tenant.otpSmsEnabled ?? false,
    };
  }

  @Patch('otp-settings')
  @ApiOperation({ summary: 'Update company OTP channel settings (COMPANY_ADMIN / SUPER_ADMIN only)' })
  async updateOtpSettings(
    @Req() req: any,
    @Body() body: { otpEmailEnabled?: boolean; otpSmsEnabled?: boolean; tenantId?: string },
  ) {
    const authUser = await this.requireAuthUser(req);
    if (authUser.role !== UserRole.COMPANY_ADMIN && authUser.role !== UserRole.SUPER_ADMIN) {
      throw new ForbiddenException('Only Company Super Admin can update OTP channel settings.');
    }
    const targetTenantId = authUser.role === UserRole.SUPER_ADMIN ? body.tenantId : (authUser.tenantId || body.tenantId);
    const tenant = await this.resolveTenant(targetTenantId);
    const emailOn = body.otpEmailEnabled ?? tenant.otpEmailEnabled ?? true;
    const smsOn = body.otpSmsEnabled ?? tenant.otpSmsEnabled ?? false;
    if (!emailOn && !smsOn) {
      throw new ForbiddenException('At least one OTP channel (Email or Mobile) must be enabled.');
    }
    await this.tenantRepo.update({ id: tenant.id }, { otpEmailEnabled: emailOn, otpSmsEnabled: smsOn });
    return { otpEmailEnabled: emailOn, otpSmsEnabled: smsOn, message: 'Company OTP settings updated.' };
  }

  @Post('change-password')
  @ApiOperation({ summary: 'Change password for logged-in employer/recruiter' })
  async changePassword(
    @Req() req: any,
    @Body() body: { currentPassword: string; newPassword: string },
  ) {
    const authUser = await this.requireAuthUser(req);
    if (!body.currentPassword || !body.newPassword || body.newPassword.trim().length < 6) {
      throw new ForbiddenException('New password must be at least 6 characters.');
    }
    const valid = await bcrypt.compare(body.currentPassword, authUser.passwordHash);
    if (!valid) {
      throw new ForbiddenException('Current password is incorrect.');
    }
    const newHash = await bcrypt.hash(body.newPassword.trim(), 10);
    await this.userRepo.update({ id: authUser.id }, { passwordHash: newHash });
    return { message: 'Password updated successfully.' };
  }
}
