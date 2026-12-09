import { Repository } from 'typeorm';
import { User } from '../users/entities/user.entity';
import { Tenant } from '../tenants/entities/tenant.entity';
import { Candidate } from '../candidates/entities/candidate.entity';
import { TenantSubscription } from '../subscriptions/entities/tenant-subscription.entity';
import { SubscriptionPlan } from '../subscriptions/entities/subscription-plan.entity';
import { RestrictedDomain } from '../admin/entities/restricted-domain.entity';
import { LoginActivity, LoginStatus, LoginMethod } from '../admin/entities/login-activity.entity';
import { DemoRequest } from '../admin/entities/demo-request.entity';
import { MailService } from '../mail/mail.service';
import { SmsService } from '../sms/sms.service';
import { AppConfigService } from '../admin/app-config.service';
export interface UserDto {
    id: string;
    email: string;
    firstName: string;
    lastName: string;
    role: 'SUPER_ADMIN' | 'COMPANY_ADMIN' | 'RECRUITER' | 'CONSULTANCY_ADMIN' | 'AGENCY_AGENT' | 'CANDIDATE';
    phoneNumber?: string;
    isEmailVerified?: boolean;
    isPhoneVerified?: boolean;
    lastLoginAt?: Date | string;
    createdAt?: Date | string;
    tenantId?: string;
    tenantName?: string;
    tenantType?: 'COMPANY' | 'CONSULTANCY';
    candidateId?: string;
    avatarUrl?: string;
}
export declare class AuthService {
    private readonly userRepo;
    private readonly tenantRepo;
    private readonly candidateRepo;
    private readonly subRepo;
    private readonly planRepo;
    private readonly domainRepo;
    private readonly activityRepo;
    private readonly demoRepo;
    private readonly mailService;
    private readonly smsService;
    private readonly appConfigService;
    private readonly logger;
    private otpStore;
    private twoFactorStore;
    constructor(userRepo: Repository<User>, tenantRepo: Repository<Tenant>, candidateRepo: Repository<Candidate>, subRepo: Repository<TenantSubscription>, planRepo: Repository<SubscriptionPlan>, domainRepo: Repository<RestrictedDomain>, activityRepo: Repository<LoginActivity>, demoRepo: Repository<DemoRequest>, mailService: MailService, smsService: SmsService, appConfigService: AppConfigService);
    private parseUserAgent;
    recordLoginActivity(data: {
        email: string;
        userId?: string | null;
        userName?: string | null;
        role?: string | null;
        status: LoginStatus | string;
        failureReason?: string | null;
        loginMethod?: LoginMethod | string;
        ipAddress?: string;
        userAgent?: string;
    }): Promise<void>;
    private maskEmail;
    private maskPhone;
    private authenticateUserCredentials;
    private dispatchTwoFactorOtpByChannel;
    private getActiveEmployerOtpChannels;
    login(email: string, rawPassword?: string, meta?: {
        ipAddress?: string;
        userAgent?: string;
    }): Promise<{
        accessToken: string;
        user: UserDto;
    }>;
    employerLogin(email: string, rawPassword?: string, meta?: {
        ipAddress?: string;
        userAgent?: string;
    }): Promise<{
        requiresTwoFactor: boolean;
        requiresChannelSelection: boolean;
        otpSent: boolean;
        challengeToken: `${string}-${string}-${string}-${string}-${string}`;
        availableChannels: ("EMAIL" | "SMS")[];
        emailChannelEnabled: boolean;
        smsChannelEnabled: boolean;
        hasEmail: boolean;
        hasPhone: boolean;
        message: string;
        maskedEmail: string;
        maskedPhone: string;
        emailDispatched: boolean;
        smsDispatched: boolean;
        expiresInSeconds: number;
    }>;
    sendEmployerTwoFactorOtp(challengeToken: string, channel: 'EMAIL' | 'SMS'): Promise<{
        success: boolean;
        channel: "EMAIL" | "SMS";
        maskedDestination: string;
        message: string;
        emailDispatched: boolean;
        smsDispatched: boolean;
        expiresInSeconds: number;
    }>;
    verifyEmployerTwoFactor(challengeToken: string, otpCode: string, meta?: {
        ipAddress?: string;
        userAgent?: string;
    }): Promise<{
        accessToken: string;
        user: UserDto;
    }>;
    resendEmployerTwoFactorOtp(challengeToken: string, requestedChannel?: 'EMAIL' | 'SMS'): Promise<{
        success: boolean;
        channel: "EMAIL" | "SMS";
        maskedDestination: string;
        message: string;
        emailDispatched: boolean;
        smsDispatched: boolean;
        expiresInSeconds: number;
    }>;
    checkDomainRestriction(emailOrDomain: string): Promise<{
        restricted: boolean;
        alreadyRegistered?: boolean;
        companyName?: string;
        domain: string;
        message?: string;
    }>;
    registerCompany(body: {
        companyName: string;
        industry?: string;
        companySize?: string;
        website?: string;
        taxId?: string;
        adminName?: string;
        adminEmail: string;
        adminPassword?: string;
        logoUrl?: string;
        description?: string;
        selectedPlan?: string;
        phone?: string;
        phoneNumber?: string;
        mobileNumber?: string;
        emailOtp?: string;
        phoneOtp?: string;
        mobileOtp?: string;
        skipOtp?: boolean;
    }): Promise<{
        accessToken: string;
        user: UserDto;
        tenant: Tenant;
    }>;
    requestDemo(body: {
        name: string;
        email?: string;
        phone?: string;
        companyName?: string;
        hiresCount?: string;
        city?: string;
        source?: string;
    }): Promise<{
        success: boolean;
        message: string;
        demoRequest: DemoRequest;
    }>;
    submitContactUs(body: {
        name: string;
        email: string;
        phone?: string;
        subject?: string;
        message: string;
    }): Promise<{
        success: boolean;
        message: string;
        inquiryId: string;
    }>;
    requestPasswordResetOtp(identifier: string): Promise<{
        success: boolean;
        message: string;
        expiresInSeconds: number;
        isEmail: boolean;
        smsDispatched: boolean;
    }>;
    resetPassword(body: {
        email?: string;
        identifier?: string;
        otp: string;
        newPassword: string;
    }): Promise<{
        success: boolean;
        message: string;
        user: UserDto;
        accessToken: string;
    }>;
    registerCandidate(body: {
        fullName: string;
        email: string;
        password?: string;
        headline?: string;
        experienceLevel?: string;
        expectedSalary?: string;
        skills?: string;
    }): Promise<{
        accessToken: string;
        user: UserDto;
    }>;
    getCurrentUser(token?: string): Promise<UserDto>;
    requestOtp(identifier: string): Promise<{
        success: boolean;
        message: string;
        expiresInSeconds: number;
        isEmail: boolean;
        smsDispatched: boolean;
    }>;
    verifyOtp(identifier: string, otpCode: string, meta?: {
        ipAddress?: string;
        userAgent?: string;
        userId?: string;
    }): Promise<{
        accessToken: string;
        user: UserDto;
        isNewAccount: boolean;
        message: string;
    }>;
    sendJobShareEmail(body: {
        toEmail: string;
        senderName?: string;
        jobTitle: string;
        companyName?: string;
        jobUrl: string;
        personalNote?: string;
    }): Promise<{
        success: boolean;
        message: string;
    }>;
    private mapToDto;
}
