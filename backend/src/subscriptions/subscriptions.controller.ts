import { Body, Controller, Get, Headers, Post, Query } from '@nestjs/common';
import { ApiOperation, ApiTags, ApiResponse } from '@nestjs/swagger';
import { SubscriptionsService } from './subscriptions.service';
import { RazorpayService, CreateRazorpayOrderDto, VerifyRazorpayPaymentDto } from './razorpay.service';

@ApiTags('Subscriptions & Company Monetization')
@Controller('api/v1/subscriptions')
export class SubscriptionsController {
  constructor(
    private readonly subscriptionsService: SubscriptionsService,
    private readonly razorpayService: RazorpayService,
  ) {}

  @Get('plans')
  @ApiOperation({ summary: 'Get available company subscription plans & quota packages' })
  async findAllPlans() {
    return await this.subscriptionsService.findAllPlans();
  }

  @Get('addons')
  @ApiOperation({ summary: 'Get available quota add-on packs configured by Super Admin' })
  async findAllAddons() {
    return await this.subscriptionsService.findAllAddons();
  }

  @Get('current')
  @ApiOperation({ summary: 'Get live subscription status, limits, and real-time quota consumption for tenant' })
  async getCurrentSubscription(@Query('tenantId') tenantId?: string) {
    return await this.subscriptionsService.getCurrentSubscription(tenantId);
  }

  @Get('transactions')
  @ApiOperation({ summary: 'Fetch billing transaction history and invoices for tenant or platform' })
  async getTransactions(@Query('tenantId') tenantId?: string) {
    return await this.subscriptionsService.getTransactions(tenantId);
  }

  @Post('upgrade')
  @ApiOperation({ summary: 'Upgrade company subscription plan directly (for free starter tier)' })
  async upgradePlan(
    @Body() body: { tenantId?: string; planCode: string; billingCycle?: 'monthly' | 'yearly'; paymentMethod?: string },
  ) {
    return await this.subscriptionsService.upgradePlan(
      body.tenantId || 'techcorp-global',
      body.planCode,
      body.billingCycle || 'monthly',
      body.paymentMethod,
    );
  }

  @Post('topup')
  @ApiOperation({ summary: 'Purchase extra quota add-on pack (blocked on Trial plan) and generate invoice' })
  async purchaseTopup(
    @Body() body: { tenantId?: string; topupType: string; paymentMethod?: string },
  ) {
    return await this.subscriptionsService.purchaseTopup(
      body.tenantId || 'techcorp-global',
      body.topupType,
      body.paymentMethod,
    );
  }

  @Get('unlocked-candidates')
  @ApiOperation({ summary: 'Get active 30-day unlocked candidate IDs for tenant' })
  async getUnlockedCandidates(@Query('tenantId') tenantId?: string) {
    return await this.subscriptionsService.getUnlockedCandidates(tenantId);
  }

  @Post('consume-download')
  @ApiOperation({ summary: 'Record and decrement resume download from company monthly quota (deduplicated per candidate for 30 days)' })
  async trackResumeDownload(
    @Body() body: { tenantId?: string; candidateId?: string; userId?: string; actionType?: string },
  ) {
    return await this.subscriptionsService.trackResumeDownload(
      body.tenantId || 'techcorp-global',
      body.candidateId,
      body.userId,
      body.actionType,
    );
  }

  // --- Razorpay Payment Gateway Endpoints ---

  @Post('razorpay/create-order')
  @ApiOperation({ summary: 'Create Razorpay standard checkout order for subscription or quota topup' })
  @ApiResponse({ status: 201, description: 'Razorpay order generated with orderId and keyId' })
  async createRazorpayOrder(@Body() body: CreateRazorpayOrderDto) {
    return await this.razorpayService.createOrder(body);
  }

  @Post('razorpay/verify-payment')
  @ApiOperation({ summary: 'Verify Razorpay payment signature (HMAC-SHA256) and activate plan/quotas' })
  @ApiResponse({ status: 200, description: 'Payment verified and plan/quota provisioned' })
  async verifyRazorpayPayment(@Body() body: VerifyRazorpayPaymentDto) {
    return await this.razorpayService.verifyPayment(body);
  }

  @Post('razorpay/webhook')
  @ApiOperation({ summary: 'Razorpay Webhook listener for asynchronous payment capture' })
  async handleRazorpayWebhook(
    @Body() body: any,
    @Headers('x-razorpay-signature') signature: string,
  ) {
    return await this.razorpayService.handleWebhook(body, signature);
  }
}
