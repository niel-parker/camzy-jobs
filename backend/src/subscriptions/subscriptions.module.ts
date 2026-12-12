import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { SubscriptionsController } from './subscriptions.controller';
import { SubscriptionsService } from './subscriptions.service';
import { RazorpayService } from './razorpay.service';
import { SubscriptionPlan } from './entities/subscription-plan.entity';
import { TenantSubscription } from './entities/tenant-subscription.entity';
import { BillingTransaction } from './entities/billing-transaction.entity';
import { CandidateProfileUnlock } from './entities/candidate-profile-unlock.entity';
import { Tenant } from '../tenants/entities/tenant.entity';
import { JobPosting } from '../jobs/entities/job-posting.entity';
import { User } from '../users/entities/user.entity';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      SubscriptionPlan,
      TenantSubscription,
      BillingTransaction,
      CandidateProfileUnlock,
      Tenant,
      JobPosting,
      User,
    ]),
  ],
  controllers: [SubscriptionsController],
  providers: [SubscriptionsService, RazorpayService],
  exports: [SubscriptionsService, RazorpayService],
})
export class SubscriptionsModule {}
