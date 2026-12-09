import { Response } from 'express';
import { CandidatesService, CandidateProfileDto } from './candidates.service';
import { StorageService } from '../storage/storage.service';
import { ResumeCompressionService } from '../storage/resume-compression.service';
import { AuthService } from '../auth/auth.service';
export declare class CandidatesController {
    private readonly candidatesService;
    private readonly storageService;
    private readonly compressionService;
    private readonly authService;
    constructor(candidatesService: CandidatesService, storageService: StorageService, compressionService: ResumeCompressionService, authService: AuthService);
    uploadResume(file: Express.Multer.File, req: any): Promise<{
        success: boolean;
        storage: "s3" | "local";
        filename: string;
        originalName: string;
        originalSize: number;
        size: number;
        savedBytes: number;
        compressionPercent: number;
        compressed: boolean;
        compressionMethod: string;
        mimeType: string;
        url: string;
        fullUrl: string;
    }>;
    getResumeFile(filename: string, download: string | undefined, customFilename: string | undefined, req: any, res: Response): Promise<any>;
    uploadAvatar(file: Express.Multer.File, req: any): Promise<{
        success: boolean;
        storage: "s3" | "local";
        s3Key: string;
        s3Url: string;
        filename: string;
        originalName: string;
        size: number;
        mimeType: string;
        url: string;
        fullUrl: string;
    }>;
    getAvatarFile(filename: string, res: Response): Promise<any>;
    findAll(skill?: string, query?: string, excludeKeywords?: string, searchIn?: string, noticePeriod?: string, city?: string, location?: string, minExp?: string, maxExp?: string, minSalary?: string, maxSalary?: string, company?: string, designation?: string, activeIn?: string, page?: string, limit?: string, sortBy?: string): Promise<{
        candidates: CandidateProfileDto[];
        total: number;
        page: number;
        limit: number;
        totalPages: number;
    }>;
    searchAlias(skill?: string, query?: string, excludeKeywords?: string, searchIn?: string, noticePeriod?: string, city?: string, location?: string, minExp?: string, maxExp?: string, minSalary?: string, maxSalary?: string, company?: string, designation?: string, activeIn?: string, page?: string, limit?: string, sortBy?: string): Promise<{
        candidates: CandidateProfileDto[];
        total: number;
        page: number;
        limit: number;
        totalPages: number;
    }>;
    findOne(id: string): Promise<CandidateProfileDto>;
    updateProfile(id: string, body: any): Promise<CandidateProfileDto>;
    toggleSaveJob(id: string, jobId: string): Promise<{
        saved: boolean;
        savedJobIds: string[];
    }>;
    getSavedJobs(id: string): Promise<any[]>;
    inviteCandidates(body: any, req: any): Promise<{
        success: boolean;
        message: string;
        sentCount: number;
        failedCount: number;
        recipients: Array<{
            email: string;
            name: string;
        }>;
        inviteQuota?: {
            used: number;
            limit: number;
            remaining: number;
        };
    }>;
    inviteSingleCandidate(id: string, body: any, req: any): Promise<{
        success: boolean;
        message: string;
        sentCount: number;
        failedCount: number;
        recipients: Array<{
            email: string;
            name: string;
        }>;
        inviteQuota?: {
            used: number;
            limit: number;
            remaining: number;
        };
    }>;
}
