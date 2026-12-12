import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
  Index,
} from 'typeorm';

@Entity('candidate_profile_unlocks')
@Index(['tenantId', 'candidateId'], { unique: true })
export class CandidateProfileUnlock {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ name: 'tenant_id', length: 64 })
  tenantId: string;

  @Column({ name: 'candidate_id', length: 64 })
  candidateId: string;

  @Column({ name: 'unlocked_by_user_id', type: 'varchar', length: 64, nullable: true })
  unlockedByUserId: string | null;

  @Column({ name: 'action_type', type: 'varchar', length: 32, nullable: true })
  actionType: string | null;

  @Column({ name: 'unlocked_at', type: 'timestamp' })
  unlockedAt: Date;

  @Column({ name: 'expires_at', type: 'timestamp' })
  expiresAt: Date;

  @CreateDateColumn()
  createdAt: Date;

  @UpdateDateColumn()
  updatedAt: Date;
}
