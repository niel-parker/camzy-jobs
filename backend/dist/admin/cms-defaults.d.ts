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
export declare const DEFAULT_ABOUT_US_STRUCTURED_DATA: {
    badgeText: string;
    heroTitle: string;
    heroSubtitle: string;
    metrics: {
        value: string;
        label: string;
    }[];
    sectionTitle: string;
    pillars: {
        icon: string;
        title: string;
        description: string;
    }[];
    ctaTitle: string;
    ctaSubtitle: string;
    ctaPrimaryText: string;
    ctaPrimaryHref: string;
    ctaSecondaryText: string;
    ctaSecondaryHref: string;
};
export declare const DEFAULT_CONTACT_US_STRUCTURED_DATA: {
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
};
export declare const DEFAULT_CMS_PAGES: DefaultCmsPageDefinition[];
