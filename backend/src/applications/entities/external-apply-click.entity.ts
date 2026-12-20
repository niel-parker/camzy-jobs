import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  Index,
} from 'typeorm';

@Entity('external_apply_clicks')
export class ExternalApplyClick {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Index()
  @Column({ type: 'varchar', length: 36 })
  jobId: string;

  @Index()
  @Column({ type: 'varchar', length: 36, nullable: true })
  tenantId?: string | null;

  @Index()
  @Column({ type: 'varchar', length: 36, nullable: true })
  candidateId?: string | null;

  @Column({ type: 'varchar', length: 255, nullable: true })
  candidateName?: string | null;

  @Column({ type: 'varchar', length: 255, nullable: true })
  candidateEmail?: string | null;

  @Column({ type: 'varchar', length: 100, nullable: true })
  ipAddress?: string | null;

  @Column({ type: 'text', nullable: true })
  userAgent?: string | null;

  @Column({ type: 'varchar', length: 100, nullable: true })
  deviceType?: string | null;

  @Column({ type: 'varchar', length: 100, nullable: true })
  browser?: string | null;

  @Column({ type: 'varchar', length: 100, nullable: true })
  os?: string | null;

  @Column({ type: 'varchar', length: 1000, nullable: true })
  targetUrl?: string | null;

  @CreateDateColumn()
  createdAt: Date;
}
