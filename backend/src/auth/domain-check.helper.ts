import { Repository } from 'typeorm';
import { User, UserRole } from '../users/entities/user.entity';
import { Tenant } from '../tenants/entities/tenant.entity';

const GENERIC_PLACEHOLDER_HOSTS = new Set([
  'example.com',
  'www.example.com',
  'example.org',
  'localhost',
  '127.0.0.1',
  'lead.camzy.internal',
  'phoneuser.com',
]);

export function extractEmailDomain(emailOrDomain?: string | null): string {
  if (!emailOrDomain || typeof emailOrDomain !== 'string') return '';
  const trimmed = emailOrDomain.toLowerCase().trim();
  if (!trimmed) return '';
  const domain = trimmed.includes('@')
    ? trimmed.split('@').pop()?.trim() || ''
    : trimmed.replace(/^@+/, '');
  return domain;
}

export function extractWebsiteHostname(website?: string | null): string {
  if (!website || typeof website !== 'string') return '';
  const raw = website.trim().toLowerCase();
  if (!raw) return '';
  try {
    const parsed = new URL(raw.startsWith('http://') || raw.startsWith('https://') ? raw : `https://${raw}`);
    return parsed.hostname.replace(/^www\./, '');
  } catch {
    return '';
  }
}

/**
 * Checks if any existing company (Tenant) is already registered using the given domain.
 * Matches corporate employer user emails (@domain) or verified company website hostnames.
 */
export async function findRegisteredCompanyByDomain(
  userRepo: Repository<User>,
  tenantRepo: Repository<Tenant>,
  domain: string,
): Promise<{ tenantId: string; companyName: string } | null> {
  const cleanDomain = extractEmailDomain(domain).replace(/^www\./, '');
  if (!cleanDomain || GENERIC_PLACEHOLDER_HOSTS.has(cleanDomain)) {
    return null;
  }

  // 1. Check employer/company users belonging to an existing tenant with an exact @domain email
  const employerRoles = [
    UserRole.COMPANY_ADMIN,
    UserRole.RECRUITER,
    UserRole.CONSULTANCY_ADMIN,
    UserRole.AGENCY_AGENT,
  ];

  const matchingUsers = await userRepo
    .createQueryBuilder('u')
    .innerJoinAndSelect('u.tenant', 't')
    .where('u.tenantId IS NOT NULL')
    .andWhere('u.role IN (:...roles)', { roles: employerRoles })
    .andWhere('LOWER(u.email) LIKE :pattern', { pattern: `%@${cleanDomain}` })
    .getMany();

  const exactUserMatch = matchingUsers.find(
    (u) => extractEmailDomain(u.email) === cleanDomain && Boolean(u.tenant),
  );

  if (exactUserMatch && exactUserMatch.tenant) {
    return {
      tenantId: exactUserMatch.tenant.id,
      companyName: exactUserMatch.tenant.name,
    };
  }

  // 2. Also check registered company website hostname (excluding placeholders)
  const matchingTenants = await tenantRepo
    .createQueryBuilder('t')
    .where('t.website IS NOT NULL AND LOWER(t.website) LIKE :pattern', {
      pattern: `%${cleanDomain}%`,
    })
    .getMany();

  const exactTenantMatch = matchingTenants.find((t) => {
    const host = extractWebsiteHostname(t.website);
    return Boolean(host) && !GENERIC_PLACEHOLDER_HOSTS.has(host) && host === cleanDomain;
  });

  if (exactTenantMatch) {
    return {
      tenantId: exactTenantMatch.id,
      companyName: exactTenantMatch.name,
    };
  }

  return null;
}
