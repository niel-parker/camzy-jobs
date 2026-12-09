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
exports.CandidatesController = void 0;
const common_1 = require("@nestjs/common");
const swagger_1 = require("@nestjs/swagger");
const platform_express_1 = require("@nestjs/platform-express");
const multer_1 = require("multer");
const path = require("path");
const candidates_service_1 = require("./candidates.service");
const storage_service_1 = require("../storage/storage.service");
const resume_compression_service_1 = require("../storage/resume-compression.service");
const auth_service_1 = require("../auth/auth.service");
let CandidatesController = class CandidatesController {
    constructor(candidatesService, storageService, compressionService, authService) {
        this.candidatesService = candidatesService;
        this.storageService = storageService;
        this.compressionService = compressionService;
        this.authService = authService;
    }
    async uploadResume(file, req) {
        const authHeader = req?.headers?.authorization || '';
        const token = authHeader.toLowerCase().startsWith('bearer ') ? authHeader.slice(7).trim() : '';
        await this.authService.getCurrentUser(token);
        if (!file) {
            throw new common_1.BadRequestException('No file uploaded or invalid file format.');
        }
        const compressed = await this.compressionService.compressResume({
            buffer: file.buffer,
            originalName: file.originalname,
            mimeType: file.mimetype,
        });
        const stored = await this.storageService.uploadFile({
            folder: 'resumes',
            originalName: file.originalname,
            defaultExt: '.pdf',
            buffer: compressed.buffer,
            mimeType: file.mimetype,
        });
        const host = req.get('host') || 'localhost:4000';
        const protocol = req.headers['x-forwarded-proto'] || req.protocol || 'http';
        const protectedPath = `/api/v1/candidates/resumes/${stored.filename}`;
        const fullUrl = `${protocol}://${host}${protectedPath}`;
        return {
            success: true,
            storage: stored.storage,
            filename: stored.filename,
            originalName: file.originalname,
            originalSize: compressed.originalSize,
            size: compressed.compressedSize,
            savedBytes: compressed.savedBytes,
            compressionPercent: compressed.compressionPercent,
            compressed: compressed.compressed,
            compressionMethod: compressed.method,
            mimeType: file.mimetype,
            url: protectedPath,
            fullUrl,
        };
    }
    async getResumeFile(filename, download, customFilename, req, res) {
        await this.candidatesService.assertCanAccessResume(filename, req?.headers?.authorization);
        return await this.storageService.sendFile('resumes', filename, res, {
            fallbackSampleResume: false,
            download: download === '1' || download === 'true',
            downloadFilename: customFilename,
        });
    }
    async uploadAvatar(file, req) {
        if (!file) {
            throw new common_1.BadRequestException('No image file uploaded or invalid file format.');
        }
        const stored = await this.storageService.uploadFile({
            folder: 'avatars',
            originalName: file.originalname,
            defaultExt: '.jpg',
            prefix: 'avatar_',
            buffer: file.buffer,
            mimeType: file.mimetype,
        });
        const host = req.get('host') || 'localhost:4000';
        const protocol = req.headers['x-forwarded-proto'] || req.protocol || 'http';
        const fullUrl = `${protocol}://${host}${stored.url}`;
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
    async getAvatarFile(filename, res) {
        return await this.storageService.sendFile('avatars', filename, res);
    }
    async findAll(skill, query, excludeKeywords, searchIn, noticePeriod, city, location, minExp, maxExp, minSalary, maxSalary, company, designation, activeIn, page, limit, sortBy) {
        return await this.candidatesService.findAll({
            skill,
            query,
            excludeKeywords,
            searchIn,
            noticePeriod,
            city,
            location,
            minExp: minExp !== undefined && minExp !== '' ? Number(minExp) : undefined,
            maxExp: maxExp !== undefined && maxExp !== '' ? Number(maxExp) : undefined,
            minSalary: minSalary !== undefined && minSalary !== '' ? Number(minSalary) : undefined,
            maxSalary: maxSalary !== undefined && maxSalary !== '' ? Number(maxSalary) : undefined,
            company,
            designation,
            activeIn,
            page: page !== undefined && page !== '' ? Number(page) : 1,
            limit: limit !== undefined && limit !== '' ? Number(limit) : 20,
            sortBy,
        });
    }
    async searchAlias(skill, query, excludeKeywords, searchIn, noticePeriod, city, location, minExp, maxExp, minSalary, maxSalary, company, designation, activeIn, page, limit, sortBy) {
        return this.findAll(skill, query, excludeKeywords, searchIn, noticePeriod, city, location, minExp, maxExp, minSalary, maxSalary, company, designation, activeIn, page, limit, sortBy);
    }
    async findOne(id) {
        return await this.candidatesService.findOne(id);
    }
    async updateProfile(id, body) {
        return await this.candidatesService.updateProfile(id, body);
    }
    async toggleSaveJob(id, jobId) {
        return await this.candidatesService.toggleSaveJob(id, jobId);
    }
    async getSavedJobs(id) {
        return await this.candidatesService.getSavedJobs(id);
    }
    async inviteCandidates(body, req) {
        return await this.candidatesService.inviteCandidate(body, req.user, req?.headers?.authorization);
    }
    async inviteSingleCandidate(id, body, req) {
        return await this.candidatesService.inviteCandidate({ ...body, candidateId: id }, req.user, req?.headers?.authorization);
    }
};
exports.CandidatesController = CandidatesController;
__decorate([
    (0, common_1.Post)('upload-resume'),
    (0, swagger_1.ApiOperation)({ summary: 'Upload candidate resume document (PDF, DOC, DOCX) to S3 storage' }),
    (0, common_1.UseInterceptors)((0, platform_express_1.FileInterceptor)('file', {
        storage: (0, multer_1.memoryStorage)(),
        fileFilter: (req, file, cb) => {
            const allowedMimes = [
                'application/pdf',
                'application/msword',
                'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
                'application/rtf',
                'application/vnd.oasis.opendocument.text',
                'image/jpeg',
                'image/png',
                'image/jpg',
                'image/webp',
            ];
            const ext = path.extname(file.originalname).toLowerCase();
            const allowedExts = ['.pdf', '.doc', '.docx', '.rtf', '.odt', '.jpg', '.jpeg', '.png', '.webp'];
            if (allowedMimes.includes(file.mimetype) || allowedExts.includes(ext) || file.mimetype.startsWith('image/')) {
                cb(null, true);
            }
            else {
                cb(new common_1.BadRequestException('Unsupported file format. Please upload a PDF, Document (.doc, .docx), or Image (.jpg, .png).'), false);
            }
        },
        limits: { fileSize: 15 * 1024 * 1024 },
    })),
    __param(0, (0, common_1.UploadedFile)()),
    __param(1, (0, common_1.Req)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, Object]),
    __metadata("design:returntype", Promise)
], CandidatesController.prototype, "uploadResume", null);
__decorate([
    (0, common_1.Get)('resumes/:filename'),
    (0, swagger_1.ApiOperation)({ summary: 'Authorized download or stream of candidate resume PDF' }),
    __param(0, (0, common_1.Param)('filename')),
    __param(1, (0, common_1.Query)('download')),
    __param(2, (0, common_1.Query)('filename')),
    __param(3, (0, common_1.Req)()),
    __param(4, (0, common_1.Res)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, String, String, Object, Object]),
    __metadata("design:returntype", Promise)
], CandidatesController.prototype, "getResumeFile", null);
__decorate([
    (0, common_1.Post)('upload-avatar'),
    (0, swagger_1.ApiOperation)({ summary: 'Upload candidate profile avatar picture to S3 storage (JPG, PNG, WEBP)' }),
    (0, common_1.UseInterceptors)((0, platform_express_1.FileInterceptor)('file', {
        storage: (0, multer_1.memoryStorage)(),
        limits: { fileSize: 5 * 1024 * 1024 },
    })),
    __param(0, (0, common_1.UploadedFile)()),
    __param(1, (0, common_1.Req)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, Object]),
    __metadata("design:returntype", Promise)
], CandidatesController.prototype, "uploadAvatar", null);
__decorate([
    (0, common_1.Get)('avatars/:filename'),
    (0, swagger_1.ApiOperation)({ summary: 'Download or stream uploaded candidate avatar image' }),
    __param(0, (0, common_1.Param)('filename')),
    __param(1, (0, common_1.Res)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, Object]),
    __metadata("design:returntype", Promise)
], CandidatesController.prototype, "getAvatarFile", null);
__decorate([
    (0, common_1.Get)(),
    (0, swagger_1.ApiOperation)({ summary: 'Search candidate talent database (Guarded by Company Resume Access Plan)' }),
    (0, swagger_1.ApiQuery)({ name: 'skill', required: false }),
    (0, swagger_1.ApiQuery)({ name: 'query', required: false }),
    (0, swagger_1.ApiQuery)({ name: 'noticePeriod', required: false }),
    (0, swagger_1.ApiQuery)({ name: 'city', required: false }),
    (0, swagger_1.ApiQuery)({ name: 'minExp', required: false }),
    (0, swagger_1.ApiQuery)({ name: 'maxExp', required: false }),
    (0, swagger_1.ApiQuery)({ name: 'minSalary', required: false }),
    (0, swagger_1.ApiQuery)({ name: 'maxSalary', required: false }),
    (0, swagger_1.ApiQuery)({ name: 'company', required: false }),
    (0, swagger_1.ApiQuery)({ name: 'designation', required: false }),
    (0, swagger_1.ApiQuery)({ name: 'page', required: false }),
    (0, swagger_1.ApiQuery)({ name: 'limit', required: false }),
    (0, swagger_1.ApiQuery)({ name: 'sortBy', required: false }),
    __param(0, (0, common_1.Query)('skill')),
    __param(1, (0, common_1.Query)('query')),
    __param(2, (0, common_1.Query)('excludeKeywords')),
    __param(3, (0, common_1.Query)('searchIn')),
    __param(4, (0, common_1.Query)('noticePeriod')),
    __param(5, (0, common_1.Query)('city')),
    __param(6, (0, common_1.Query)('location')),
    __param(7, (0, common_1.Query)('minExp')),
    __param(8, (0, common_1.Query)('maxExp')),
    __param(9, (0, common_1.Query)('minSalary')),
    __param(10, (0, common_1.Query)('maxSalary')),
    __param(11, (0, common_1.Query)('company')),
    __param(12, (0, common_1.Query)('designation')),
    __param(13, (0, common_1.Query)('activeIn')),
    __param(14, (0, common_1.Query)('page')),
    __param(15, (0, common_1.Query)('limit')),
    __param(16, (0, common_1.Query)('sortBy')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, String, String, String, String, String, String, String, String, String, String, String, String, String, String, String, String]),
    __metadata("design:returntype", Promise)
], CandidatesController.prototype, "findAll", null);
__decorate([
    (0, common_1.Get)('search'),
    (0, swagger_1.ApiOperation)({ summary: 'Search candidate talent database alias' }),
    __param(0, (0, common_1.Query)('skill')),
    __param(1, (0, common_1.Query)('query')),
    __param(2, (0, common_1.Query)('excludeKeywords')),
    __param(3, (0, common_1.Query)('searchIn')),
    __param(4, (0, common_1.Query)('noticePeriod')),
    __param(5, (0, common_1.Query)('city')),
    __param(6, (0, common_1.Query)('location')),
    __param(7, (0, common_1.Query)('minExp')),
    __param(8, (0, common_1.Query)('maxExp')),
    __param(9, (0, common_1.Query)('minSalary')),
    __param(10, (0, common_1.Query)('maxSalary')),
    __param(11, (0, common_1.Query)('company')),
    __param(12, (0, common_1.Query)('designation')),
    __param(13, (0, common_1.Query)('activeIn')),
    __param(14, (0, common_1.Query)('page')),
    __param(15, (0, common_1.Query)('limit')),
    __param(16, (0, common_1.Query)('sortBy')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, String, String, String, String, String, String, String, String, String, String, String, String, String, String, String, String]),
    __metadata("design:returntype", Promise)
], CandidatesController.prototype, "searchAlias", null);
__decorate([
    (0, common_1.Get)(':id'),
    (0, swagger_1.ApiOperation)({ summary: 'Get candidate profile details' }),
    __param(0, (0, common_1.Param)('id')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String]),
    __metadata("design:returntype", Promise)
], CandidatesController.prototype, "findOne", null);
__decorate([
    (0, common_1.Put)(':id'),
    (0, swagger_1.ApiOperation)({ summary: 'Candidate: Update profile details & resume' }),
    __param(0, (0, common_1.Param)('id')),
    __param(1, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, Object]),
    __metadata("design:returntype", Promise)
], CandidatesController.prototype, "updateProfile", null);
__decorate([
    (0, common_1.Post)(':id/saved-jobs/:jobId'),
    (0, swagger_1.ApiOperation)({ summary: 'Toggle save/bookmark job for candidate' }),
    __param(0, (0, common_1.Param)('id')),
    __param(1, (0, common_1.Param)('jobId')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, String]),
    __metadata("design:returntype", Promise)
], CandidatesController.prototype, "toggleSaveJob", null);
__decorate([
    (0, common_1.Get)(':id/saved-jobs'),
    (0, swagger_1.ApiOperation)({ summary: 'Get all bookmarked/saved jobs for candidate' }),
    __param(0, (0, common_1.Param)('id')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String]),
    __metadata("design:returntype", Promise)
], CandidatesController.prototype, "getSavedJobs", null);
__decorate([
    (0, common_1.Post)('invite'),
    (0, swagger_1.ApiOperation)({ summary: 'Employer / Recruiter: Send job opportunity invitation email to candidate(s)' }),
    __param(0, (0, common_1.Body)()),
    __param(1, (0, common_1.Req)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, Object]),
    __metadata("design:returntype", Promise)
], CandidatesController.prototype, "inviteCandidates", null);
__decorate([
    (0, common_1.Post)(':id/invite'),
    (0, swagger_1.ApiOperation)({ summary: 'Employer / Recruiter: Send job opportunity invitation email to single candidate' }),
    __param(0, (0, common_1.Param)('id')),
    __param(1, (0, common_1.Body)()),
    __param(2, (0, common_1.Req)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, Object, Object]),
    __metadata("design:returntype", Promise)
], CandidatesController.prototype, "inviteSingleCandidate", null);
exports.CandidatesController = CandidatesController = __decorate([
    (0, swagger_1.ApiTags)('Candidate Profiles & Talent Database Sourcing'),
    (0, common_1.Controller)('api/v1/candidates'),
    __metadata("design:paramtypes", [candidates_service_1.CandidatesService,
        storage_service_1.StorageService,
        resume_compression_service_1.ResumeCompressionService,
        auth_service_1.AuthService])
], CandidatesController);
//# sourceMappingURL=candidates.controller.js.map