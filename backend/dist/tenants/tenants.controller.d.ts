import { Response } from 'express';
import { TenantsService } from './tenants.service';
import { StorageService } from '../storage/storage.service';
export declare class TenantsController {
    private readonly tenantsService;
    private readonly storageService;
    constructor(tenantsService: TenantsService, storageService: StorageService);
    findAll(): Promise<import("./entities/tenant.entity").Tenant[]>;
    getLogoFile(filename: string, res: Response): Promise<any>;
    findOne(id: string): Promise<import("./entities/tenant.entity").Tenant>;
    update(id: string, updateData: any): Promise<import("./entities/tenant.entity").Tenant>;
    uploadLogo(id: string, file: Express.Multer.File, req: any): Promise<{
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
    uploadGstCertificate(id: string, file: Express.Multer.File, req: any): Promise<{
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
}
