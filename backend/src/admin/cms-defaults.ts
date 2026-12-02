export interface DefaultCmsPageDefinition {
  title: string;
  slug: string;
  locale: string;
  contentHtml: string;
  isPublished: boolean;
  seoTitle: string;
  seoDescription: string;
  structuredData?: Record<string, any> | null;
}

export const DEFAULT_ABOUT_US_STRUCTURED_DATA = {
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

export const DEFAULT_CONTACT_US_STRUCTURED_DATA = {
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

export const DEFAULT_CMS_PAGES: DefaultCmsPageDefinition[] = [
  {
    title: 'About Us',
    slug: 'about-us',
    locale: 'en',
    seoTitle: 'About Camzy Jobs | Enterprise Hiring Infrastructure',
    seoDescription:
      'Camzy Jobs connects ambitious talent with verified companies and staffing agencies through structured Applicant Tracking and live analytics.',
    isPublished: true,
    structuredData: DEFAULT_ABOUT_US_STRUCTURED_DATA,
    contentHtml:
      '<h2>Building Precision Hiring Infrastructure for Modern Enterprises</h2><p>Camzy Jobs connects ambitious talent with verified companies and staffing agencies through structured Applicant Tracking, live analytics, and seamless recruiter workspaces.</p>',
  },
  {
    title: 'Contact Us',
    slug: 'contact-us',
    locale: 'en',
    seoTitle: 'Contact Camzy Jobs | Enterprise Support & Sales',
    seoDescription:
      'Reach our enterprise solutions specialists, customer support team, or staffing agency desk.',
    isPublished: true,
    structuredData: DEFAULT_CONTACT_US_STRUCTURED_DATA,
    contentHtml:
      '<h2>Get in Touch With Camzy Jobs</h2><p>Whether you are an enterprise talent leader seeking custom deployment or a job seeker needing platform assistance, our team is ready to help.</p>',
  },
  {
    title: 'Terms of Service',
    slug: 'terms-of-service',
    locale: 'en',
    seoTitle: 'Terms of Service | Camzy Jobs',
    seoDescription: 'Platform terms and conditions for employers, staffing agencies, and candidates using Camzy Jobs.',
    isPublished: true,
    structuredData: null,
    contentHtml:
      '<h2>Terms of Service</h2><p>By accessing or using Camzy Jobs, you agree to provide accurate company and candidate information, comply with applicable employment laws, and uphold platform security and anti-spam standards.</p><h3>Employer & Recruiter Responsibilities</h3><p>Employers and placement agencies must post genuine, verified openings and handle applicant data confidentially solely for recruitment purposes.</p><h3>Candidate Responsibilities</h3><p>Candidates are responsible for maintaining accurate profile details, resumes, and application submissions.</p>',
  },
  {
    title: 'Privacy Policy',
    slug: 'privacy-policy',
    locale: 'en',
    seoTitle: 'Privacy Policy | Camzy Jobs',
    seoDescription: 'How Camzy Jobs collects, processes, and safeguards candidate and employer data.',
    isPublished: true,
    structuredData: null,
    contentHtml:
      '<h2>Privacy Policy</h2><p>Camzy Jobs protects your personal information, resumes, contact details, and corporate hiring records using encrypted transport and strict access controls.</p><h3>Data Usage</h3><p>Candidate profiles and resumes are shared only with employers and recruiters to whom you apply or when your profile visibility is enabled.</p>',
  },
  {
    title: 'Refund & Cancellation Policy',
    slug: 'refund-policy',
    locale: 'en',
    seoTitle: 'Refund & Cancellation Policy | Camzy Jobs',
    seoDescription: 'Subscription billing, cancellation, and refund terms for Camzy Jobs employer plans.',
    isPublished: true,
    structuredData: null,
    contentHtml:
      '<h2>Refund & Cancellation Policy</h2><p>Employer subscriptions may be upgraded or cancelled from the Billing Console prior to the next renewal cycle. Pro-rata credits or billing disputes can be requested via our support desk.</p>',
  },
];
