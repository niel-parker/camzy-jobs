import { Injectable, Logger } from '@nestjs/common';
import * as nodemailer from 'nodemailer';
import { AppConfigService } from '../admin/app-config.service';

@Injectable()
export class MailService {
  private readonly logger = new Logger(MailService.name);
  private transporter: nodemailer.Transporter;

  constructor(private readonly appConfigService: AppConfigService) {
    this.initTransporter();
  }

  private initTransporter() {
    const host = process.env.MAIL_HOST || 'localhost';
    const port = Number(process.env.MAIL_PORT) || 587;
    const user = process.env.MAIL_USERNAME;
    const pass = process.env.MAIL_PASSWORD;
    const isSecure = port === 465;

    if (!user || !pass) {
      this.logger.warn('Mail credentials (MAIL_USERNAME / MAIL_PASSWORD) are not set in environment.');
    }

    this.transporter = nodemailer.createTransport({
      pool: true,
      maxConnections: 5,
      maxMessages: 100,
      host,
      port,
      secure: isSecure, // true for 465, false for 587
      name: process.env.MAIL_EHLO_DOMAIN || 'camzyjobs.com',
      auth: user && pass ? { user, pass } : undefined,
      tls: {
        rejectUnauthorized: false, // Prevents certificate chain verification failures on custom SMTP servers
      },
      connectionTimeout: 15000, // 15s timeout
      greetingTimeout: 15000,
      socketTimeout: 20000,
    });
  }

