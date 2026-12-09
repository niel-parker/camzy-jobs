import { Request } from 'express';
import { AuthService } from './auth.service';
export declare class AuthController {
    private readonly authService;
    constructor(authService: AuthService);
    private getClientMeta;
    checkDomain(email?: string, domain?: string): Promise<{
        restricted: boolean;
        alreadyRegistered?: boolean;
        companyName?: string;
        domain: string;
        message?: string;
    }>;
    login(body: {
        email: string;
        password?: string;
        password_hash?: string;
        passwordHash?: string;
    }, req: Request): Promise<{
        accessToken: string;
        user: import("./auth.service").UserDto;
    }>;
    employerLogin(body: {
        email: string;
        password?: string;
        password_hash?: string;
        passwordHash?: string;
    }, req: Request): Promise<{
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
    sendEmployerTwoFactor(body: {
        challengeToken: string;
        channel: 'EMAIL' | 'SMS';
    }): Promise<{
        success: boolean;
        channel: "EMAIL" | "SMS";
        maskedDestination: string;
        message: string;
        emailDispatched: boolean;
        smsDispatched: boolean;
        expiresInSeconds: number;
    }>;
    verifyEmployerTwoFactor(body: {
        challengeToken: string;
        otp: string;
    }, req: Request): Promise<{
        accessToken: string;
        user: import("./auth.service").UserDto;
    }>;
    resendEmployerTwoFactor(body: {
        challengeToken: string;
        channel?: 'EMAIL' | 'SMS';
    }): Promise<{
        success: boolean;
        channel: "EMAIL" | "SMS";
        maskedDestination: string;
        message: string;
        emailDispatched: boolean;
        smsDispatched: boolean;
        expiresInSeconds: number;
    }>;
    registerCompany(body: any): Promise<{
        accessToken: string;
        user: import("./auth.service").UserDto;
        tenant: import("../tenants/entities/tenant.entity").Tenant;
    }>;
    requestDemo(body: any): Promise<{
        success: boolean;
        message: string;
        demoRequest: import("../admin/entities/demo-request.entity").DemoRequest;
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
    requestPasswordResetOtp(body: {
        email?: string;
        identifier?: string;
        phone?: string;
    }): Promise<{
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
        user: import("./auth.service").UserDto;
        accessToken: string;
    }>;
    registerCandidate(body: any): Promise<{
        accessToken: string;
        user: import("./auth.service").UserDto;
    }>;
    requestOtp(body: {
        identifier?: string;
        email?: string;
        phone?: string;
    }): Promise<{
        success: boolean;
        message: string;
        expiresInSeconds: number;
        isEmail: boolean;
        smsDispatched: boolean;
    }>;
    verifyOtp(body: {
        identifier?: string;
        email?: string;
        phone?: string;
        otp: string;
        userId?: string;
    }, req: Request): Promise<{
        accessToken: string;
        user: import("./auth.service").UserDto;
        isNewAccount: boolean;
        message: string;
    }>;
    shareJob(body: {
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
    getCurrentUser(authHeader?: string): Promise<import("./auth.service").UserDto>;
}
