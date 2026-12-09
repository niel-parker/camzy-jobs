import { Repository } from 'typeorm';
import { User } from '../users/entities/user.entity';
import { Tenant } from '../tenants/entities/tenant.entity';
export declare function extractEmailDomain(emailOrDomain?: string | null): string;
export declare function extractWebsiteHostname(website?: string | null): string;
export declare function findRegisteredCompanyByDomain(userRepo: Repository<User>, tenantRepo: Repository<Tenant>, domain: string): Promise<{
    tenantId: string;
    companyName: string;
} | null>;
