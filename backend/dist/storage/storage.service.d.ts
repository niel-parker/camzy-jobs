import { Response } from 'express';
export type StorageFolder = 'resumes' | 'avatars' | 'logos' | 'gst';
export interface StoredFileResult {
    storage: 's3' | 'local';
    key: string;
    filename: string;
    url: string;
    s3Url?: string;
}
export declare class StorageService {
    private readonly logger;
    private readonly region;
    private readonly bucket;
    private readonly accessKeyId;
    private readonly secretAccessKey;
    private readonly s3Client;
    constructor();
    isS3Enabled(): boolean;
    buildSafeFilename(originalName: string, defaultExt: string, prefix?: string): string;
    private getKey;
    getS3PublicUrl(key: string): string;
    uploadFile(params: {
        folder: StorageFolder;
        originalName: string;
        defaultExt: string;
        prefix?: string;
        buffer: Buffer;
        mimeType?: string;
    }): Promise<StoredFileResult>;
    deleteFile(folder: StorageFolder, filename: string): Promise<void>;
    sendFile(folder: StorageFolder, filename: string, res: Response, options?: {
        fallbackSampleResume?: boolean;
        download?: boolean;
        downloadFilename?: string;
    }): Promise<any>;
}
