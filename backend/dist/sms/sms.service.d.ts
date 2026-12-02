export interface SmsSendResult {
    success: boolean;
    message: string;
    mobile: string;
    providerResponse?: any;
    error?: string;
}
export declare class SmsService {
    private readonly logger;
    private getConfig;
    normalizeMobileNumber(rawMobile: string): string;
    getStatus(): {
        configured: boolean;
        provider: string;
        apiUrl: string;
        senderId: string;
        apiKeyPreview: string;
    };
    sendOtpSms(mobile: string, otpCode: string): Promise<SmsSendResult>;
}
