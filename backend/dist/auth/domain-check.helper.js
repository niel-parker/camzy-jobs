"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.extractEmailDomain = extractEmailDomain;
exports.extractWebsiteHostname = extractWebsiteHostname;
exports.findRegisteredCompanyByDomain = findRegisteredCompanyByDomain;
const user_entity_1 = require("../users/entities/user.entity");
const GENERIC_PLACEHOLDER_HOSTS = new Set([
    'example.com',
    'www.example.com',
    'example.org',
    'localhost',
    '127.0.0.1',
    'lead.camzy.internal',
    'phoneuser.com',
]);
function extractEmailDomain(emailOrDomain) {
    if (!emailOrDomain || typeof emailOrDomain !== 'string')
        return '';
    const trimmed = emailOrDomain.toLowerCase().trim();
    if (!trimmed)
        return '';
    const domain = trimmed.includes('@')
        ? trimmed.split('@').pop()?.trim() || ''
        : trimmed.replace(/^@+/, '');
    return domain;
}
function extractWebsiteHostname(website) {
    if (!website || typeof website !== 'string')
        return '';
    const raw = website.trim().toLowerCase();
    if (!raw)
        return '';
    try {
        const parsed = new URL(raw.startsWith('http://') || raw.startsWith('https://') ? raw : `https://${raw}`);
        return parsed.hostname.replace(/^www\./, '');
    }
    catch {
        return '';
    }
}
async function findRegisteredCompanyByDomain(userRepo, tenantRepo, domain) {
    const cleanDomain = extractEmailDomain(domain).replace(/^www\./, '');
    if (!cleanDomain || GENERIC_PLACEHOLDER_HOSTS.has(cleanDomain)) {
        return null;
    }
    const employerRoles = [
        user_entity_1.UserRole.COMPANY_ADMIN,
        user_entity_1.UserRole.RECRUITER,
        user_entity_1.UserRole.CONSULTANCY_ADMIN,
        user_entity_1.UserRole.AGENCY_AGENT,
    ];
    const matchingUsers = await userRepo
        .createQueryBuilder('u')
        .innerJoinAndSelect('u.tenant', 't')
        .where('u.tenantId IS NOT NULL')
        .andWhere('u.role IN (:...roles)', { roles: employerRoles })
        .andWhere('LOWER(u.email) LIKE :pattern', { pattern: `%@${cleanDomain}` })
        .getMany();
    const exactUserMatch = matchingUsers.find((u) => extractEmailDomain(u.email) === cleanDomain && Boolean(u.tenant));
    if (exactUserMatch && exactUserMatch.tenant) {
        return {
            tenantId: exactUserMatch.tenant.id,
            companyName: exactUserMatch.tenant.name,
        };
    }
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
//# sourceMappingURL=domain-check.helper.js.map