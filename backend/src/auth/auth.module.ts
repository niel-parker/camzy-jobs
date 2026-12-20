import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AuthController } from './auth.controller';
import { AuthService } from './auth.service';
import { User } from '../users/entities/user.entity';
import { Tenant } from '../tenants/entities/tenant.entity';
import { Candidate } from '../candidates/entities/candidate.entity';
import { TenantSubscription } from '../subscriptions/entities/tenant-subscription.entity';
import { SubscriptionPlan } from '../subscriptions/entities/subscription-plan.entity';
import { RestrictedDomain } from '../admin/entities/restricted-domain.entity';
import { LoginActivity } from '../admin/entities/login-activity.entity';
import { InternalRole } from '../admin/entities/internal-role.entity';
import { DemoRequest } from '../admin/entities/demo-request.entity';
import { MailModule } from '../mail/mail.module';
import { SmsModule } from '../sms/sms.module';

@Module({
  imports: [
    TypeOrmModule.forFeature([User, Tenant, Candidate, TenantSubscription, SubscriptionPlan, RestrictedDomain, LoginActivity, InternalRole, DemoRequest]),
    MailModule,
    SmsModule,
  ],
  controllers: [AuthController],
  providers: [AuthService],
  exports: [AuthService],
})
export class AuthModule {}
