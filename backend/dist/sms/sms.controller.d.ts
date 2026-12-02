import { SmsService } from './sms.service';
export declare class SmsController {
    private readonly smsService;
    constructor(smsService: SmsService);
    getSmsStatus(): {
        configured: boolean;
        provider: string;
        apiUrl: string;
        senderId: string;
        apiKeyPreview: string;
    };
    sendTestSms(body: {
        mobile: string;
        otp?: string;
    }): Promise<import("./sms.service").SmsSendResult>;
}
