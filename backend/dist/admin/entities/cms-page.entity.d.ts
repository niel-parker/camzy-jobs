export declare class CmsPage {
    id: string;
    title: string;
    slug: string;
    locale: string;
    contentHtml: string;
    isPublished: boolean;
    seoTitle: string;
    seoDescription: string;
    structuredData: Record<string, any> | null;
    createdAt: Date;
    updatedAt: Date;
}
