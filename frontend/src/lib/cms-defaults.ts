export interface AboutMetricItem {
  value: string;
  label: string;
}

export interface AboutPillarItem {
  icon: string;
  title: string;
  description: string;
}

export interface AboutUsStructuredData {
  badgeText: string;
  heroTitle: string;
  heroSubtitle: string;
  metrics: AboutMetricItem[];
  sectionTitle: string;
  pillars: AboutPillarItem[];
  ctaTitle: string;
  ctaSubtitle: string;
  ctaPrimaryText: string;
  ctaPrimaryHref: string;
  ctaSecondaryText: string;
  ctaSecondaryHref: string;
}

export interface ContactUsStructuredData {
  badgeText: string;
  heroTitle: string;
  heroSubtitle: string;
  infoTitle: string;
  supportEmailLabel: string;
  supportEmail: string;
  salesEmailLabel: string;
  salesEmail: string;
  phoneLabel: string;
  phone: string;
  hours: string;
  addressLabel: string;
  addressLine1: string;
  addressLine2: string;
  slaTitle: string;
  slaDescription: string;
  formTitle: string;
  formSubtitle: string;
  subjectOptions: string[];
}

export const DEFAULT_ABOUT_US_DATA: AboutUsStructuredData = {
  badgeText: 'About Camzy Jobs',
  heroTitle: 'Building Precision Hiring Infrastructure for Modern Enterprises',
  heroSubtitle:
    'Camzy Jobs connects ambitious talent with verified companies and staffing agencies through structured Applicant Tracking, live analytics, and seamless recruiter workspaces.',
  metrics: [
    { value: '10,000+', label: 'Verified Companies' },
    { value: '2.5 Million+', label: 'Active Candidates' },
    { value: '99.9%', label: 'Platform Uptime SLA' },
    { value: '1-Click', label: 'Candidate ATS Kanban' },
  ],
  sectionTitle: 'Why Enterprise Teams Choose Camzy Jobs',
  pillars: [
    {
      icon: 'Building2',
      title: 'Multi-Tenant Corporate Workspaces',
      description:
        'Dedicated employer dashboards with team seats, role-based access control, branded company microsites, and audit logs.',
    },
    {
      icon: 'Users',
      title: 'Recruiter Screening & ATS Kanban',
      description:
        'Manage applicants visually across Screening, Shortlisted, Interviewing, and Hired columns with automated email triggers.',
    },
    {
      icon: 'ShieldCheck',
      title: 'Super Admin Governance & Auditing',
      description:
        'Strict company verification, domain blacklists, real-time revenue telemetry, and fraud mitigation protecting job seekers.',
    },
  ],
  ctaTitle: 'Ready to Scale Your Technical & Executive Hiring?',
  ctaSubtitle: 'Join thousands of organizations automating their entire talent pipeline.',
  ctaPrimaryText: 'Create Employer Account',
  ctaPrimaryHref: '/auth/register/company',
  ctaSecondaryText: 'Browse Open Jobs',
  ctaSecondaryHref: '/jobs',
};

export const DEFAULT_CONTACT_US_DATA: ContactUsStructuredData = {
  badgeText: 'Customer Success & Sales',
  heroTitle: 'Get in Touch With Camzy Jobs',
  heroSubtitle:
    'Whether you are an enterprise talent leader seeking custom deployment or a job seeker needing platform assistance, our team is ready to help.',
  infoTitle: 'Contact Information',
  supportEmailLabel: 'Enterprise Support Email',
  supportEmail: 'support@camzyjobs.com',
  salesEmailLabel: 'Sales Email',
  salesEmail: 'sales@camzyjobs.com',
  phoneLabel: 'Phone Support & Sales',
  phone: '+1 (800) 555-CAMZY',
  hours: 'Mon-Fri: 9am - 6pm EST',
  addressLabel: 'Global Headquarters',
  addressLine1: '500 Howard Street, Suite 400',
  addressLine2: 'San Francisco, CA 94105',
  slaTitle: 'Enterprise SLA Guarantee',
  slaDescription:
    'Enterprise plan subscribers receive dedicated account management and 2-hour average priority response SLAs.',
  formTitle: 'Send Us a Message',
  formSubtitle: 'Complete the inquiry form below and a specialist will respond promptly.',
  subjectOptions: [
    'General Inquiry',
    'Enterprise Plan Sales',
    'Technical Support',
    'Placement Agency Partnership',
    'Billing & Invoices',
  ],
};

export function getPublicCmsPageUrl(slug: string): string {
  const clean = (slug || '').toLowerCase().trim();
  if (clean === 'about-us') return '/about';
  if (clean === 'contact-us') return '/contact';
  return `/pages/${clean}`;
}
