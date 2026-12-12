"use strict";
var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
var __metadata = (this && this.__metadata) || function (k, v) {
    if (typeof Reflect === "object" && typeof Reflect.metadata === "function") return Reflect.metadata(k, v);
};
var __param = (this && this.__param) || function (paramIndex, decorator) {
    return function (target, key) { decorator(target, key, paramIndex); }
};
var AuthService_1;
Object.defineProperty(exports, "__esModule", { value: true });
exports.AuthService = void 0;
const common_1 = require("@nestjs/common");
const typeorm_1 = require("@nestjs/typeorm");
const typeorm_2 = require("typeorm");
const bcrypt = require("bcryptjs");
const crypto = require("crypto");
const user_entity_1 = require("../users/entities/user.entity");
const tenant_entity_1 = require("../tenants/entities/tenant.entity");
const candidate_entity_1 = require("../candidates/entities/candidate.entity");
const tenant_subscription_entity_1 = require("../subscriptions/entities/tenant-subscription.entity");
const subscription_plan_entity_1 = require("../subscriptions/entities/subscription-plan.entity");
const subscription_helpers_1 = require("../subscriptions/subscription-helpers");
const restricted_domain_entity_1 = require("../admin/entities/restricted-domain.entity");
const login_activity_entity_1 = require("../admin/entities/login-activity.entity");
const demo_request_entity_1 = require("../admin/entities/demo-request.entity");
const mail_service_1 = require("../mail/mail.service");
const sms_service_1 = require("../sms/sms.service");
const app_config_service_1 = require("../admin/app-config.service");
const domain_check_helper_1 = require("./domain-check.helper");
let AuthService = AuthService_1 = class AuthService {
    constructor(userRepo, tenantRepo, candidateRepo, subRepo, planRepo, domainRepo, activityRepo, demoRepo, mailService, smsService, appConfigService) {
        this.userRepo = userRepo;
        this.tenantRepo = tenantRepo;
        this.candidateRepo = candidateRepo;
        this.subRepo = subRepo;
        this.planRepo = planRepo;
        this.domainRepo = domainRepo;
        this.activityRepo = activityRepo;
        this.demoRepo = demoRepo;
        this.mailService = mailService;
        this.smsService = smsService;
        this.appConfigService = appConfigService;
        this.logger = new common_1.Logger(AuthService_1.name);
        this.otpStore = new Map();
        this.twoFactorStore = new Map();
    }
    parseUserAgent(ua) {
        if (!ua) {
            return { browser: 'Browser / Direct API', os: 'Unknown OS', deviceType: 'Desktop' };
        }
        let browser = 'Browser';
        let os = 'Unknown OS';
        let deviceType = 'Desktop';
        if (/mobile/i.test(ua))
            deviceType = 'Mobile';
        else if (/tablet|ipad/i.test(ua))
            deviceType = 'Tablet';
        else
            deviceType = 'Desktop';
        if (/edg/i.test(ua))
            browser = 'Edge';
        else if (/opr|opera/i.test(ua))
            browser = 'Opera';
        else if (/chrome|crios/i.test(ua))
            browser = 'Chrome';
        else if (/firefox|fxios/i.test(ua))
            browser = 'Firefox';
        else if (/safari/i.test(ua))
            browser = 'Safari';
        else if (/postman/i.test(ua))
            browser = 'Postman';
        else if (/curl/i.test(ua))
            browser = 'cURL';
        if (/macintosh|mac os x/i.test(ua))
            os = 'macOS';
        else if (/windows nt 10/i.test(ua))
            os = 'Windows 10/11';
        else if (/windows/i.test(ua))
            os = 'Windows';
        else if (/android/i.test(ua))
            os = 'Android';
        else if (/iphone|ipad|ipod/i.test(ua))
            os = 'iOS';
        else if (/linux/i.test(ua))
            os = 'Linux';
        return { browser, os, deviceType };
    }
    async recordLoginActivity(data) {
        try {
            let rawIp = (data.ipAddress || '127.0.0.1').split(',')[0].trim();
            if (rawIp.startsWith('::ffff:'))
                rawIp = rawIp.replace('::ffff:', '');
            if (rawIp === '::1')
                rawIp = '127.0.0.1';
            let location = 'External Client';
            if (rawIp === '127.0.0.1' || rawIp === 'localhost') {
                location = 'Local Network / Dev';
            }
            else if (rawIp.startsWith('192.168.') || rawIp.startsWith('10.') || rawIp.startsWith('172.16.')) {
                location = 'Private Intranet';
            }
            const { browser, os, deviceType } = this.parseUserAgent(data.userAgent);
            const log = this.activityRepo.create({
                email: data.email,
                userId: data.userId || null,
                userName: data.userName || null,
                role: data.role || null,
                ipAddress: rawIp,
                userAgent: data.userAgent ? data.userAgent.slice(0, 500) : null,
                deviceType,
                browser,
                os,
                status: data.status,
                failureReason: data.failureReason || null,
                loginMethod: data.loginMethod || login_activity_entity_1.LoginMethod.PASSWORD,
                location,
            });
            await this.activityRepo.save(log);
        }
        catch (err) {
            console.error('Failed to log login activity:', err);
        }
    }
    maskEmail(email) {
        if (!email || !email.includes('@') || email.endsWith('@phoneuser.com'))
            return undefined;
        const [local, domain] = email.split('@');
        if (local.length <= 2)
            return `${local[0] || '*'}***@${domain}`;
        return `${local.slice(0, 2)}${'*'.repeat(Math.min(5, local.length - 2))}@${domain}`;
    }
    maskPhone(phone) {
        if (!phone)
            return undefined;
        const digits = phone.replace(/[^0-9]/g, '');
        if (digits.length < 4)
            return undefined;
        return `${'*'.repeat(Math.max(4, digits.length - 4))}${digits.slice(-4)}`;
    }
    async authenticateUserCredentials(email, rawPassword, meta) {
        if (!email || !rawPassword) {
            await this.recordLoginActivity({
                email: email || 'unknown',
                status: login_activity_entity_1.LoginStatus.FAILED,
                failureReason: 'Email address and password are required',
                loginMethod: login_activity_entity_1.LoginMethod.PASSWORD,
                ...meta,
            });
            throw new common_1.BadRequestException('Email address and password are required.');
        }
        const cleanEmail = email.toLowerCase().trim();
        const digitsOnly = cleanEmail.replace(/[^0-9]/g, '');
        const normalizedPhone = !cleanEmail.includes('@') && digitsOnly ? this.smsService.normalizeMobileNumber(cleanEmail) : '';
        let user = await this.userRepo.findOne({
            where: [
                { email: cleanEmail },
                { phoneNumber: cleanEmail },
                ...(digitsOnly ? [{ phoneNumber: digitsOnly }] : []),
                ...(normalizedPhone ? [{ phoneNumber: normalizedPhone }] : []),
            ],
            relations: { tenant: true },
        });
        if (!user && !cleanEmail.includes('@') && digitsOnly.length >= 10) {
            const allUsers = await this.userRepo.find({ relations: { tenant: true } });
            user =
                allUsers.find((u) => u.phoneNumber && u.phoneNumber.replace(/[^0-9]/g, '').endsWith(digitsOnly.slice(-10))) || null;
        }
        if (!user) {
            await this.recordLoginActivity({
                email: cleanEmail,
                status: login_activity_entity_1.LoginStatus.FAILED,
                failureReason: 'Account not found with this email',
                loginMethod: login_activity_entity_1.LoginMethod.PASSWORD,
                ...meta,
            });
            throw new common_1.UnauthorizedException('Invalid email or password.');
        }
        let isValidPassword = false;
        if (user.passwordHash) {
            if (user.passwordHash.startsWith('$2a$') || user.passwordHash.startsWith('$2b$') || user.passwordHash.startsWith('$2y$')) {
                isValidPassword = bcrypt.compareSync(rawPassword, user.passwordHash);
            }
            else {
                isValidPassword = user.passwordHash === rawPassword;
            }
        }
        if (!isValidPassword) {
            await this.recordLoginActivity({
                email: cleanEmail,
                userId: user.id,
                userName: `${user.firstName || ''} ${user.lastName || ''}`.trim(),
                role: user.role,
                status: login_activity_entity_1.LoginStatus.FAILED,
                failureReason: 'Invalid password provided',
                loginMethod: login_activity_entity_1.LoginMethod.PASSWORD,
                ...meta,
            });
            throw new common_1.UnauthorizedException('Invalid email or password.');
        }
        if (user.status !== user_entity_1.UserStatus.ACTIVE) {
            const reason = user.status === user_entity_1.UserStatus.SUSPENDED
                ? 'Your account has been suspended by an administrator.'
                : user.status === user_entity_1.UserStatus.BANNED
                    ? 'Your account has been banned.'
                    : 'Your account has been deactivated.';
            await this.recordLoginActivity({
                email: cleanEmail,
                userId: user.id,
                userName: `${user.firstName || ''} ${user.lastName || ''}`.trim(),
                role: user.role,
                status: login_activity_entity_1.LoginStatus.FAILED,
                failureReason: reason,
                loginMethod: login_activity_entity_1.LoginMethod.PASSWORD,
                ...meta,
            });
            throw new common_1.UnauthorizedException(reason);
        }
        return user;
    }
    async dispatchTwoFactorOtpByChannel(user, otpCode, channel) {
        let emailDispatched = false;
        let smsDispatched = false;
        if (channel === 'EMAIL') {
            if (!user.email || !user.email.includes('@') || user.email.endsWith('@phoneuser.com')) {
                throw new common_1.BadRequestException('No deliverable email address is registered on this account.');
            }
            emailDispatched = await this.mailService.sendOtpEmail(user.email, otpCode);
            if (!emailDispatched) {
                this.logger.warn(`Employer 2FA Email dispatch failed for ${user.email}`);
                throw new common_1.BadRequestException('Failed to dispatch Email OTP. Please try again or use another active option.');
            }
        }
        else if (channel === 'SMS') {
            const normalized = user.phoneNumber ? this.smsService.normalizeMobileNumber(user.phoneNumber) : '';
            if (!normalized || normalized.length < 10) {
                throw new common_1.BadRequestException('No valid mobile number is registered on this account for SMS OTP.');
            }
            const smsRes = await this.smsService.sendOtpSms(user.phoneNumber, otpCode);
            smsDispatched = smsRes.success;
            if (!smsRes.success) {
                this.logger.warn(`Employer 2FA SMS dispatch warning for ${user.phoneNumber}: ${smsRes.error || smsRes.message}`);
                throw new common_1.BadRequestException(smsRes.message || 'Failed to dispatch SMS OTP. Please verify your mobile number.');
            }
        }
        else {
            throw new common_1.BadRequestException('Invalid OTP delivery channel.');
        }
        return { emailDispatched, smsDispatched };
    }
    getActiveEmployerOtpChannels() {
        const cfg = this.appConfigService.getAppConfig();
        const emailChannelEnabled = cfg.employerOtpEmailEnabled !== false;
        const smsChannelEnabled = cfg.employerOtpSmsEnabled !== false;
        const availableChannels = [];
        if (emailChannelEnabled)
            availableChannels.push('EMAIL');
        if (smsChannelEnabled)
            availableChannels.push('SMS');
        if (availableChannels.length === 0) {
            availableChannels.push('EMAIL');
        }
        return { emailChannelEnabled, smsChannelEnabled, availableChannels };
    }
    async login(email, rawPassword, meta) {
        const cleanEmail = (email || '').toLowerCase().trim();
        const user = await this.authenticateUserCredentials(email, rawPassword, meta);
        user.lastLoginAt = new Date();
        await this.userRepo.save(user);
        await this.recordLoginActivity({
            email: cleanEmail || user.email,
            userId: user.id,
            userName: `${user.firstName || ''} ${user.lastName || ''}`.trim(),
            role: user.role,
            status: login_activity_entity_1.LoginStatus.SUCCESS,
            loginMethod: login_activity_entity_1.LoginMethod.PASSWORD,
            ...meta,
        });
        const dto = await this.mapToDto(user);
        return {
            accessToken: `jwt-user-token-${user.id}-${Date.now()}`,
            user: dto,
        };
    }
    async employerLogin(email, rawPassword, meta) {
        const user = await this.authenticateUserCredentials(email, rawPassword, meta);
        const challengeToken = crypto.randomUUID();
        const expiresAt = Date.now() + 5 * 60 * 1000;
        const { emailChannelEnabled, smsChannelEnabled, availableChannels } = this.getActiveEmployerOtpChannels();
        const hasEmail = Boolean(user.email && user.email.includes('@') && !user.email.endsWith('@phoneuser.com'));
        const hasPhone = Boolean(user.phoneNumber && this.smsService.normalizeMobileNumber(user.phoneNumber).length >= 10);
        this.twoFactorStore.set(challengeToken, {
            userId: user.id,
            email: user.email,
            phoneNumber: user.phoneNumber,
            otpCode: null,
            selectedChannel: null,
            expiresAt,
            attempts: 0,
        });
        this.logger.log(`[Employer 2FA Challenge] Password verified for ${user.email} (${user.id}). Awaiting OTP medium choice (active=${availableChannels.join(',')}).`);
        return {
            requiresTwoFactor: true,
            requiresChannelSelection: true,
            otpSent: false,
            challengeToken,
            availableChannels,
            emailChannelEnabled,
            smsChannelEnabled,
            hasEmail,
            hasPhone,
            message: 'Credentials verified! Choose where you would like to receive your 6-digit login OTP.',
            maskedEmail: this.maskEmail(user.email),
            maskedPhone: this.maskPhone(user.phoneNumber),
            emailDispatched: false,
            smsDispatched: false,
            expiresInSeconds: 300,
        };
    }
    async sendEmployerTwoFactorOtp(challengeToken, channel) {
        if (!challengeToken) {
            throw new common_1.BadRequestException('2FA challenge session is required.');
        }
        const normalizedChannel = String(channel || '').toUpperCase();
        if (normalizedChannel !== 'EMAIL' && normalizedChannel !== 'SMS') {
            throw new common_1.BadRequestException('Please select a valid OTP medium (Email or SMS).');
        }
        const challenge = this.twoFactorStore.get(challengeToken);
        if (!challenge || Date.now() > challenge.expiresAt) {
            if (challenge)
                this.twoFactorStore.delete(challengeToken);
            throw new common_1.UnauthorizedException('2FA session expired. Please re-enter your username and password.');
        }
        const { availableChannels } = this.getActiveEmployerOtpChannels();
        if (!availableChannels.includes(normalizedChannel)) {
            throw new common_1.BadRequestException(`${normalizedChannel} OTP is disabled by platform administrator.`);
        }
        const user = await this.userRepo.findOne({ where: { id: challenge.userId } });
        if (!user) {
            this.twoFactorStore.delete(challengeToken);
            throw new common_1.NotFoundException('User account not found.');
        }
        const otpCode = Math.floor(100000 + Math.random() * 900000).toString();
        const { emailDispatched, smsDispatched } = await this.dispatchTwoFactorOtpByChannel(user, otpCode, normalizedChannel);
        challenge.otpCode = otpCode;
        challenge.selectedChannel = normalizedChannel;
        challenge.expiresAt = Date.now() + 5 * 60 * 1000;
        challenge.attempts = 0;
        const maskedDestination = normalizedChannel === 'EMAIL' ? this.maskEmail(user.email) : this.maskPhone(user.phoneNumber);
        this.logger.log(`[Employer 2FA Send] Dispatched ${normalizedChannel} OTP for ${user.email} (${user.id}).`);
        return {
            success: true,
            channel: normalizedChannel,
            maskedDestination,
            message: `6-digit verification OTP sent via ${normalizedChannel === 'EMAIL' ? 'Email' : 'SMS'} to ${maskedDestination || 'your registered contact'}.`,
            emailDispatched,
            smsDispatched,
            expiresInSeconds: 300,
        };
    }
    async verifyEmployerTwoFactor(challengeToken, otpCode, meta) {
        if (!challengeToken || !otpCode || !otpCode.trim()) {
            throw new common_1.BadRequestException('Verification challenge and 6-digit OTP code are required.');
        }
        const challenge = this.twoFactorStore.get(challengeToken);
        if (!challenge) {
            throw new common_1.UnauthorizedException('Invalid or expired 2FA session. Please log in again with your username and password.');
        }
        if (!challenge.otpCode) {
            throw new common_1.BadRequestException('Please choose where to receive your OTP first.');
        }
        if (Date.now() > challenge.expiresAt) {
            this.twoFactorStore.delete(challengeToken);
            throw new common_1.UnauthorizedException('2FA OTP has expired. Please log in again to receive a new verification code.');
        }
        challenge.attempts += 1;
        if (challenge.attempts > 5) {
            this.twoFactorStore.delete(challengeToken);
            throw new common_1.UnauthorizedException('Too many invalid OTP attempts. Please sign in again with your username and password.');
        }
        if (otpCode.trim() !== challenge.otpCode) {
            await this.recordLoginActivity({
                email: challenge.email,
                userId: challenge.userId,
                status: login_activity_entity_1.LoginStatus.FAILED,
                failureReason: 'Invalid employer 2FA OTP code',
                loginMethod: login_activity_entity_1.LoginMethod.OTP,
                ...meta,
            });
            throw new common_1.UnauthorizedException('Invalid OTP verification code. Please check your Email/SMS and try again.');
        }
        this.twoFactorStore.delete(challengeToken);
        const user = await this.userRepo.findOne({
            where: { id: challenge.userId },
            relations: { tenant: true },
        });
        if (!user || user.status !== user_entity_1.UserStatus.ACTIVE) {
            throw new common_1.UnauthorizedException('Your account is deactivated, suspended, or no longer available.');
        }
        user.lastLoginAt = new Date();
        await this.userRepo.save(user);
        await this.recordLoginActivity({
            email: user.email,
            userId: user.id,
            userName: `${user.firstName || ''} ${user.lastName || ''}`.trim(),
            role: user.role,
            status: login_activity_entity_1.LoginStatus.SUCCESS,
            loginMethod: login_activity_entity_1.LoginMethod.OTP,
            ...meta,
        });
        const dto = await this.mapToDto(user);
        return {
            accessToken: `jwt-user-token-${user.id}-${Date.now()}`,
            user: dto,
        };
    }
    async resendEmployerTwoFactorOtp(challengeToken, requestedChannel) {
        if (!challengeToken) {
            throw new common_1.BadRequestException('2FA challenge session is required.');
        }
        const challenge = this.twoFactorStore.get(challengeToken);
        if (!challenge || Date.now() > challenge.expiresAt) {
            if (challenge)
                this.twoFactorStore.delete(challengeToken);
            throw new common_1.UnauthorizedException('2FA session expired. Please re-enter your username and password.');
        }
        const { availableChannels } = this.getActiveEmployerOtpChannels();
        const targetChannel = ((requestedChannel || challenge.selectedChannel || availableChannels[0]) || '').toUpperCase();
        if (!availableChannels.includes(targetChannel)) {
            throw new common_1.BadRequestException(`${targetChannel} OTP is disabled by platform administrator.`);
        }
        const user = await this.userRepo.findOne({ where: { id: challenge.userId } });
        if (!user) {
            this.twoFactorStore.delete(challengeToken);
            throw new common_1.NotFoundException('User account not found.');
        }
        const newOtp = Math.floor(100000 + Math.random() * 900000).toString();
        const { emailDispatched, smsDispatched } = await this.dispatchTwoFactorOtpByChannel(user, newOtp, targetChannel);
        challenge.otpCode = newOtp;
        challenge.selectedChannel = targetChannel;
        challenge.expiresAt = Date.now() + 5 * 60 * 1000;
        challenge.attempts = 0;
        const maskedDestination = targetChannel === 'EMAIL' ? this.maskEmail(user.email) : this.maskPhone(user.phoneNumber);
        this.logger.log(`[Employer 2FA Resend] New ${targetChannel} OTP dispatched for ${user.email}.`);
        return {
            success: true,
            channel: targetChannel,
            maskedDestination,
            message: `A new 6-digit verification OTP has been sent via ${targetChannel === 'EMAIL' ? 'Email' : 'SMS'} to ${maskedDestination || 'your registered contact'}.`,
            emailDispatched,
            smsDispatched,
            expiresInSeconds: 300,
        };
    }
    async checkDomainRestriction(emailOrDomain) {
        if (!emailOrDomain)
            return { restricted: false, domain: '' };
        const domain = (0, domain_check_helper_1.extractEmailDomain)(emailOrDomain);
        if (!domain)
            return { restricted: false, domain: '' };
        const matched = await this.domainRepo.findOne({
            where: { domain, isActive: true },
        });
        if (matched) {
            return {
                restricted: true,
                domain,
                message: `Registration with email domain "@${domain}" is restricted for employers. Please use your corporate or company work email (e.g. name@yourcompany.com).`,
            };
        }
        const allActive = await this.domainRepo.find({ where: { isActive: true } });
        const parentMatch = allActive.find((d) => domain.endsWith(`.${d.domain}`));
        if (parentMatch) {
            return {
                restricted: true,
                domain,
                message: `Registration with email domain "@${domain}" is restricted for employers. Please use your corporate or company work email (e.g. name@yourcompany.com).`,
            };
        }
        const existingCompany = await (0, domain_check_helper_1.findRegisteredCompanyByDomain)(this.userRepo, this.tenantRepo, domain);
        if (existingCompany) {
            return {
                restricted: true,
                alreadyRegistered: true,
                companyName: existingCompany.companyName,
                domain,
                message: `A company (${existingCompany.companyName}) is already registered from the "@${domain}" domain. Only one company can register per domain. Please ask your company admin to invite you as a team member.`,
            };
        }
        return { restricted: false, alreadyRegistered: false, domain };
    }
    async registerCompany(body) {
        if (!body.adminEmail) {
            throw new common_1.BadRequestException('Company work email address is required.');
        }
        const cleanEmail = body.adminEmail.toLowerCase().trim();
        const domainCheck = await this.checkDomainRestriction(cleanEmail);
        if (domainCheck.restricted) {
            throw new common_1.BadRequestException(domainCheck.message);
        }
        if (body.website) {
            const websiteHost = (0, domain_check_helper_1.extractWebsiteHostname)(body.website);
            if (websiteHost) {
                const websiteCompany = await (0, domain_check_helper_1.findRegisteredCompanyByDomain)(this.userRepo, this.tenantRepo, websiteHost);
                if (websiteCompany) {
                    throw new common_1.BadRequestException(`A company (${websiteCompany.companyName}) is already registered for domain "${websiteHost}". Only one company can register per domain.`);
                }
            }
        }
        const existingUser = await this.userRepo.findOne({
            where: { email: cleanEmail },
        });
        if (existingUser) {
            throw new common_1.BadRequestException('An account with this corporate email address already exists. Please log in.');
        }
        const rawPhone = (body.phoneNumber || body.phone || body.mobileNumber || '').trim();
        if (!rawPhone) {
            throw new common_1.BadRequestException('Mobile number is required for employer registration.');
        }
        const emailOtp = (body.emailOtp || body.emailCode || '').trim();
        const phoneOtp = (body.phoneOtp || body.mobileOtp || body.phoneCode || '').trim();
        const skipOtp = body.skipOtp === true;
        if (!skipOtp) {
            if (!emailOtp) {
                throw new common_1.BadRequestException('Company email verification OTP is required. Profile is only created once email and mobile are verified.');
            }
            if (!phoneOtp) {
                throw new common_1.BadRequestException('Mobile number verification OTP is required. Profile is only created once email and mobile are verified.');
            }
            const emailCache = this.otpStore.get(cleanEmail);
            const isEmailValid = Boolean(emailCache && emailCache.code === emailOtp && Date.now() <= emailCache.expiresAt);
            if (!isEmailValid) {
                throw new common_1.BadRequestException('Invalid or expired Email OTP code. Please enter the valid verification code sent to your work email.');
            }
            const cleanPhoneKey = rawPhone.toLowerCase().trim();
            const phoneDigits = cleanPhoneKey.replace(/[^0-9]/g, '');
            const normalizedPhone = phoneDigits ? this.smsService.normalizeMobileNumber(cleanPhoneKey) : '';
            const phoneCache = this.otpStore.get(cleanPhoneKey) ||
                (phoneDigits ? this.otpStore.get(phoneDigits) : undefined) ||
                (normalizedPhone ? this.otpStore.get(normalizedPhone) : undefined);
            const isPhoneValid = Boolean(phoneCache && phoneCache.code === phoneOtp && Date.now() <= phoneCache.expiresAt);
            if (!isPhoneValid) {
                throw new common_1.BadRequestException('Invalid or expired Mobile OTP code. Please enter the valid verification code sent to your mobile number.');
            }
            this.otpStore.delete(cleanEmail);
            this.otpStore.delete(cleanPhoneKey);
            if (phoneDigits)
                this.otpStore.delete(phoneDigits);
            if (normalizedPhone)
                this.otpStore.delete(normalizedPhone);
        }
        const slug = (body.companyName || 'company').toLowerCase().replace(/[^a-z0-9]+/g, '-') + '-' + Math.floor(1000 + Math.random() * 9000);
        const newTenant = this.tenantRepo.create({
            name: body.companyName || 'New Company',
            slug,
            type: tenant_entity_1.TenantType.COMPANY,
            industry: body.industry || 'Software & SaaS',
            website: body.website || 'https://example.com',
            taxId: body.taxId || 'TAX-VERIFIED',
            description: body.description || 'Registered hiring company.',
            logoUrl: body.logoUrl || 'https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?auto=format&fit=crop&q=80&w=120',
            status: tenant_entity_1.TenantStatus.ACTIVE,
            isVerified: true,
        });
        const savedTenant = await this.tenantRepo.save(newTenant);
        const nameParts = (body.adminName || 'Company Admin').trim().split(' ');
        const firstName = nameParts[0] || 'Company';
        const lastName = nameParts.slice(1).join(' ') || 'Admin';
        const plainPassword = body.adminPassword || process.env.DEFAULT_USER_PASSWORD || Math.random().toString(36).slice(-10);
        const hashedPassword = bcrypt.hashSync(plainPassword, 10);
        const newUser = this.userRepo.create({
            email: cleanEmail,
            phoneNumber: rawPhone,
            passwordHash: hashedPassword,
            firstName,
            lastName,
            role: user_entity_1.UserRole.COMPANY_ADMIN,
            tenantId: savedTenant.id,
            status: user_entity_1.UserStatus.ACTIVE,
            isEmailVerified: true,
            isPhoneVerified: true,
        });
        const savedUser = await this.userRepo.save(newUser);
        const plan = await (0, subscription_helpers_1.resolvePlanForRegistration)(this.planRepo, body.selectedPlan);
        if (plan) {
            const newSub = this.subRepo.create({
                tenantId: savedTenant.id,
                planId: plan.id,
                status: tenant_subscription_entity_1.SubscriptionStatus.ACTIVE,
                currentPeriodStart: new Date(),
                currentPeriodEnd: new Date(Date.now() + 30 * 86400000),
            });
            await this.subRepo.save(newSub);
        }
        const dto = await this.mapToDto(savedUser);
        return {
            accessToken: `jwt-user-token-${savedUser.id}-${Date.now()}`,
            user: dto,
            tenant: savedTenant,
        };
    }
    async requestDemo(body) {
        if (!body?.name?.trim()) {
            throw new common_1.BadRequestException('Contact person name is required.');
        }
        if (!body?.email?.trim() && !body?.phone?.trim()) {
            throw new common_1.BadRequestException('Please provide an official work email or phone number.');
        }
        const email = body.email ? body.email.toLowerCase().trim() : (body.phone ? `callback-${body.phone.replace(/[^0-9]/g, '')}@lead.camzy.internal` : 'unspecified@camzy.internal');
        const demoReq = this.demoRepo.create({
            name: body.name.trim(),
            email,
            phone: body.phone?.trim() || null,
            companyName: body.companyName?.trim() || 'Undisclosed Enterprise',
            hiresCount: body.hiresCount || '6 - 20 hires / month',
            city: body.city?.trim() || null,
            source: body.source || 'REQUEST_A_DEMO',
            status: demo_request_entity_1.DemoRequestStatus.PENDING,
        });
        const saved = await this.demoRepo.save(demoReq);
        this.logger.log(`[Demo Request #${saved.id}] Lead: ${saved.name} (${saved.email}) for company "${saved.companyName}" (Hires: ${saved.hiresCount || 'N/A'}, City: ${saved.city || 'N/A'}, Source: ${saved.source})`);
        this.mailService
            .sendLeadNotification({
            type: saved.source === 'TALK_TO_US' ? 'TALK_TO_US' : 'DEMO_REQUEST',
            name: saved.name,
            phone: saved.phone || '',
            email: saved.email,
            companyName: saved.companyName,
            hiresCount: saved.hiresCount || '',
            city: saved.city || '',
            source: saved.source,
        })
            .catch((err) => {
            this.logger.error(`Failed to send lead notification email: ${err?.message || err}`);
        });
        return {
            success: true,
            message: 'Thank you for your interest! A hiring solutions expert will connect with you within 2 business hours.',
            demoRequest: saved,
        };
    }
    async submitContactUs(body) {
        if (!body?.name?.trim()) {
            throw new common_1.BadRequestException('Your name is required.');
        }
        if (!body?.email?.trim() || !body.email.includes('@')) {
            throw new common_1.BadRequestException('A valid email address is required.');
        }
        if (!body?.message?.trim()) {
            throw new common_1.BadRequestException('Message details are required.');
        }
        const name = body.name.trim();
        const email = body.email.toLowerCase().trim();
        const phone = body.phone?.trim() || null;
        const subject = body.subject?.trim() || 'General Inquiry';
        const message = body.message.trim();
        const record = this.demoRepo.create({
            name,
            email,
            phone,
            companyName: subject,
            hiresCount: subject,
            city: null,
            source: 'CONTACT_US',
            notes: message,
            status: demo_request_entity_1.DemoRequestStatus.PENDING,
        });
        const saved = await this.demoRepo.save(record);
        this.logger.log(`[Contact Us #${saved.id}] From: ${name} <${email}>, Subject: ${subject}`);
        this.mailService
            .sendContactUsNotification({
            name,
            email,
            phone: phone || undefined,
            subject,
            message,
        })
            .catch((err) => {
            this.logger.error(`Failed to send Contact Us notification email: ${err?.message || err}`);
        });
        return {
            success: true,
            message: 'Thank you for reaching out to Camzy Jobs! Our enterprise team has received your message and will get back to you shortly.',
            inquiryId: saved.id,
        };
    }
    async requestPasswordResetOtp(identifier) {
        if (!identifier || !identifier.trim()) {
            throw new common_1.BadRequestException('Registered email address or phone number is required.');
        }
        const clean = identifier.toLowerCase().trim();
        let user = await this.userRepo.findOne({
            where: clean.includes('@') ? { email: clean } : { phoneNumber: clean },
        });
        if (!user && !clean.includes('@')) {
            const digitsOnly = clean.replace(/[^0-9]/g, '');
            if (digitsOnly.length >= 10) {
                const allUsers = await this.userRepo.find();
                user =
                    allUsers.find((u) => u.phoneNumber &&
                        u.phoneNumber.replace(/[^0-9]/g, '').endsWith(digitsOnly.slice(-10))) || null;
            }
        }
        if (!user) {
            throw new common_1.BadRequestException(`No registered account found with "${clean}". Please verify your email or sign up.`);
        }
        const otpCode = Math.floor(100000 + Math.random() * 900000).toString();
        const expiresAt = Date.now() + 10 * 60 * 1000;
        this.otpStore.set(`reset_${clean}`, { code: otpCode, expiresAt });
        this.otpStore.set(clean, { code: otpCode, expiresAt });
        const digitsOnly = clean.replace(/[^0-9]/g, '');
        if (digitsOnly && digitsOnly.length >= 10) {
            const normalizedPhone = this.smsService.normalizeMobileNumber(clean);
            this.otpStore.set(`reset_${digitsOnly}`, { code: otpCode, expiresAt });
            this.otpStore.set(digitsOnly, { code: otpCode, expiresAt });
            if (normalizedPhone) {
                this.otpStore.set(`reset_${normalizedPhone}`, { code: otpCode, expiresAt });
                this.otpStore.set(normalizedPhone, { code: otpCode, expiresAt });
            }
        }
        const isEmail = clean.includes('@');
        let smsDispatched = false;
        if (isEmail && user.email) {
            await this.mailService.sendPasswordResetOtpEmail(user.email, otpCode, user.firstName);
        }
        else if (!isEmail) {
            const targetPhone = user.phoneNumber || clean;
            const smsRes = await this.smsService.sendOtpSms(targetPhone, otpCode);
            smsDispatched = smsRes.success;
        }
        this.logger.log(`[Password Reset Request] Generated OTP for user ${user.id} (${clean})`);
        return {
            success: true,
            message: isEmail
                ? `Password reset verification code sent to ${clean}. Code is valid for 10 minutes.`
                : `Password reset verification code sent via SMS to ${clean}. Code is valid for 10 minutes.`,
            expiresInSeconds: 600,
            isEmail,
            smsDispatched,
        };
    }
    async resetPassword(body) {
        const rawTarget = body.email || body.identifier;
        if (!rawTarget || !rawTarget.trim()) {
            throw new common_1.BadRequestException('Email or phone number is required.');
        }
        if (!body.otp || !body.otp.trim()) {
            throw new common_1.BadRequestException('Verification code (OTP) is required.');
        }
        if (!body.newPassword || body.newPassword.length < 6) {
            throw new common_1.BadRequestException('New password must be at least 6 characters long.');
        }
        const clean = rawTarget.toLowerCase().trim();
        const digitsOnly = clean.replace(/[^0-9]/g, '');
        const normalizedPhone = digitsOnly ? this.smsService.normalizeMobileNumber(clean) : '';
        const otp = body.otp.trim();
        const cached = this.otpStore.get(`reset_${clean}`) ||
            this.otpStore.get(clean) ||
            (digitsOnly ? this.otpStore.get(`reset_${digitsOnly}`) || this.otpStore.get(digitsOnly) : undefined) ||
            (normalizedPhone ? this.otpStore.get(`reset_${normalizedPhone}`) || this.otpStore.get(normalizedPhone) : undefined);
        const isValidOtp = Boolean(cached && cached.code === otp && Date.now() <= cached.expiresAt);
        if (!isValidOtp) {
            throw new common_1.BadRequestException('Invalid or expired verification code. Please request a new code.');
        }
        let user = await this.userRepo.findOne({
            where: clean.includes('@') ? { email: clean } : { phoneNumber: clean },
            relations: { tenant: true },
        });
        if (!user && !clean.includes('@')) {
            const digitsOnly = clean.replace(/[^0-9]/g, '');
            if (digitsOnly.length >= 10) {
                const allUsers = await this.userRepo.find({ relations: { tenant: true } });
                user =
                    allUsers.find((u) => u.phoneNumber &&
                        u.phoneNumber.replace(/[^0-9]/g, '').endsWith(digitsOnly.slice(-10))) || null;
            }
        }
        if (!user) {
            throw new common_1.NotFoundException('Account not found.');
        }
        user.passwordHash = bcrypt.hashSync(body.newPassword, 10);
        user.updatedAt = new Date();
        const savedUser = await this.userRepo.save(user);
        this.otpStore.delete(`reset_${clean}`);
        this.otpStore.delete(clean);
        if (savedUser.email && savedUser.email.includes('@')) {
            this.mailService.sendPasswordChangedConfirmation(savedUser.email, savedUser.firstName).catch(() => { });
        }
        this.logger.log(`[Password Reset Success] Password updated for user ${savedUser.id} (${clean})`);
        const dto = await this.mapToDto(savedUser);
        return {
            success: true,
            message: 'Your password has been reset successfully! You can now log in with your updated credentials.',
            user: dto,
            accessToken: `jwt-${savedUser.role.toLowerCase()}-token-${savedUser.id}-${Date.now()}`,
        };
    }
    async registerCandidate(body) {
        if (!body.email) {
            throw new common_1.BadRequestException('Email address is required.');
        }
        const cleanEmail = body.email.toLowerCase().trim();
        const existingUser = await this.userRepo.findOne({
            where: { email: cleanEmail },
        });
        if (existingUser) {
            throw new common_1.BadRequestException('An account with this email address already exists.');
        }
        const nameParts = (body.fullName || 'Candidate User').trim().split(' ');
        const firstName = nameParts[0] || 'Candidate';
        const lastName = nameParts.slice(1).join(' ') || 'User';
        const plainPassword = body.password || process.env.DEFAULT_USER_PASSWORD || Math.random().toString(36).slice(-10);
        const hashedPassword = bcrypt.hashSync(plainPassword, 10);
        const newUser = this.userRepo.create({
            email: cleanEmail,
            passwordHash: hashedPassword,
            firstName,
            lastName,
            role: user_entity_1.UserRole.CANDIDATE,
            status: user_entity_1.UserStatus.ACTIVE,
        });
        const savedUser = await this.userRepo.save(newUser);
        const newCandidate = this.candidateRepo.create({
            userId: savedUser.id,
            headline: body.headline || 'Software Developer',
            skills: body.skills ? body.skills.split(',').map((s) => s.trim()) : ['TypeScript', 'React'],
            experienceYears: 3,
            expectedSalary: 130000,
        });
        await this.candidateRepo.save(newCandidate);
        const dto = await this.mapToDto(savedUser);
        return {
            accessToken: `jwt-user-token-${savedUser.id}-${Date.now()}`,
            user: dto,
        };
    }
    async getCurrentUser(token) {
        if (!token) {
            throw new common_1.UnauthorizedException('Authentication token required.');
        }
        let foundUser = null;
        const uuidMatch = token.match(/([0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12})/);
        if (uuidMatch && uuidMatch[1]) {
            const targetUserId = uuidMatch[1];
            foundUser = await this.userRepo.findOne({
                where: { id: targetUserId },
                relations: { tenant: true },
            });
        }
        if (!foundUser) {
            if (token.includes('jwt-super-admin-token')) {
                foundUser = await this.userRepo.findOne({
                    where: { role: user_entity_1.UserRole.SUPER_ADMIN },
                    relations: { tenant: true },
                });
            }
            else if (token.includes('jwt-company-token')) {
                foundUser = await this.userRepo.findOne({
                    where: { role: user_entity_1.UserRole.COMPANY_ADMIN },
                    relations: { tenant: true },
                });
            }
            else if (token.includes('jwt-candidate-token')) {
                foundUser = await this.userRepo.findOne({
                    where: { role: user_entity_1.UserRole.CANDIDATE },
                    relations: { tenant: true },
                });
            }
        }
        if (!foundUser) {
            throw new common_1.UnauthorizedException('Invalid or expired authentication session.');
        }
        return await this.mapToDto(foundUser);
    }
    async requestOtp(identifier) {
        if (!identifier) {
            throw new common_1.BadRequestException('Email address or phone number is required.');
        }
        const clean = identifier.toLowerCase().trim();
        const isEmail = clean.includes('@');
        const digitsOnly = clean.replace(/[^0-9]/g, '');
        const normalizedPhone = !isEmail ? this.smsService.normalizeMobileNumber(clean) : '';
        if (!isEmail && normalizedPhone.length < 10) {
            throw new common_1.BadRequestException('Please enter a valid 10-digit mobile number or email address.');
        }
        const otpCode = Math.floor(100000 + Math.random() * 900000).toString();
        const expiresAt = Date.now() + 3 * 60 * 1000;
        this.otpStore.set(clean, { code: otpCode, expiresAt });
        if (digitsOnly && digitsOnly.length >= 7) {
            this.otpStore.set(digitsOnly, { code: otpCode, expiresAt });
        }
        if (normalizedPhone && normalizedPhone.length >= 10) {
            this.otpStore.set(normalizedPhone, { code: otpCode, expiresAt });
        }
        let smsDispatched = false;
        if (isEmail) {
            await this.mailService.sendOtpEmail(clean, otpCode);
        }
        else {
            const smsResult = await this.smsService.sendOtpSms(normalizedPhone, otpCode);
            smsDispatched = smsResult.success;
            if (!smsResult.success) {
                this.logger.warn(`OTP SMS delivery warning for ${normalizedPhone}: ${smsResult.error || smsResult.message}`);
            }
        }
        return {
            success: true,
            message: isEmail
                ? `Verification OTP sent to ${clean}. Code is valid for 3 minutes.`
                : `Verification OTP sent via SMS to ${normalizedPhone}. Code is valid for 3 minutes.`,
            expiresInSeconds: 180,
            isEmail,
            smsDispatched,
        };
    }
    async verifyOtp(identifier, otpCode, meta) {
        if (!identifier || !otpCode) {
            await this.recordLoginActivity({
                email: identifier || 'unknown',
                status: login_activity_entity_1.LoginStatus.FAILED,
                failureReason: 'Identifier and OTP code are required',
                loginMethod: login_activity_entity_1.LoginMethod.OTP,
                ...meta,
            });
            throw new common_1.BadRequestException('Email/Phone and OTP code are required.');
        }
        const clean = identifier.toLowerCase().trim();
        const digitsOnly = clean.replace(/[^0-9]/g, '');
        const normalizedPhone = !clean.includes('@') && digitsOnly ? this.smsService.normalizeMobileNumber(clean) : '';
        const cached = this.otpStore.get(clean) ||
            (digitsOnly ? this.otpStore.get(digitsOnly) : undefined) ||
            (normalizedPhone ? this.otpStore.get(normalizedPhone) : undefined);
        const isValidOtp = Boolean(cached && cached.code === otpCode.trim() && Date.now() <= cached.expiresAt);
        if (!isValidOtp) {
            await this.recordLoginActivity({
                email: clean,
                status: login_activity_entity_1.LoginStatus.FAILED,
                failureReason: 'Invalid or expired OTP verification code',
                loginMethod: login_activity_entity_1.LoginMethod.OTP,
                ...meta,
            });
            throw new common_1.UnauthorizedException('Invalid or expired OTP verification code. Please request a new code.');
        }
        this.otpStore.delete(clean);
        if (digitsOnly)
            this.otpStore.delete(digitsOnly);
        if (normalizedPhone)
            this.otpStore.delete(normalizedPhone);
        let user = null;
        if (meta?.userId) {
            user = await this.userRepo.findOne({
                where: { id: meta.userId },
                relations: { tenant: true },
            });
        }
        if (!user) {
            user = await this.userRepo.findOne({
                where: clean.includes('@') ? { email: clean } : { phoneNumber: clean },
                relations: { tenant: true },
            });
            if (!user && !clean.includes('@') && digitsOnly.length >= 10) {
                const allUsers = await this.userRepo.find({ relations: { tenant: true } });
                user = allUsers.find((u) => u.phoneNumber && u.phoneNumber.replace(/[^0-9]/g, '').endsWith(digitsOnly.slice(-10))) || null;
            }
        }
        let isNewAccount = false;
        if (!user) {
            isNewAccount = true;
            const firstName = '';
            const lastName = '';
            user = this.userRepo.create({
                email: clean.includes('@') ? clean : `${clean}@phoneuser.com`,
                phoneNumber: clean.includes('@') ? undefined : clean,
                passwordHash: 'otp-authenticated',
                firstName,
                lastName,
                role: user_entity_1.UserRole.CANDIDATE,
                status: user_entity_1.UserStatus.ACTIVE,
                isEmailVerified: clean.includes('@'),
                isPhoneVerified: !clean.includes('@'),
                lastLoginAt: new Date(),
            });
            user = await this.userRepo.save(user);
            const candidate = this.candidateRepo.create({
                user,
                userId: user.id,
                headline: '',
                skills: '[]',
                experience: '[]',
                education: '[]',
                certifications: '[]',
                projects: '[]',
            });
            await this.candidateRepo.save(candidate);
        }
        else {
            user.lastLoginAt = new Date();
            if (clean.includes('@') && user.lastName === 'User' && user.firstName && clean.toLowerCase().startsWith(user.firstName.toLowerCase())) {
                user.firstName = '';
                user.lastName = '';
                await this.userRepo.save(user);
                const existingCand = await this.candidateRepo.findOne({ where: { userId: user.id } });
                if (existingCand && existingCand.headline === 'Full Stack Candidate' && Number(existingCand.expectedSalary) === 80000) {
                    existingCand.headline = '';
                    existingCand.experienceYears = null;
                    existingCand.expectedSalary = null;
                    await this.candidateRepo.save(existingCand);
                }
            }
            if (clean.includes('@')) {
                user.isEmailVerified = true;
            }
            else {
                user.isPhoneVerified = true;
                if (!user.phoneNumber || user.phoneNumber.trim() === '') {
                    user.phoneNumber = clean;
                }
            }
            await this.userRepo.save(user);
        }
        await this.recordLoginActivity({
            email: user.email,
            userId: user.id,
            userName: `${user.firstName || ''} ${user.lastName || ''}`.trim(),
            role: user.role,
            status: login_activity_entity_1.LoginStatus.SUCCESS,
            loginMethod: login_activity_entity_1.LoginMethod.OTP,
            ...meta,
        });
        const dto = await this.mapToDto(user);
        return {
            accessToken: `jwt-user-token-${user.id}-${Date.now()}`,
            user: dto,
            isNewAccount,
            message: isNewAccount
                ? 'Welcome to Camzy Jobs! Account created successfully. Please complete your candidate profile.'
                : `Welcome back, ${user.firstName}!`,
        };
    }
    async sendJobShareEmail(body) {
        const cleanEmail = (body.toEmail || '').trim();
        if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
            throw new common_1.BadRequestException('Please enter a valid recipient email address.');
        }
        if (!body.jobTitle) {
            throw new common_1.BadRequestException('Job details are required.');
        }
        const sent = await this.mailService.sendJobShareEmail(cleanEmail, body.senderName?.trim() || 'A friend', body.jobTitle, body.companyName?.trim() || 'Camzy Jobs Employer', body.jobUrl, body.personalNote);
        if (!sent) {
            throw new common_1.BadRequestException('Failed to dispatch job email via SMTP. Please verify SMTP settings or try again.');
        }
        return { success: true, message: `Job recommendation sent successfully to ${cleanEmail}!` };
    }
    async mapToDto(u) {
        let candidateId = undefined;
        if (u.role === user_entity_1.UserRole.CANDIDATE) {
            const cand = await this.candidateRepo.findOne({ where: { userId: u.id } });
            if (cand)
                candidateId = cand.id;
        }
        let resolvedTenant = u.tenant;
        if (!resolvedTenant && u.tenantId) {
            resolvedTenant = (await this.tenantRepo.findOne({ where: { id: u.tenantId } })) || undefined;
        }
        return {
            id: u.id,
            email: u.email,
            firstName: u.firstName,
            lastName: u.lastName,
            role: u.role,
            phoneNumber: u.phoneNumber || undefined,
            isEmailVerified: u.isEmailVerified,
            isPhoneVerified: u.isPhoneVerified,
            lastLoginAt: u.lastLoginAt,
            createdAt: u.createdAt,
            tenantId: u.tenantId || undefined,
            tenantName: resolvedTenant ? resolvedTenant.name : undefined,
            tenantType: resolvedTenant ? resolvedTenant.type : undefined,
            candidateId,
            avatarUrl: u.avatarUrl || undefined,
        };
    }
};
exports.AuthService = AuthService;
exports.AuthService = AuthService = AuthService_1 = __decorate([
    (0, common_1.Injectable)(),
    __param(0, (0, typeorm_1.InjectRepository)(user_entity_1.User)),
    __param(1, (0, typeorm_1.InjectRepository)(tenant_entity_1.Tenant)),
    __param(2, (0, typeorm_1.InjectRepository)(candidate_entity_1.Candidate)),
    __param(3, (0, typeorm_1.InjectRepository)(tenant_subscription_entity_1.TenantSubscription)),
    __param(4, (0, typeorm_1.InjectRepository)(subscription_plan_entity_1.SubscriptionPlan)),
    __param(5, (0, typeorm_1.InjectRepository)(restricted_domain_entity_1.RestrictedDomain)),
    __param(6, (0, typeorm_1.InjectRepository)(login_activity_entity_1.LoginActivity)),
    __param(7, (0, typeorm_1.InjectRepository)(demo_request_entity_1.DemoRequest)),
    __metadata("design:paramtypes", [typeorm_2.Repository,
        typeorm_2.Repository,
        typeorm_2.Repository,
        typeorm_2.Repository,
        typeorm_2.Repository,
        typeorm_2.Repository,
        typeorm_2.Repository,
        typeorm_2.Repository,
        mail_service_1.MailService,
        sms_service_1.SmsService,
        app_config_service_1.AppConfigService])
], AuthService);
//# sourceMappingURL=auth.service.js.map