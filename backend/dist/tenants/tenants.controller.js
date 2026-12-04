"use strict";
var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
var __metadata = (this && this.__metadata) || function (k, v) {
    if (typeof Reflect === "object" && typeof Reflect.metadata === "function") return Reflect.metadata(k, v);
};
var __param = (this && this.__param) || function (paramIndex, decorator) {
    return function (target, key) { decorator(target, key, paramIndex); }
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.TenantsController = void 0;
const common_1 = require("@nestjs/common");
const swagger_1 = require("@nestjs/swagger");
const platform_express_1 = require("@nestjs/platform-express");
const multer_1 = require("multer");
const tenants_service_1 = require("./tenants.service");
const storage_service_1 = require("../storage/storage.service");
let TenantsController = class TenantsController {
    constructor(tenantsService, storageService) {
        this.tenantsService = tenantsService;
        this.storageService = storageService;
    }
    async findAll() {
        return await this.tenantsService.findAll();
    }
    async getLogoFile(filename, res) {
        return await this.storageService.sendFile('logos', filename, res);
    }
    async findOne(id) {
        return await this.tenantsService.findOne(id);
    }
    async update(id, updateData) {
        return await this.tenantsService.update(id, updateData);
    }
    async uploadLogo(id, file, req) {
        if (!file) {
            throw new common_1.BadRequestException('No image file uploaded or invalid format.');
        }
        const stored = await this.storageService.uploadFile({
            folder: 'logos',
            originalName: file.originalname,
            defaultExt: '.png',
            prefix: 'logo_',
            buffer: file.buffer,
            mimeType: file.mimetype,
        });
        const host = req.get('host') || 'localhost:4000';
        const protocol = req.headers['x-forwarded-proto'] || req.protocol || 'http';
        const fullUrl = `${protocol}://${host}${stored.url}`;
        await this.tenantsService.update(id, { logoUrl: stored.url });
        return {
            success: true,
            storage: stored.storage,
            s3Key: stored.key,
            s3Url: stored.s3Url,
            filename: stored.filename,
            originalName: file.originalname,
            size: file.size,
            mimeType: file.mimetype,
            url: stored.url,
            fullUrl,
        };
    }
    async uploadGstCertificate(id, file, req) {
        if (!file) {
            throw new common_1.BadRequestException('No certificate file uploaded or invalid format.');
        }
        const stored = await this.storageService.uploadFile({
            folder: 'gst',
            originalName: file.originalname,
            defaultExt: '.pdf',
            prefix: 'gst_',
            buffer: file.buffer,
            mimeType: file.mimetype,
        });
        const host = req.get('host') || 'localhost:4000';
        const protocol = req.headers['x-forwarded-proto'] || req.protocol || 'http';
        const fullUrl = `${protocol}://${host}${stored.url}`;
        await this.tenantsService.update(id, { gstCertificateUrl: stored.url });
        return {
            success: true,
            storage: stored.storage,
            s3Key: stored.key,
            s3Url: stored.s3Url,
            filename: stored.filename,
            originalName: file.originalname,
            size: file.size,
            mimeType: file.mimetype,
            url: stored.url,
            fullUrl,
        };
    }
};
exports.TenantsController = TenantsController;
__decorate([
    (0, common_1.Get)(),
    (0, swagger_1.ApiOperation)({ summary: 'Get list of active company tenants' }),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", []),
    __metadata("design:returntype", Promise)
], TenantsController.prototype, "findAll", null);
__decorate([
    (0, common_1.Get)('logos/:filename'),
    (0, swagger_1.ApiOperation)({ summary: 'Stream uploaded company logo image' }),
    __param(0, (0, common_1.Param)('filename')),
    __param(1, (0, common_1.Res)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, Object]),
    __metadata("design:returntype", Promise)
], TenantsController.prototype, "getLogoFile", null);
__decorate([
    (0, common_1.Get)(':id'),
    (0, swagger_1.ApiOperation)({ summary: 'Get specific company tenant details' }),
    __param(0, (0, common_1.Param)('id')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String]),
    __metadata("design:returntype", Promise)
], TenantsController.prototype, "findOne", null);
__decorate([
    (0, common_1.Put)(':id'),
    (0, swagger_1.ApiOperation)({ summary: 'Update company tenant profile (Company name cannot be modified)' }),
    __param(0, (0, common_1.Param)('id')),
    __param(1, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, Object]),
    __metadata("design:returntype", Promise)
], TenantsController.prototype, "update", null);
__decorate([
    (0, common_1.Post)(':id/upload-logo'),
    (0, swagger_1.ApiOperation)({ summary: 'Upload company logo image to S3 storage (Max 5MB)' }),
    (0, common_1.UseInterceptors)((0, platform_express_1.FileInterceptor)('file', {
        storage: (0, multer_1.memoryStorage)(),
        fileFilter: (req, file, cb) => {
            if (!file.mimetype.startsWith('image/')) {
                return cb(new common_1.BadRequestException('Only image files (PNG, JPG, JPEG, WEBP, SVG) are allowed for company logo.'), false);
            }
            cb(null, true);
        },
        limits: { fileSize: 5 * 1024 * 1024 },
    })),
    __param(0, (0, common_1.Param)('id')),
    __param(1, (0, common_1.UploadedFile)()),
    __param(2, (0, common_1.Req)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, Object, Object]),
    __metadata("design:returntype", Promise)
], TenantsController.prototype, "uploadLogo", null);
__decorate([
    (0, common_1.Post)(':id/upload-gst'),
    (0, swagger_1.ApiOperation)({ summary: 'Upload company GST certificate document to S3 storage (PDF, PNG, JPG - Max 10MB)' }),
    (0, common_1.UseInterceptors)((0, platform_express_1.FileInterceptor)('file', {
        storage: (0, multer_1.memoryStorage)(),
        fileFilter: (req, file, cb) => {
            const allowedMimes = ['application/pdf', 'image/jpeg', 'image/png', 'image/jpg', 'image/webp'];
            if (!allowedMimes.includes(file.mimetype.toLowerCase()) && !file.mimetype.startsWith('image/')) {
                return cb(new common_1.BadRequestException('Only PDF and image files (PDF, PNG, JPG, JPEG, WEBP) are allowed for GST certificate.'), false);
            }
            cb(null, true);
        },
        limits: { fileSize: 10 * 1024 * 1024 },
    })),
    __param(0, (0, common_1.Param)('id')),
    __param(1, (0, common_1.UploadedFile)()),
    __param(2, (0, common_1.Req)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, Object, Object]),
    __metadata("design:returntype", Promise)
], TenantsController.prototype, "uploadGstCertificate", null);
exports.TenantsController = TenantsController = __decorate([
    (0, swagger_1.ApiTags)('Companies & Tenants'),
    (0, common_1.Controller)('api/v1/tenants'),
    __metadata("design:paramtypes", [tenants_service_1.TenantsService,
        storage_service_1.StorageService])
], TenantsController);
//# sourceMappingURL=tenants.controller.js.map