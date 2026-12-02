import { Injectable, Logger } from '@nestjs/common';

export interface SmsSendResult {
  success: boolean;
  message: string;
  mobile: string;
  providerResponse?: any;
  error?: string;
}

@Injectable()
export class SmsService {
  private readonly logger = new Logger(SmsService.name);

  private getConfig() {
    return {
      apiUrl: process.env.SMS_API_URL || 'https://www.mysmsapp.in/api/push.json',
      apiKey: process.env.SMS_API_KEY || '681607a6eb18b',
      senderId: process.env.SMS_SENDER_ID || 'CMZJOB',
    };
  }

  /**
   * Normalize phone numbers to 10-digit Indian mobile format expected by mysmsapp.in.
   */
  normalizeMobileNumber(rawMobile: string): string {
    const digits = (rawMobile || '').replace(/[^0-9]/g, '');
    if (digits.length === 12 && digits.startsWith('91')) {
      return digits.slice(2);
    }
    if (digits.length === 11 && digits.startsWith('0')) {
      return digits.slice(1);
    }
    return digits;
  }

  /**
   * Diagnostic status check for the configured SMS gateway.
   */
  getStatus() {
    const { apiUrl, apiKey, senderId } = this.getConfig();
    return {
      configured: Boolean(apiKey && senderId),
      provider: 'mysmsapp.in',
      apiUrl,
      senderId,
      apiKeyPreview: apiKey ? `${apiKey.slice(0, 4)}***${apiKey.slice(-3)}` : null,
    };
  }

  /**
   * Dispatch OTP verification SMS using the CamzyJobs approved DLT template.
   * Matches integration from sandbox.camzyinfotech.com (mysmsapp.in push.json).
   */
  async sendOtpSms(mobile: string, otpCode: string): Promise<SmsSendResult> {
    const normalizedMobile = this.normalizeMobileNumber(mobile);
    if (!normalizedMobile || normalizedMobile.length < 10) {
      return {
        success: false,
        mobile: normalizedMobile || mobile,
        message: 'Invalid mobile number format. At least 10 digits required.',
        error: 'INVALID_MOBILE',
      };
    }

    const { apiUrl, apiKey, senderId } = this.getConfig();
    const message = `Dear User, Your Login OTP is ${otpCode}. Thank you for using CamzyJobs.Com`;

    const params = new URLSearchParams({
      apikey: apiKey,
      sender: senderId,
      mobileno: normalizedMobile,
      text: message,
    });

    const requestUrl = `${apiUrl}?${params.toString()}`;

    try {
      const response = await fetch(requestUrl, {
        method: 'GET',
        signal: AbortSignal.timeout(20000),
      });

      const rawText = await response.text();
      let parsed: any = rawText;
      try {
        parsed = JSON.parse(rawText);
      } catch {
        // Keep plain text response if non-JSON
      }

      const providerReportedError =
        parsed &&
        typeof parsed === 'object' &&
        (String(parsed.status || '').toLowerCase() === 'error' ||
          parsed.error === true ||
          (typeof parsed.response === 'object' && String(parsed.response?.status || '').toLowerCase() === 'error'));

      if (response.ok && !providerReportedError) {
        this.logger.log(
          `OTP SMS dispatched to ${normalizedMobile} via ${senderId}. Response: ${
            typeof parsed === 'string' ? parsed : JSON.stringify(parsed)
          }`,
        );
        return {
          success: true,
          mobile: normalizedMobile,
          message: `Verification OTP SMS sent to ${normalizedMobile}.`,
          providerResponse: parsed,
        };
      }

      const errMsg =
        (parsed && typeof parsed === 'object' && (parsed.message || parsed.error || parsed.description)) ||
        `HTTP ${response.status}`;
      this.logger.error(`SMS gateway error for ${normalizedMobile}: ${JSON.stringify(parsed)}`);
      return {
        success: false,
        mobile: normalizedMobile,
        message: 'Something went wrong while sending SMS! Please try again.',
        providerResponse: parsed,
        error: String(errMsg),
      };
    } catch (err: any) {
      this.logger.error(`SMS dispatch failed for ${normalizedMobile}: ${err?.message || err}`);
      return {
        success: false,
        mobile: normalizedMobile,
        message: 'Something went wrong while connecting to SMS service.',
        error: err?.message || String(err),
      };
    }
  }
}
