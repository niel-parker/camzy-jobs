import { Entity, PrimaryGeneratedColumn, Column, CreateDateColumn, OneToMany } from 'typeorm';
import { TenantSubscription } from './tenant-subscription.entity';

export enum PlanCode {
  FREE = 'FREE',
  GROWTH = 'GROWTH',
  PRO = 'PRO',
  ENTERPRISE = 'ENTERPRISE',
}

@Entity('subscription_plans')
export class SubscriptionPlan {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ length: 100 })
  name: string;

  @Column({ length: 100 })
  code: string;

  @Column({ type: 'varchar', length: 20, default: 'PLAN' })
  planType: 'PLAN' | 'ADDON';

  @Column({ type: 'decimal', precision: 10, scale: 2, default: 0 })
  priceMonthly: number;

  @Column({ type: 'decimal', precision: 10, scale: 2, default: 0 })
  priceYearly: number;

  @Column({ type: 'int', default: 2 })
  maxActiveJobs: number;

  @Column({ type: 'int', default: 0 })
  maxResumeDownloads: number;

  @Column({ type: 'int', default: 0 })
  maxFeaturedJobs: number;

  @Column({ type: 'int', default: 1 })
  maxTeamSeats: number;

  @Column({ type: 'int', default: 0 })
  maxCandidateInvites: number;

  @Column({ default: true })
  isActive: boolean;

  @Column({ type: 'json', nullable: true })
  features: string[];

  @OneToMany(() => TenantSubscription, (sub) => sub.plan)
  subscriptions: TenantSubscription[];

  @CreateDateColumn()
  createdAt: Date;
}
