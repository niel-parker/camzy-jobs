export interface ResumeCompressionResult {
    buffer: Buffer;
    originalSize: number;
    compressedSize: number;
    savedBytes: number;
    compressionPercent: number;
    compressed: boolean;
    method: string;
}
export declare class ResumeCompressionService {
    private readonly logger;
    compressResume(params: {
        buffer: Buffer;
        originalName: string;
        mimeType?: string;
    }): Promise<ResumeCompressionResult>;
    private compressPdf;
    private compressImage;
    private compressZipDocument;
}
