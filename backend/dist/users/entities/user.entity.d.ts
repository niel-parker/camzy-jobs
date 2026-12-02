import { Tenant } from '../../tenants/entities/tenant.entity';
import { Candidate } from '../../candidates/entities/candidate.entity';
export declare enum UserRole {
    SUPER_ADMIN = "SUPER_ADMIN",
    COMPANY_ADMIN = "COMPANY_ADMIN",
    RECRUITER = "RECRUITER",
    CONSULTANCY_ADMIN = "CONSULTANCY_ADMIN",
    AGENCY_AGENT = "AGENCY_AGENT",
    CANDIDATE = "CANDIDATE"
}
export declare enum UserStatus {
    ACTIVE = "ACTIVE",
    INACTIVE = "INACTIVE",
    SUSPENDED = "SUSPENDED",
    BANNED = "BANNED"
}
export declare class User {
    id: string;
    email: string;
    passwordHash: string;
    firstName: string;
    lastName: string;
    role: UserRole;
    phoneNumber: string;
    avatarUrl: string;
    isEmailVerified: boolean;
    isPhoneVerified: boolean;
    lastLoginAt: Date;
    status: UserStatus;
    tenant: Tenant;
    tenantId: string;
    candidate: Candidate;
    createdAt: Date;
    updatedAt: Date;
}
