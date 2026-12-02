import { Controller, Get, Post, Body, BadRequestException } from '@nestjs/common';
import { ApiTags, ApiOperation } from '@nestjs/swagger';
import { SmsService } from './sms.service';

@ApiTags('SMS Services')
@Controller('api/v1/sms')
export class SmsController {
  constructor(private readonly smsService: SmsService) {}

  @Get('status')
  @ApiOperation({ summary: 'Check SMS gateway configuration status' })
  getSmsStatus() {
    return this.smsService.getStatus();
  }

  @Post('test')
  @ApiOperation({ summary: 'Dispatch a test OTP SMS to verify gateway delivery' })
  async sendTestSms(@Body() body: { mobile: string; otp?: string }) {
    if (!body?.mobile) {
      throw new BadRequestException('A valid 10-digit mobile number is required');
    }
    const otp = body.otp?.trim() || Math.floor(100000 + Math.random() * 900000).toString();
    return await this.smsService.sendOtpSms(body.mobile, otp);
  }
}
