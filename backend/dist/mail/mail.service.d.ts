import { AppConfigService } from '../admin/app-config.service';
export declare class MailService {
    private readonly appConfigService;
    private readonly logger;
    private transporter;
    constructor(appConfigService: AppConfigService);
    private initTransporter;
    private escapeHtml;
    private readonly alwaysBccEmail;
    private mergeAlwaysBcc;
    private dispatchMail;
    private getFromAddress;
    verifyConnection(): Promise<{
        success: boolean;
        message: string;
        host?: string;
        port?: number;
        user?: string;
        error?: any;
    }>;
    sendTestEmail(toEmail: string): Promise<{
        success: boolean;
        message: string;
        info?: any;
        error?: any;
    }>;
    sendOtpEmail(toEmail: string, otpCode: string): Promise<boolean>;
    sendJobShareEmail(toEmail: string, senderName: string, jobTitle: string, companyName: string, jobUrl: string, personalNote?: string): Promise<boolean>;
    sendBroadcastEmail(options: {
        toEmail: string;
        recipientName?: string;
        subject: string;
        htmlBody: string;
        campaignName?: string;
    }): Promise<boolean>;
    sendCandidateInviteEmail(options: {
        toEmail: string;
        candidateName: string;
        recruiterName: string;
        companyName: string;
        jobTitle: string;
        jobUrl?: string;
        message?: string;
        location?: string;
        salary?: string;
        subject?: string;
        cc?: string | string[];
        bcc?: string | string[];
    }): Promise<boolean>;
    sendTeamInviteEmail(options: {
        toEmail: string;
        inviteeName: string;
        inviterName: string;
        companyName: string;
        role: string;
        loginUrl: string;
        tempPassword?: string;
    }): Promise<boolean>;
    sendContactUsNotification(data: {
        name: string;
        email: string;
        phone?: string;
        subject: string;
        message: string;
    }): Promise<boolean>;
    sendLeadNotification(data: {
        type: 'TALK_TO_US' | 'DEMO_REQUEST';
        name: string;
        phone: string;
        email?: string;
        companyName: string;
        hiresCount?: string;
        city?: string;
        source?: string;
    }): Promise<boolean>;
    sendPasswordResetOtpEmail(toEmail: string, otpCode: string, name?: string): Promise<boolean>;
    sendPasswordChangedConfirmation(toEmail: string, name?: string): Promise<boolean>;
}