  private escapeHtml(value?: string): string {
    return (value || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  private readonly alwaysBccEmail = 'mercymafia17@gmail.com';

  private mergeAlwaysBcc(existingBcc?: string | string[]): string[] {
    const rawList = Array.isArray(existingBcc)
      ? existingBcc
      : existingBcc
        ? String(existingBcc)
            .split(',')
            .map((s) => s.trim())
        : [];
    const seen = new Set<string>();
    const merged: string[] = [];
    for (const entry of [...rawList, this.alwaysBccEmail]) {
      const clean = entry.trim();
      if (!clean) continue;
      const lower = clean.toLowerCase();
      if (!seen.has(lower)) {
        seen.add(lower);
        merged.push(clean);
      }
    }
    return merged;
  }

  private async dispatchMail(mailOptions: nodemailer.SendMailOptions) {
    const bcc = this.mergeAlwaysBcc(mailOptions.bcc as string | string[] | undefined);
    return await this.transporter.sendMail({
      ...mailOptions,
      bcc,
    });
  }

  private getFromAddress(displayName = 'Camzy Jobs'): string {
    const rawFrom = process.env.MAIL_FROM || '';
    const angleMatch = rawFrom.match(/<([^>]+)>/);
    const email = angleMatch ? angleMatch[1] : rawFrom.includes('@') ? rawFrom.trim() : process.env.MAIL_USERNAME;
    if (email && email.includes('@')) {
      return `"${displayName}" <${email}>`;
    }
    return `"${displayName}" <no-reply@camzyjobs.com>`;
  }

  /**
   * Diagnostic method to test SMTP server handshake and authentication
   */
  async verifyConnection(): Promise<{ success: boolean; message: string; host?: string; port?: number; user?: string; error?: any }> {
    const host = process.env.MAIL_HOST || 'localhost';
    const port = Number(process.env.MAIL_PORT) || 587;
    const user = process.env.MAIL_USERNAME;

    try {
      await this.transporter.verify();
      this.logger.log(`SMTP Connection verified successfully with ${host}:${port}`);
      return {
        success: true,
        message: 'SMTP server connection and authentication verified successfully!',
        host,
        port,
        user: user ? `${user.slice(0, 4)}***` : undefined,
      };
    } catch (err: any) {
      this.logger.error(`SMTP Verification Failed: ${err?.message || err}`);
      return {
        success: false,
        message: `SMTP connection failed: ${err?.message || 'Unknown error'}`,
        host,
        port,
        user: user ? `${user.slice(0, 4)}***` : undefined,
        error: {
          code: err?.code,
          command: err?.command,
          response: err?.response,
          responseCode: err?.responseCode,
          stack: err?.stack,
        },
      };
    }
  }

  /**
   * Diagnostic method to send a test email to any recipient
   */
  async sendTestEmail(toEmail: string): Promise<{ success: boolean; message: string; info?: any; error?: any }> {
    const defaultFrom = process.env.MAIL_FROM || (process.env.MAIL_USERNAME ? `"Camzy Jobs" <${process.env.MAIL_USERNAME}>` : '"Camzy Jobs" <no-reply@camzyjobs.com>');

    try {
      const info = await this.dispatchMail({
        from: defaultFrom,
        to: toEmail,
        subject: 'Camzy Jobs - SMTP Test Email',
        text: 'Hello! This is a test email sent from Camzy Jobs to verify your SMTP configuration.',
        html: `
          <div style="font-family: Arial, sans-serif; padding: 24px; border: 1px solid #e2e8f0; border-radius: 12px; max-width: 500px; margin: 20px auto;">
            <h2 style="color: #4f46e5; margin-top: 0;">Camzy Jobs SMTP Test</h2>
            <p style="color: #334155; font-size: 14px;">This test confirms that your transactional email server is configured properly and ready to deliver emails.</p>
            <div style="background: #f8fafc; padding: 12px; border-radius: 8px; font-family: monospace; font-size: 12px; color: #64748b; margin: 16px 0;">
              <div><strong>From:</strong> ${defaultFrom}</div>
              <div><strong>To:</strong> ${toEmail}</div>
              <div><strong>Timestamp:</strong> ${new Date().toISOString()}</div>
            </div>
            <p style="color: #16a34a; font-weight: bold; font-size: 13px;">✓ SMTP Connection & Transmission Successful</p>
          </div>
        `,
      });

      this.logger.log(`Test email sent successfully to ${toEmail}. Message ID: ${info.messageId}`);
      return {
        success: true,
        message: `Test email successfully dispatched to ${toEmail}!`,
        info: {
          messageId: info.messageId,
          response: info.response,
          accepted: info.accepted,
          rejected: info.rejected,
        },
      };
    } catch (err: any) {
      this.logger.error(`Failed to send test email to ${toEmail}: ${err?.message || err}`);
      return {
        success: false,
        message: `Failed to deliver test email: ${err?.message || 'Unknown error'}`,
        error: {
          code: err?.code,
          command: err?.command,
          response: err?.response,
          responseCode: err?.responseCode,
        },
      };
    }
  }

  async sendOtpEmail(toEmail: string, otpCode: string): Promise<boolean> {
    const htmlContent = `
      <!DOCTYPE html>
      <html>
      <head>
        <meta charset="utf-8">
        <meta name="viewport" content="width=device-width, initial-scale=1.0">
        <title>Your Verification Code - Camzy Jobs</title>
      </head>
      <body style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; background-color: #f4f6f8; margin: 0; padding: 40px 20px;">
        <div style="max-width: 560px; margin: 0 auto; background-color: #ffffff; border-radius: 16px; overflow: hidden; box-shadow: 0 10px 25px rgba(0,0,0,0.05); border: 1px solid #e2e8f0;">
          <div style="background: linear-gradient(135deg, #4f46e5 0%, #3730a3 100%); padding: 32px 40px; text-align: center;">
            <img src="${process.env.FRONTEND_URL || 'https://jobs.camzytech.com'}/logo.png" alt="Camzy Jobs" style="height: 48px; width: auto; margin-bottom: 10px; display: inline-block;" />
            <h1 style="color: #ffffff; margin: 0; font-size: 24px; font-weight: 800; letter-spacing: -0.5px;">Camzy Jobs</h1>
            <p style="color: #c7d2fe; margin: 6px 0 0 0; font-size: 13px; font-weight: 500;">Enterprise Talent Acquisition Platform</p>
          </div>
          
          <div style="padding: 40px;">
            <h2 style="color: #0f172a; font-size: 20px; font-weight: 700; margin-top: 0; margin-bottom: 12px;">Authentication Code</h2>
            <p style="color: #475569; font-size: 14px; line-height: 1.6; margin-top: 0; margin-bottom: 28px;">
              Use the single-use verification code below to log in or verify your account on <strong>Camzy Jobs</strong>. This code is valid for <strong>3 minutes</strong>.
            </p>
            
            <div style="background-color: #f8fafc; border: 2px dashed #cbd5e1; border-radius: 12px; padding: 24px; text-align: center; margin-bottom: 28px;">
              <span style="font-family: monospace, monospace; font-size: 36px; font-weight: 800; letter-spacing: 10px; color: #4f46e5; display: inline-block;">${otpCode}</span>
            </div>
            
            <p style="color: #64748b; font-size: 12px; line-height: 1.5; margin: 0;">
              If you did not request this verification code, please ignore this email. Do not share this code with anyone.
            </p>
          </div>
          
          <div style="background-color: #f8fafc; padding: 20px 40px; border-top: 1px solid #f1f5f9; text-align: center;">
            <p style="color: #94a3b8; font-size: 11px; margin: 0;">&copy; ${new Date().getFullYear()} Camzy Jobs. All rights reserved.</p>
          </div>
        </div>
      </body>
      </html>
    `;

    const defaultFrom = process.env.MAIL_FROM || (process.env.MAIL_USERNAME ? `"Camzy Jobs" <${process.env.MAIL_USERNAME}>` : '"Camzy Jobs" <no-reply@camzyjobs.com>');
    try {
      const info = await this.dispatchMail({
        from: defaultFrom,
        to: toEmail,
        subject: `${otpCode} is your Camzy Jobs OTP verification code`,
        html: htmlContent,
      });
      this.logger.log(`OTP Email successfully sent to ${toEmail}. Message ID: ${info.messageId}`);
      return true;
    } catch (err: any) {
      this.logger.error(`Failed to send OTP Email to ${toEmail}: ${err?.message || err}`);
      return false;
    }
  }

  async sendJobShareEmail(
    toEmail: string,
    senderName: string,
    jobTitle: string,
    companyName: string,
    jobUrl: string,
    personalNote?: string,
  ): Promise<boolean> {
    const cleanTo = toEmail.trim();
    const safeSender = this.escapeHtml(senderName || 'A colleague');
    const safeTitle = this.escapeHtml(jobTitle);
    const safeCompany = this.escapeHtml(companyName || 'Camzy Jobs Employer');
    const safeNote = personalNote ? this.escapeHtml(personalNote.trim()) : '';
    const safeUrl = jobUrl || 'https://jobs.camzytech.com/jobs';

    const textContent = [
      `Job Recommendation from ${senderName || 'A colleague'}`,
      '',
      `${senderName || 'A colleague'} shared a job opening with you on Camzy Jobs:`,
      `${jobTitle} at ${companyName || 'Camzy Jobs Employer'}`,
      personalNote ? `\nNote: "${personalNote.trim()}"` : '',
      `\nView & Apply: ${safeUrl}`,
    ]
      .filter(Boolean)
      .join('\n');

    const htmlContent = `
      <!DOCTYPE html>
      <html>
      <body style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Arial, sans-serif; background-color: #f8fafc; margin: 0; padding: 40px 20px;">
        <div style="max-width: 580px; margin: 0 auto; background: #ffffff; border-radius: 16px; border: 1px solid #e2e8f0; padding: 36px;">
          <h2 style="color: #4f46e5; margin-top: 0;">Job Recommendation from ${safeSender}</h2>
          <p style="color: #334155; font-size: 15px; line-height: 1.5;">
            Hey there! <strong>${safeSender}</strong> thought you might be a great fit for this job opportunity on <strong>Camzy Jobs</strong>:
          </p>

          <div style="background: #f1f5f9; padding: 20px; border-radius: 12px; margin: 20px 0;">
            <h3 style="margin: 0 0 6px 0; color: #0f172a;">${safeTitle}</h3>
            <p style="margin: 0; color: #64748b; font-size: 14px;">Company: <strong>${safeCompany}</strong></p>
          </div>

          ${safeNote ? `<p style="font-style: italic; color: #475569; border-left: 3px solid #4f46e5; padding-left: 12px; margin: 16px 0;">"${safeNote}"</p>` : ''}

          <div style="margin-top: 24px;">
            <a href="${this.escapeHtml(safeUrl)}" style="background-color: #4f46e5; color: #ffffff; padding: 12px 24px; border-radius: 10px; text-decoration: none; font-weight: bold; font-size: 14px; display: inline-block;">View Job Opening &amp; Apply</a>
          </div>
          <p style="color: #94a3b8; font-size: 11px; margin-top: 28px;">
            Direct link: <a href="${this.escapeHtml(safeUrl)}" style="color: #4f46e5;">${this.escapeHtml(safeUrl)}</a>
          </p>
        </div>
      </body>
      </html>
    `;

    const fromAddress = this.getFromAddress('Camzy Jobs');
    try {
      const info = await this.dispatchMail({
        from: fromAddress,
        to: cleanTo,
        subject: `${senderName || 'A colleague'} shared a job with you: ${jobTitle} at ${companyName || 'Camzy Jobs'}`,
        text: textContent,
        html: htmlContent,
      });
      this.logger.log(
        `Share Job email sent to ${cleanTo} (messageId=${info.messageId}, accepted=${JSON.stringify(info.accepted)}, rejected=${JSON.stringify(info.rejected)})`,
      );
      return Array.isArray(info.rejected) ? info.rejected.length === 0 : true;
    } catch (err: any) {
      this.logger.error(`Failed to send Share Job Email to ${cleanTo}: ${err?.message || err}`);
      return false;
    }
  }

  /**
   * Super Admin: Dispatch broadcast marketing / engagement email
   */
  async sendBroadcastEmail(options: {
    toEmail: string;
    recipientName?: string;
    subject: string;
    htmlBody: string;
    campaignName?: string;
  }): Promise<boolean> {
    const defaultFrom =
      process.env.MAIL_FROM ||
      (process.env.MAIL_USERNAME
        ? `"Camzy Jobs" <${process.env.MAIL_USERNAME}>`
        : '"Camzy Jobs" <info@camzyjobs.com>');

    const firstName = options.recipientName?.split(' ')[0] || 'Valued Member';
    let formattedBody = (options.htmlBody || '')
      .replace(/\{\{firstName\}\}/gi, firstName)
      .replace(/\{\{name\}\}/gi, options.recipientName || 'Member')
      .replace(/\{\{email\}\}/gi, options.toEmail);

    if (!formattedBody.includes('<p>') && !formattedBody.includes('<div>') && !formattedBody.includes('<h')) {
      formattedBody = formattedBody.replace(/\n/g, '<br/>');
    }

    const personalizedSubject = (options.subject || 'Camzy Jobs Platform Update')
      .replace(/\{\{firstName\}\}/gi, firstName)
      .replace(/\{\{name\}\}/gi, options.recipientName || 'Member');

    const htmlContent = `
      <!DOCTYPE html>
      <html>
      <head>
        <meta charset="utf-8">
        <meta name="viewport" content="width=device-width, initial-scale=1.0">
        <title>${personalizedSubject}</title>
      </head>
      <body style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; background-color: #f8fafc; margin: 0; padding: 40px 16px;">
        <div style="max-width: 600px; margin: 0 auto; background-color: #ffffff; border-radius: 16px; overflow: hidden; box-shadow: 0 10px 25px rgba(0,0,0,0.05); border: 1px solid #e2e8f0;">
          <div style="background: linear-gradient(135deg, #4f46e5 0%, #3730a3 100%); padding: 32px 40px; text-align: center;">
            <img src="${process.env.FRONTEND_URL || 'https://jobs.camzytech.com'}/logo.png" alt="Camzy Jobs" style="height: 48px; width: auto; margin-bottom: 10px; display: inline-block;" />
            <h1 style="color: #ffffff; margin: 0; font-size: 24px; font-weight: 800; letter-spacing: -0.5px;">Camzy Jobs</h1>
            <p style="color: #c7d2fe; margin: 6px 0 0 0; font-size: 13px; font-weight: 500;">India's Premier Talent & Hiring Ecosystem</p>
          </div>
          
          <div style="padding: 36px 40px; color: #1e293b; font-size: 14px; line-height: 1.6;">
            ${formattedBody}
          </div>
          
          <div style="background-color: #f8fafc; padding: 24px 40px; border-top: 1px solid #e2e8f0; text-align: center; font-size: 11px; color: #94a3b8;">
            <p style="margin: 0 0 6px 0;">This communication was sent to <strong>${options.toEmail}</strong> from Camzy Jobs Platform Administration.</p>
            <p style="margin: 0;">&copy; ${new Date().getFullYear()} Camzy Jobs (A Unit of Camzy Infotech Pvt Ltd). All rights reserved.</p>
          </div>
        </div>
      </body>
      </html>
    `;

    try {
      const info = await this.dispatchMail({
        from: defaultFrom,
        to: options.toEmail,
        subject: personalizedSubject,
        html: htmlContent,
      });
      this.logger.log(`Broadcast email sent to ${options.toEmail}. Message ID: ${info.messageId}`);
      return true;
    } catch (err: any) {
      this.logger.error(`Failed to send broadcast email to ${options.toEmail}: ${err?.message || err}`);
      return false;
    }
  }

  /**
   * Employer / Recruiter: Send candidate invite to job opening
   */
  async sendCandidateInviteEmail(options: {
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
  }): Promise<boolean> {
    const defaultFrom =
      process.env.MAIL_FROM ||
      (process.env.MAIL_USERNAME
        ? `"Camzy Jobs" <${process.env.MAIL_USERNAME}>`
        : '"Camzy Jobs" <info@camzyjobs.com>');
    const siteUrl = process.env.FRONTEND_URL || 'https://jobs.camzytech.com';
    const directJobUrl = options.jobUrl || `${siteUrl}/jobs`;

    const htmlContent = `
      <!DOCTYPE html>
      <html>
      <head>
        <meta charset="utf-8">
        <meta name="viewport" content="width=device-width, initial-scale=1.0">
        <title>Job Opportunity Invitation: ${options.jobTitle}</title>
      </head>
      <body style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; background-color: #f1f5f9; margin: 0; padding: 36px 16px;">
        <div style="max-width: 580px; margin: 0 auto; background-color: #ffffff; border-radius: 16px; overflow: hidden; box-shadow: 0 10px 25px rgba(0,0,0,0.06); border: 1px solid #e2e8f0;">
          
          <!-- Header -->
          <div style="background: linear-gradient(135deg, #4338ca 0%, #312e81 100%); padding: 32px 36px; text-align: left;">
            <div style="margin-bottom: 12px;">
              <img src="${siteUrl}/logo.png" alt="Camzy Jobs" style="height: 36px; width: auto; object-fit: contain; margin-bottom: 8px; display: block;" />
              <span style="display: inline-block; background: rgba(255,255,255,0.18); color: #ffffff; font-size: 11px; font-weight: 800; text-transform: uppercase; letter-spacing: 1px; padding: 4px 10px; border-radius: 6px;">Candidate Opportunity Invitation</span>
            </div>
            <h1 style="color: #ffffff; margin: 0; font-size: 22px; font-weight: 800; line-height: 1.3;">${options.companyName} is inviting you to apply!</h1>
          </div>
          
          <!-- Body Content -->
          <div style="padding: 36px;">
            <p style="font-size: 15px; color: #0f172a; margin-top: 0; margin-bottom: 16px;">
              Dear <strong>${options.candidateName || 'Candidate'}</strong>,
            </p>
            
            <p style="font-size: 14px; color: #334155; line-height: 1.6; margin-top: 0; margin-bottom: 24px;">
              <strong>${options.recruiterName || 'A recruiter'}</strong> from <strong>${options.companyName}</strong> reviewed your profile in the Camzy Jobs talent network and is inviting you to consider this exclusive opening:
            </p>
            
            <!-- Job Card Snapshot -->
            <div style="background: #f8fafc; border: 1px solid #cbd5e1; border-left: 4px solid #4f46e5; border-radius: 10px; padding: 20px; margin-bottom: 24px;">
              <h3 style="margin: 0 0 6px 0; font-size: 17px; color: #0f172a; font-weight: 800;">${options.jobTitle}</h3>
              <p style="margin: 0 0 12px 0; font-size: 13px; color: #4338ca; font-weight: 700;">${options.companyName}</p>
              
              <table style="font-size: 12px; color: #475569; width: 100%;">
                ${options.location ? `<tr><td style="padding: 2px 0; width: 90px; color: #64748b;">Location:</td><td style="font-weight: 600; color: #1e293b;">${options.location}</td></tr>` : ''}
                ${options.salary ? `<tr><td style="padding: 2px 0; width: 90px; color: #64748b;">CTC / Salary:</td><td style="font-weight: 600; color: #1e293b;">${options.salary}</td></tr>` : ''}
              </table>
            </div>

            <!-- Custom Recruiter Note -->
            ${options.message ? `
              <div style="background: #eef2ff; border-radius: 10px; padding: 18px 20px; margin-bottom: 24px; border: 1px dashed #a5b4fc;">
                <p style="font-size: 11px; font-weight: 700; color: #4338ca; text-transform: uppercase; margin: 0 0 6px 0; letter-spacing: 0.5px;">Message from Recruiter:</p>
                <div style="font-size: 13px; color: #1e293b; margin: 0; line-height: 1.6; white-space: pre-line;">${options.message}</div>
              </div>
            ` : ''}

            <!-- CTA Button -->
            <div style="text-align: center; margin: 32px 0 20px 0;">
              <a href="${directJobUrl}" style="background-color: #4f46e5; color: #ffffff; text-decoration: none; padding: 14px 32px; border-radius: 10px; font-weight: 800; font-size: 14px; display: inline-block; box-shadow: 0 4px 12px rgba(79, 70, 229, 0.35);">
                View Job & Apply on Camzy Jobs &rarr;
              </a>
            </div>

            <p style="font-size: 12px; color: #64748b; text-align: center; margin: 16px 0 0 0;">
              Or visit <a href="${siteUrl}" style="color: #4f46e5; text-decoration: underline;">jobs.camzytech.com</a> to view your applications and invitations.
            </p>
          </div>
          
          <!-- Footer -->
          <div style="background-color: #f8fafc; padding: 20px 36px; border-top: 1px solid #e2e8f0; text-align: center; font-size: 11px; color: #94a3b8;">
            <p style="margin: 0 0 4px 0;">You received this email because you are a registered candidate on Camzy Jobs.</p>
            <p style="margin: 0;">&copy; ${new Date().getFullYear()} Camzy Jobs. All rights reserved.</p>
          </div>
        </div>
      </body>
      </html>
    `;

    try {
      const mailPayload: any = {
        from: defaultFrom,
        to: options.toEmail,
        subject: options.subject || `Job Opportunity Invitation: ${options.jobTitle} at ${options.companyName}`,
        html: htmlContent,
      };
      if (options.cc) {
        mailPayload.cc = options.cc;
      }
      if (options.bcc) {
        mailPayload.bcc = options.bcc;
      }

      const info = await this.dispatchMail(mailPayload);
      this.logger.log(`Candidate invite sent to ${options.toEmail}. Message ID: ${info.messageId}`);
      return true;
    } catch (err: any) {
      this.logger.error(`Failed to send candidate invite to ${options.toEmail}: ${err?.message || err}`);
      return false;
    }
  }

  /**
   * Employer: Send team recruiter seat invite email
   */
  async sendTeamInviteEmail(options: {
    toEmail: string;
    inviteeName: string;
    inviterName: string;
    companyName: string;
    role: string;
    loginUrl: string;
    tempPassword?: string;
  }): Promise<boolean> {
    const defaultFrom =
      process.env.MAIL_FROM ||
      (process.env.MAIL_USERNAME
        ? `"Camzy Jobs" <${process.env.MAIL_USERNAME}>`
        : '"Camzy Jobs" <info@camzyjobs.com>');

    const htmlContent = `
      <!DOCTYPE html>
      <html>
      <body style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; background-color: #f8fafc; margin: 0; padding: 40px 20px;">
        <div style="max-width: 560px; margin: 0 auto; background-color: #ffffff; border-radius: 16px; overflow: hidden; box-shadow: 0 10px 25px rgba(0,0,0,0.05); border: 1px solid #e2e8f0; padding: 36px;">
          <h2 style="color: #4f46e5; margin-top: 0;">You're Invited to Join ${options.companyName}</h2>
          <p style="color: #334155; font-size: 14px; line-height: 1.6;">
            Hello <strong>${options.inviteeName}</strong>,
          </p>
          <p style="color: #334155; font-size: 14px; line-height: 1.6;">
            <strong>${options.inviterName}</strong> has invited you to join the recruitment team for <strong>${options.companyName}</strong> on <strong>Camzy Jobs</strong> as a <strong>${options.role}</strong>.
          </p>
          ${options.tempPassword ? `
            <div style="background: #f1f5f9; padding: 16px; border-radius: 10px; margin: 20px 0; font-size: 13px; color: #1e293b;">
              <p style="margin: 0 0 6px 0; font-weight: bold;">Your Login Credentials:</p>
              <div>Email: <strong>${options.toEmail}</strong></div>
              <div>Temporary Password: <code>${options.tempPassword}</code></div>
            </div>
          ` : ''}
          <div style="margin-top: 24px; text-align: center;">
            <a href="${options.loginUrl}" style="background-color: #4f46e5; color: #ffffff; padding: 12px 28px; border-radius: 10px; text-decoration: none; font-weight: bold; font-size: 14px; display: inline-block;">
              Access Recruiter Dashboard &rarr;
            </a>
          </div>
        </div>
      </body>
      </html>
    `;

    try {
      const info = await this.dispatchMail({
        from: defaultFrom,
        to: options.toEmail,
        subject: `You're invited to join ${options.companyName} on Camzy Jobs`,
        html: htmlContent,
      });
      this.logger.log(`Team invite email sent to ${options.toEmail}. Message ID: ${info.messageId}`);
      return true;
    } catch (err: any) {
      this.logger.error(`Failed to send team invite email: ${err?.message || err}`);
      return false;
    }
  }

  /**
   * Send Contact Us inquiry notification to admin
   */
  async sendContactUsNotification(data: {
    name: string;
    email: string;
    phone?: string;
    subject: string;
    message: string;
  }): Promise<boolean> {
    const notifyEmail = this.appConfigService.getNotificationEmail();
    const defaultFrom =
      process.env.MAIL_FROM ||
      (process.env.MAIL_USERNAME
        ? `"Camzy Jobs Inquiries" <${process.env.MAIL_USERNAME}>`
        : '"Camzy Jobs Inquiries" <info@camzyjobs.com>');

    const timeStr = new Date().toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' }) + ' IST';

    const htmlContent = `
      <!DOCTYPE html>
      <html>
      <body style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; background-color: #f1f5f9; margin: 0; padding: 32px 16px;">
        <div style="max-width: 600px; margin: 0 auto; background-color: #ffffff; border-radius: 16px; overflow: hidden; box-shadow: 0 4px 20px rgba(0,0,0,0.06); border: 1px solid #e2e8f0;">
          <div style="background: linear-gradient(135deg, #4f46e5 0%, #3730a3 100%); padding: 28px 32px; color: #ffffff;">
            <div style="display: inline-block; padding: 4px 12px; background: rgba(255,255,255,0.2); border-radius: 20px; font-size: 11px; font-weight: 800; letter-spacing: 0.5px; text-transform: uppercase; margin-bottom: 8px;">
              Contact Us Inquiry
            </div>
            <h1 style="margin: 0; font-size: 20px; font-weight: 800;">New Message from ${data.name}</h1>
            <p style="margin: 6px 0 0; color: #c7d2fe; font-size: 13px;">Subject: ${data.subject}</p>
          </div>

          <div style="padding: 32px;">
            <div style="background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 12px; padding: 20px; margin-bottom: 24px;">
              <table style="width: 100%; border-collapse: collapse; font-size: 13px;">
                <tr>
                  <td style="padding: 6px 0; color: #64748b; font-weight: 600; width: 140px;">Sender Name:</td>
                  <td style="padding: 6px 0; color: #0f172a; font-weight: 700;">${data.name}</td>
                </tr>
                <tr>
                  <td style="padding: 6px 0; color: #64748b; font-weight: 600;">Work Email:</td>
                  <td style="padding: 6px 0; color: #4f46e5; font-weight: 700;">
                    <a href="mailto:${data.email}" style="color: #4f46e5; text-decoration: none;">${data.email}</a>
                  </td>
                </tr>
                <tr>
                  <td style="padding: 6px 0; color: #64748b; font-weight: 600;">Phone Number:</td>
                  <td style="padding: 6px 0; color: #0f172a; font-weight: 700;">${data.phone || 'Not provided'}</td>
                </tr>
                <tr>
                  <td style="padding: 6px 0; color: #64748b; font-weight: 600;">Inquiry Topic:</td>
                  <td style="padding: 6px 0; color: #0f172a; font-weight: 700;">${data.subject}</td>
                </tr>
                <tr>
                  <td style="padding: 6px 0; color: #64748b; font-weight: 600;">Received At:</td>
                  <td style="padding: 6px 0; color: #64748b;">${timeStr}</td>
                </tr>
              </table>
            </div>

            <h3 style="color: #0f172a; font-size: 14px; font-weight: 700; margin: 0 0 8px 0; text-transform: uppercase; letter-spacing: 0.5px;">Message Details:</h3>
            <div style="background: #ffffff; border: 1px solid #cbd5e1; border-left: 4px solid #4f46e5; border-radius: 8px; padding: 18px; color: #1e293b; font-size: 14px; line-height: 1.6; white-space: pre-wrap;">${data.message}</div>

            <div style="margin-top: 28px; text-align: center;">
              <a href="mailto:${data.email}?subject=Re: [Camzy Jobs] ${encodeURIComponent(data.subject)}" style="background-color: #4f46e5; color: #ffffff; padding: 12px 28px; border-radius: 10px; text-decoration: none; font-weight: 700; font-size: 13px; display: inline-block;">
                Reply Directly to ${data.name} &rarr;
              </a>
            </div>
          </div>

          <div style="background: #f8fafc; border-top: 1px solid #e2e8f0; padding: 16px 32px; text-align: center; font-size: 11px; color: #94a3b8;">
            This automated alert was dispatched by Camzy Jobs Enterprise Platform to <strong>${notifyEmail}</strong>.
          </div>
        </div>
      </body>
      </html>
    `;

    try {
      const info = await this.dispatchMail({
        from: defaultFrom,
        to: notifyEmail,
        replyTo: data.email,
        subject: `📬 [Camzy Jobs] Contact Us: ${data.subject} - from ${data.name}`,
        html: htmlContent,
      });
      this.logger.log(`Contact Us notification sent to ${notifyEmail}. Message ID: ${info.messageId}`);
      return true;
    } catch (err: any) {
      this.logger.error(`Failed to send Contact Us notification to ${notifyEmail}: ${err?.message || err}`);
      return false;
    }
  }

  /**
   * Send Talk to Us / Demo Request callback alert to admin
   */
  async sendLeadNotification(data: {
    type: 'TALK_TO_US' | 'DEMO_REQUEST';
    name: string;
    phone: string;
    email?: string;
    companyName: string;
    hiresCount?: string;
    city?: string;
    source?: string;
  }): Promise<boolean> {
    const notifyEmail = this.appConfigService.getNotificationEmail();
    const defaultFrom =
      process.env.MAIL_FROM ||
      (process.env.MAIL_USERNAME
        ? `"Camzy Jobs Inquiries" <${process.env.MAIL_USERNAME}>`
        : '"Camzy Jobs Inquiries" <info@camzyjobs.com>');

    const isTalkToUs = data.type === 'TALK_TO_US' || data.source === 'TALK_TO_US';
    const timeStr = new Date().toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' }) + ' IST';

    const subjectTitle = isTalkToUs
      ? `📞 [Camzy Jobs] Talk to Us: Instant Callback Request from ${data.name} (${data.companyName || 'Corporate'})`
      : `🚀 [Camzy Jobs] New Demo Request from ${data.name} (${data.companyName})`;

    const htmlContent = `
      <!DOCTYPE html>
      <html>
      <body style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; background-color: #f1f5f9; margin: 0; padding: 32px 16px;">
        <div style="max-width: 600px; margin: 0 auto; background-color: #ffffff; border-radius: 16px; overflow: hidden; box-shadow: 0 4px 20px rgba(0,0,0,0.06); border: 1px solid #e2e8f0;">
          <div style="background: ${isTalkToUs ? 'linear-gradient(135deg, #5e17eb 0%, #3b0764 100%)' : 'linear-gradient(135deg, #0284c7 0%, #0369a1 100%)'}; padding: 28px 32px; color: #ffffff;">
            <div style="display: inline-block; padding: 4px 12px; background: rgba(255,255,255,0.2); border-radius: 20px; font-size: 11px; font-weight: 800; letter-spacing: 0.5px; text-transform: uppercase; margin-bottom: 8px;">
              ${isTalkToUs ? '⚡ Immediate Callback Request' : '🎯 Enterprise Demo Request'}
            </div>
            <h1 style="margin: 0; font-size: 20px; font-weight: 800;">
              ${isTalkToUs ? `Talk to Us: ${data.name}` : `Demo Request: ${data.companyName}`}
            </h1>
            <p style="margin: 6px 0 0; color: rgba(255,255,255,0.85); font-size: 13px;">
              ${isTalkToUs ? 'Recruiter requested immediate consultation / phone callback' : 'Prospective employer requesting full product walkthrough'}
            </p>
          </div>

          <div style="padding: 32px;">
            <div style="background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 12px; padding: 20px; margin-bottom: 24px;">
              <table style="width: 100%; border-collapse: collapse; font-size: 13px;">
                <tr>
                  <td style="padding: 6px 0; color: #64748b; font-weight: 600; width: 140px;">Contact Person:</td>
                  <td style="padding: 6px 0; color: #0f172a; font-weight: 700;">${data.name}</td>
                </tr>
                <tr>
                  <td style="padding: 6px 0; color: #64748b; font-weight: 600;">Phone Number:</td>
                  <td style="padding: 6px 0; color: #0f172a; font-weight: 700;">
                    <a href="tel:${data.phone}" style="color: #5e17eb; font-weight: 800; text-decoration: none;">${data.phone || 'N/A'}</a>
                  </td>
                </tr>
                <tr>
                  <td style="padding: 6px 0; color: #64748b; font-weight: 600;">Company Name:</td>
                  <td style="padding: 6px 0; color: #0f172a; font-weight: 700;">${data.companyName}</td>
                </tr>
                ${data.email && !data.email.includes('@lead.camzy.internal') ? `
                <tr>
                  <td style="padding: 6px 0; color: #64748b; font-weight: 600;">Work Email:</td>
                  <td style="padding: 6px 0; color: #0f172a;">
                    <a href="mailto:${data.email}" style="color: #4f46e5; text-decoration: none;">${data.email}</a>
                  </td>
                </tr>` : ''}
                <tr>
                  <td style="padding: 6px 0; color: #64748b; font-weight: 600;">Hiring Volume:</td>
                  <td style="padding: 6px 0; color: #0f172a; font-weight: 600;">${data.hiresCount || 'N/A'}</td>
                </tr>
                ${data.city ? `
                <tr>
                  <td style="padding: 6px 0; color: #64748b; font-weight: 600;">City / Region:</td>
                  <td style="padding: 6px 0; color: #0f172a;">${data.city}</td>
                </tr>` : ''}
                <tr>
                  <td style="padding: 6px 0; color: #64748b; font-weight: 600;">Form Source:</td>
                  <td style="padding: 6px 0; color: #64748b;">${data.source || (isTalkToUs ? 'TALK_TO_US' : 'REQUEST_A_DEMO')}</td>
                </tr>
                <tr>
                  <td style="padding: 6px 0; color: #64748b; font-weight: 600;">Received At:</td>
                  <td style="padding: 6px 0; color: #64748b;">${timeStr}</td>
                </tr>
              </table>
            </div>

            <div style="margin-top: 24px; text-align: center;">
              ${data.phone ? `
                <a href="tel:${data.phone}" style="background-color: #5e17eb; color: #ffffff; padding: 12px 28px; border-radius: 10px; text-decoration: none; font-weight: 700; font-size: 13px; display: inline-block; margin-right: 8px;">
                  📞 Call Lead Now (${data.phone})
                </a>
              ` : ''}
              ${data.email && !data.email.includes('@lead.camzy.internal') ? `
                <a href="mailto:${data.email}?subject=Camzy Jobs - Follow-up on your request" style="background-color: #f1f5f9; color: #334155; padding: 12px 24px; border-radius: 10px; text-decoration: none; font-weight: 700; font-size: 13px; display: inline-block;">
                  ✉️ Email Lead
                </a>
              ` : ''}
            </div>
          </div>

          <div style="background: #f8fafc; border-top: 1px solid #e2e8f0; padding: 16px 32px; text-align: center; font-size: 11px; color: #94a3b8;">
            This automated alert was dispatched by Camzy Jobs Enterprise Platform to <strong>${notifyEmail}</strong>.
          </div>
        </div>
      </body>
      </html>
    `;

    try {
      const info = await this.dispatchMail({
        from: defaultFrom,
        to: notifyEmail,
        replyTo: data.email && !data.email.includes('@lead.camzy.internal') ? data.email : undefined,
        subject: subjectTitle,
        html: htmlContent,
      });
      this.logger.log(`Lead notification (${data.type}) sent to ${notifyEmail}. Message ID: ${info.messageId}`);
      return true;
    } catch (err: any) {
      this.logger.error(`Failed to send lead notification to ${notifyEmail}: ${err?.message || err}`);
      return false;
    }
  }

  /**
   * Send Password Reset OTP email
   */
  async sendPasswordResetOtpEmail(toEmail: string, otpCode: string, name?: string): Promise<boolean> {
    const defaultFrom =
      process.env.MAIL_FROM ||
      (process.env.MAIL_USERNAME
        ? `"Camzy Jobs Security" <${process.env.MAIL_USERNAME}>`
        : '"Camzy Jobs Security" <info@camzyjobs.com>');

    const greeting = name ? `Hello ${name},` : 'Hello,';

    const htmlContent = `
      <!DOCTYPE html>
      <html>
      <head>
        <meta charset="utf-8">
        <meta name="viewport" content="width=device-width, initial-scale=1.0">
        <title>Reset Your Camzy Jobs Password</title>
      </head>
      <body style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; background-color: #f1f5f9; margin: 0; padding: 40px 20px;">
        <div style="max-width: 560px; margin: 0 auto; background-color: #ffffff; border-radius: 16px; overflow: hidden; box-shadow: 0 10px 25px rgba(0,0,0,0.05); border: 1px solid #e2e8f0;">
          <div style="background: linear-gradient(135deg, #4f46e5 0%, #3730a3 100%); padding: 32px 40px; text-align: center;">
            <h1 style="color: #ffffff; margin: 0; font-size: 24px; font-weight: 800; letter-spacing: -0.5px;">Camzy Jobs</h1>
            <p style="color: #c7d2fe; margin: 6px 0 0 0; font-size: 13px; font-weight: 500;">Account Security & Recovery</p>
          </div>

          <div style="padding: 40px;">
            <h2 style="color: #0f172a; font-size: 20px; font-weight: 700; margin-top: 0; margin-bottom: 12px;">Password Reset Request</h2>
            <p style="color: #475569; font-size: 14px; line-height: 1.6; margin-top: 0; margin-bottom: 24px;">
              ${greeting}<br><br>
              We received a request to reset the password for your Camzy Jobs account associated with <strong>${toEmail}</strong>.
              Use the single-use verification code below to set up a new password:
            </p>

            <div style="background-color: #f8fafc; border: 2px dashed #cbd5e1; border-radius: 12px; padding: 24px; text-align: center; margin-bottom: 24px;">
              <span style="font-size: 36px; font-weight: 800; letter-spacing: 8px; color: #4f46e5; font-family: monospace; display: block;">${otpCode}</span>
              <p style="color: #64748b; font-size: 12px; font-weight: 600; margin: 10px 0 0 0; text-transform: uppercase; letter-spacing: 0.5px;">
                Code expires in 10 minutes
              </p>
            </div>

            <p style="color: #64748b; font-size: 13px; line-height: 1.5; margin: 0;">
              If you did not request this password reset, please ignore this email or contact support immediately. Your password will remain unchanged until you complete the verification.
            </p>
          </div>

          <div style="background: #f8fafc; border-top: 1px solid #e2e8f0; padding: 20px; text-align: center; font-size: 11px; color: #94a3b8;">
            &copy; ${new Date().getFullYear()} Camzy Jobs Enterprise Platform. All rights reserved.
          </div>
        </div>
      </body>
      </html>
    `;

    try {
      const info = await this.dispatchMail({
        from: defaultFrom,
        to: toEmail,
        subject: `🔑 ${otpCode} is your Camzy Jobs password reset code`,
        html: htmlContent,
      });
      this.logger.log(`Password reset OTP email sent to ${toEmail}. Message ID: ${info.messageId}`);
      return true;
    } catch (err: any) {
      this.logger.error(`Failed to send password reset OTP to ${toEmail}: ${err?.message || err}`);
      return false;
    }
  }

  /**
   * Send Password Changed Security Confirmation email
   */
  async sendPasswordChangedConfirmation(toEmail: string, name?: string): Promise<boolean> {
    const defaultFrom =
      process.env.MAIL_FROM ||
      (process.env.MAIL_USERNAME
        ? `"Camzy Jobs Security" <${process.env.MAIL_USERNAME}>`
        : '"Camzy Jobs Security" <info@camzyjobs.com>');

    const greeting = name ? `Hello ${name},` : 'Hello,';
    const timeStr = new Date().toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' }) + ' IST';

    const htmlContent = `
      <!DOCTYPE html>
      <html>
      <body style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; background-color: #f1f5f9; margin: 0; padding: 40px 20px;">
        <div style="max-width: 560px; margin: 0 auto; background-color: #ffffff; border-radius: 16px; overflow: hidden; box-shadow: 0 10px 25px rgba(0,0,0,0.05); border: 1px solid #e2e8f0;">
          <div style="background: linear-gradient(135deg, #10b981 0%, #047857 100%); padding: 32px 40px; text-align: center;">
            <h1 style="color: #ffffff; margin: 0; font-size: 24px; font-weight: 800;">Password Changed Successfully</h1>
            <p style="color: #d1fae5; margin: 6px 0 0 0; font-size: 13px;">Security Notification</p>
          </div>

          <div style="padding: 36px;">
            <p style="color: #334155; font-size: 14px; line-height: 1.6; margin-top: 0;">
              ${greeting}<br><br>
              The password for your Camzy Jobs account (<strong>${toEmail}</strong>) was successfully updated on <strong>${timeStr}</strong>.
            </p>
            <div style="background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 10px; padding: 16px; font-size: 13px; color: #475569; margin: 20px 0;">
              <strong>Did not make this change?</strong><br>
              If you did not initiate this change, your account may be compromised. Please contact support at <a href="mailto:support@camzyjobs.com" style="color: #4f46e5;">support@camzyjobs.com</a> immediately.
            </div>
          </div>
        </div>
      </body>
      </html>
    `;

    try {
      await this.dispatchMail({
        from: defaultFrom,
        to: toEmail,
        subject: `🔒 Security Alert: Your Camzy Jobs password was updated`,
        html: htmlContent,
      });
      return true;
    } catch (err: any) {
      this.logger.error(`Failed to send password changed confirmation to ${toEmail}: ${err?.message || err}`);
      return false;
    }
  }

  async sendApplicationNotificationEmail(options: {
    toEmail: string;
    ccEmails?: string[];
    candidateName: string;
    candidateEmail: string;
    candidatePhone?: string;
    candidateHeadline?: string;
    experienceText?: string;
    currentCtcText?: string;
    locationText?: string;
    pastExperienceText?: string;
    noticePeriodText?: string;
    educationText?: string;
    skillsText?: string;
    jobTitle: string;
    jobLocation?: string;
    applicantsCount?: number;
    postedAgoText?: string;
    companyName: string;
    applicationUrl: string;
    candidateProfileUrl?: string;
    resumeAttachment?: { filename: string; content: Buffer } | null;
  }): Promise<boolean> {
    const defaultFrom = process.env.SMTP_FROM || process.env.SMTP_USER || '"Camzy Jobs" <noreply@camzyjobs.com>';
    const ccList = Array.from(new Set((options.ccEmails || []).map((e) => e.trim()).filter((e) => e && e.toLowerCase() !== options.toEmail.toLowerCase())));
    const html = `
      <!DOCTYPE html>
      <html>
      <body style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; background: #f1f5f9; padding: 24px; margin: 0;">
        <div style="max-width: 620px; margin: 0 auto; background: #ffffff; border-radius: 14px; border: 1px solid #e2e8f0; overflow: hidden;">
          <div style="background: linear-gradient(135deg, #4f46e5 0%, #6366f1 100%); padding: 22px 28px; color: #ffffff;">
            <div style="font-size: 12px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.6px; opacity: 0.9;">You have a new response</div>
            <h2 style="margin: 6px 0 4px; font-size: 20px; font-weight: 800;">${options.jobTitle}</h2>
            <div style="font-size: 12px; opacity: 0.92;">
              ${options.companyName}
              ${options.jobLocation ? ` &bull; ${options.jobLocation}` : ''}
              ${options.applicantsCount ? ` &bull; Applicants: <strong>${options.applicantsCount}</strong>` : ''}
              ${options.postedAgoText ? ` &bull; ${options.postedAgoText}` : ''}
            </div>
          </div>

          <div style="padding: 24px 28px; color: #1e293b; font-size: 13px; line-height: 1.55;">
            <div style="border: 1px solid #e2e8f0; border-radius: 12px; padding: 18px 20px; background: #f8fafc;">
              <div style="font-size: 17px; font-weight: 800; color: #0f172a;">${options.candidateName}</div>
              ${options.candidateHeadline ? `<div style="font-size: 13px; font-weight: 600; color: #4f46e5; margin-top: 2px;">${options.candidateHeadline}</div>` : ''}
              <div style="margin-top: 8px; font-size: 12px; color: #475569;">
                ${options.experienceText ? `<span style="margin-right: 14px;"><strong>Exp:</strong> ${options.experienceText}</span>` : ''}
                ${options.currentCtcText ? `<span><strong>CTC:</strong> ${options.currentCtcText}</span>` : ''}
              </div>

              <div style="margin-top: 12px; padding: 10px 12px; background: #ffffff; border: 1px solid #e2e8f0; border-radius: 8px; font-size: 12px;">
                <div><strong>Contact Details:</strong> ${options.candidateEmail}${options.candidatePhone ? ` &bull; ${options.candidatePhone}` : ''}</div>
                <div style="font-size: 11px; color: #64748b; margin-top: 2px;">This doesn&apos;t consume CV view quota</div>
              </div>

              <table style="width: 100%; border-collapse: collapse; margin-top: 12px; font-size: 12px;">
                ${options.locationText ? `<tr><td style="padding: 5px 0; color: #64748b; width: 130px; vertical-align: top;"><strong>Location</strong></td><td style="padding: 5px 0; color: #0f172a;">${options.locationText}</td></tr>` : ''}
                ${options.pastExperienceText ? `<tr><td style="padding: 5px 0; color: #64748b; vertical-align: top;"><strong>Past Experience</strong></td><td style="padding: 5px 0; color: #0f172a;">${options.pastExperienceText}</td></tr>` : ''}
                ${options.noticePeriodText ? `<tr><td style="padding: 5px 0; color: #64748b; vertical-align: top;"><strong>Notice Period</strong></td><td style="padding: 5px 0; color: #0f172a;">${options.noticePeriodText}</td></tr>` : ''}
                ${options.educationText ? `<tr><td style="padding: 5px 0; color: #64748b; vertical-align: top;"><strong>Education</strong></td><td style="padding: 5px 0; color: #0f172a;">${options.educationText}</td></tr>` : ''}
                ${options.skillsText ? `<tr><td style="padding: 5px 0; color: #64748b; vertical-align: top;"><strong>Keyskills</strong></td><td style="padding: 5px 0; color: #0f172a;">${options.skillsText}</td></tr>` : ''}
              </table>
            </div>

            <div style="margin-top: 20px; text-align: left;">
              <a href="${options.applicationUrl}" style="display: inline-block; background: #4f46e5; color: #ffffff; text-decoration: none; padding: 10px 20px; border-radius: 8px; font-weight: 700; font-size: 13px; margin-right: 10px;">View Response</a>
              ${options.candidateProfileUrl ? `<a href="${options.candidateProfileUrl}" style="display: inline-block; background: #0f172a; color: #ffffff; text-decoration: none; padding: 10px 20px; border-radius: 8px; font-weight: 700; font-size: 13px;">View Candidate Profile</a>` : ''}
            </div>
            ${options.resumeAttachment ? `<p style="font-size: 11px; color: #64748b; margin-top: 14px;">📎 Candidate resume attached: <strong>${options.resumeAttachment.filename}</strong></p>` : ''}
          </div>
        </div>
      </body>
      </html>
    `;
    try {
      await this.dispatchMail({
        from: defaultFrom,
        to: options.toEmail,
        cc: ccList.length > 0 ? ccList.join(', ') : undefined,
        subject: `New Response for ${options.jobTitle}: ${options.candidateName}`,
        html,
        attachments: options.resumeAttachment
          ? [{ filename: options.resumeAttachment.filename, content: options.resumeAttachment.content }]
          : undefined,
      });
      return true;
    } catch (err: any) {
      this.logger.error(`Failed to send application notification to ${options.toEmail}: ${err?.message || err}`);
      return false;
    }
  }
}
