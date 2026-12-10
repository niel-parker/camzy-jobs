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
    private readonly TARGET_REDUCTION_RATIO;
    compressResume(params: {
        buffer: Buffer;
        originalName: string;
        mimeType?: string;
    }): Promise<ResumeCompressionResult>;
    private runGhostscriptPdfPass;
    private tryPdfLibRepack;
    private runPdfRasterFallback;
    private compressPdf;
    private compressImageAdaptive;
    private compressZipDocument;
}
