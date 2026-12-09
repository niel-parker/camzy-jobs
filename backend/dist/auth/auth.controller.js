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
Object.defineProperty(exports, "__esModule", { value: true });
exports.AuthController = void 0;
const common_1 = require("@nestjs/common");
const swagger_1 = require("@nestjs/swagger");
const auth_service_1 = require("./auth.service");
let AuthController = class AuthController {
    constructor(authService) {
        this.authService = authService;
    }
    getClientMeta(req) {
        const rawForwarded = req.headers['x-forwarded-for'];
        const forwarded = Array.isArray(rawForwarded) ? rawForwarded[0] : rawForwarded;
        const ipAddress = forwarded || req.socket?.remoteAddress || req.ip || '127.0.0.1';
        const userAgent = req.headers['user-agent'] || '';
        return { ipAddress, userAgent };
    }
    async checkDomain(email, domain) {
        const target = email || domain || '';
        return await this.authService.checkDomainRestriction(target);
    }
    async login(body, req) {
        const pwd = body.password || body.password_hash || body.passwordHash;
        const meta = this.getClientMeta(req);
        return await this.authService.login(body.email, pwd, meta);
    }
    async employerLogin(body, req) {
        const pwd = body.password || body.password_hash || body.passwordHash;
        const meta = this.getClientMeta(req);
        return await this.authService.employerLogin(body.email, pwd, meta);
    }
    async sendEmployerTwoFactor(body) {
        return await this.authService.sendEmployerTwoFactorOtp(body.challengeToken, body.channel);
    }
    async verifyEmployerTwoFactor(body, req) {
        const meta = this.getClientMeta(req);
        return await this.authService.verifyEmployerTwoFactor(body.challengeToken, body.otp, meta);
    }
    async resendEmployerTwoFactor(body) {
        return await this.authService.resendEmployerTwoFactorOtp(body.challengeToken, body.channel);
    }
    async registerCompany(body) {
        return await this.authService.registerCompany(body);
    }
    async requestDemo(body) {
        return await this.authService.requestDemo(body);
    }
    async submitContactUs(body) {
        return await this.authService.submitContactUs(body);
    }
    async requestPasswordResetOtp(body) {
        const target = body.email || body.identifier || body.phone || '';
        return await this.authService.requestPasswordResetOtp(target);
    }
    async resetPassword(body) {
        return await this.authService.resetPassword(body);
    }
    async registerCandidate(body) {
        return await this.authService.registerCandidate(body);
    }
    async requestOtp(body) {
        const target = body.identifier || body.email || body.phone || '';
        return await this.authService.requestOtp(target);
    }
    async verifyOtp(body, req) {
        const target = body.identifier || body.email || body.phone || '';
        const meta = { ...this.getClientMeta(req), userId: body.userId };
        return await this.authService.verifyOtp(target, body.otp, meta);
    }
    async shareJob(body) {
        return await this.authService.sendJobShareEmail(body);
    }
    async getCurrentUser(authHeader) {
        const token = authHeader ? authHeader.replace('Bearer ', '') : undefined;
        return await this.authService.getCurrentUser(token);
    }
};
exports.AuthController = AuthController;
__decorate([
    (0, common_1.Get)('check-domain'),
    (0, swagger_1.ApiOperation)({ summary: 'Check if an email domain is restricted for employer registration' }),
    __param(0, (0, common_1.Query)('email')),
    __param(1, (0, common_1.Query)('domain')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, String]),
    __metadata("design:returntype", Promise)
], AuthController.prototype, "checkDomain", null);
__decorate([
    (0, common_1.Post)('login'),
    (0, swagger_1.ApiOperation)({ summary: 'Login user & retrieve JWT access token' }),
    __param(0, (0, common_1.Body)()),
    __param(1, (0, common_1.Req)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, Object]),
    __metadata("design:returntype", Promise)
], AuthController.prototype, "login", null);
__decorate([
    (0, common_1.Post)('employer/login'),
    (0, swagger_1.ApiOperation)({ summary: 'Step 1 of Employer 2FA Login: verify credentials & return active OTP channel options' }),
    __param(0, (0, common_1.Body)()),
    __param(1, (0, common_1.Req)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, Object]),
    __metadata("design:returntype", Promise)
], AuthController.prototype, "employerLogin", null);
__decorate([
    (0, common_1.Post)('employer/send-2fa'),
    (0, swagger_1.ApiOperation)({ summary: 'Step 1b of Employer 2FA Login: send OTP via employer-selected channel (EMAIL or SMS)' }),
    __param(0, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object]),
    __metadata("design:returntype", Promise)
], AuthController.prototype, "sendEmployerTwoFactor", null);
__decorate([
    (0, common_1.Post)('employer/verify-2fa'),
    (0, swagger_1.ApiOperation)({ summary: 'Step 2 of Employer 2FA Login: verify OTP and complete login' }),
    __param(0, (0, common_1.Body)()),
    __param(1, (0, common_1.Req)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, Object]),
    __metadata("design:returntype", Promise)
], AuthController.prototype, "verifyEmployerTwoFactor", null);
__decorate([
    (0, common_1.Post)('employer/resend-2fa'),
    (0, swagger_1.ApiOperation)({ summary: 'Resend 2FA OTP for an active employer login challenge' }),
    __param(0, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object]),
    __metadata("design:returntype", Promise)
], AuthController.prototype, "resendEmployerTwoFactor", null);
__decorate([
    (0, common_1.Post)('register/company'),
    (0, swagger_1.ApiOperation)({ summary: 'Onboard new hiring company tenant & admin user into database' }),
    __param(0, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object]),
    __metadata("design:returntype", Promise)
], AuthController.prototype, "registerCompany", null);
__decorate([
    (0, common_1.Post)('request-demo'),
    (0, swagger_1.ApiOperation)({ summary: 'Submit recruiter / employer demo request' }),
    __param(0, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object]),
    __metadata("design:returntype", Promise)
], AuthController.prototype, "requestDemo", null);
__decorate([
    (0, common_1.Post)('contact-us'),
    (0, swagger_1.ApiOperation)({ summary: 'Submit general or enterprise contact us inquiry' }),
    __param(0, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object]),
    __metadata("design:returntype", Promise)
], AuthController.prototype, "submitContactUs", null);
__decorate([
    (0, common_1.Post)('forgot-password/request-otp'),
    (0, swagger_1.ApiOperation)({ summary: 'Request password reset verification code' }),
    __param(0, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object]),
    __metadata("design:returntype", Promise)
], AuthController.prototype, "requestPasswordResetOtp", null);
__decorate([
    (0, common_1.Post)('forgot-password/reset'),
    (0, swagger_1.ApiOperation)({ summary: 'Verify OTP and set new account password' }),
    __param(0, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object]),
    __metadata("design:returntype", Promise)
], AuthController.prototype, "resetPassword", null);
__decorate([
    (0, common_1.Post)('register/candidate'),
    (0, swagger_1.ApiOperation)({ summary: 'Register new job candidate account into database' }),
    __param(0, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object]),
    __metadata("design:returntype", Promise)
], AuthController.prototype, "registerCandidate", null);
__decorate([
    (0, common_1.Post)('request-otp'),
    (0, swagger_1.ApiOperation)({ summary: 'Request OTP verification code for login/registration via Email or Phone' }),
    __param(0, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object]),
    __metadata("design:returntype", Promise)
], AuthController.prototype, "requestOtp", null);
__decorate([
    (0, common_1.Post)('verify-otp'),
    (0, swagger_1.ApiOperation)({ summary: 'Verify OTP code and log in or register user' }),
    __param(0, (0, common_1.Body)()),
    __param(1, (0, common_1.Req)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, Object]),
    __metadata("design:returntype", Promise)
], AuthController.prototype, "verifyOtp", null);
__decorate([
    (0, common_1.Post)('share-job'),
    (0, swagger_1.ApiOperation)({ summary: 'Share job recommendation with a friend via email' }),
    __param(0, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object]),
    __metadata("design:returntype", Promise)
], AuthController.prototype, "shareJob", null);
__decorate([
    (0, common_1.Get)('me'),
    (0, swagger_1.ApiOperation)({ summary: 'Get profile of current authenticated user' }),
    __param(0, (0, common_1.Headers)('authorization')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String]),
    __metadata("design:returntype", Promise)
], AuthController.prototype, "getCurrentUser", null);
exports.AuthController = AuthController = __decorate([
    (0, swagger_1.ApiTags)('Authentication'),
    (0, common_1.Controller)('api/v1/auth'),
    __metadata("design:paramtypes", [auth_service_1.AuthService])
], AuthController);
//# sourceMappingURL=auth.controller.js.map