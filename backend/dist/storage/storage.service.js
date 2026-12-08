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
var StorageService_1;
Object.defineProperty(exports, "__esModule", { value: true });
exports.StorageService = void 0;
const common_1 = require("@nestjs/common");
const client_s3_1 = require("@aws-sdk/client-s3");
const fs = require("fs");
const path = require("path");
const stream_1 = require("stream");
let StorageService = StorageService_1 = class StorageService {
    constructor() {
        this.logger = new common_1.Logger(StorageService_1.name);
        this.s3Client = null;
        this.region = (process.env.AWS_REGION || '').trim();
        this.bucket = (process.env.AWS_S3_BUCKET || '').trim();
        this.accessKeyId = (process.env.AWS_ACCESS_KEY_ID || '').trim();
        this.secretAccessKey = (process.env.AWS_SECRET_ACCESS_KEY || '').trim();
        if (this.isS3Enabled()) {
            this.s3Client = new client_s3_1.S3Client({
                region: this.region,
                credentials: {
                    accessKeyId: this.accessKeyId,
                    secretAccessKey: this.secretAccessKey,
                },
            });
            this.logger.log(`AWS S3 storage initialized (bucket=${this.bucket}, region=${this.region})`);
        }
        else {
            this.logger.warn('AWS S3 env vars incomplete; falling back to local disk storage.');
        }
    }
    isS3Enabled() {
        return Boolean(this.region && this.bucket && this.accessKeyId && this.secretAccessKey);
    }
    buildSafeFilename(originalName, defaultExt, prefix = '') {
        const ext = path.extname(originalName || '').toLowerCase() || defaultExt;
        const rawBase = path.basename(originalName || 'file', ext);
        const cleanName = rawBase.replace(/[^a-zA-Z0-9_-]/g, '_') || 'file';
        const uniqueSuffix = `${Date.now()}-${Math.round(Math.random() * 1e6)}`;
        return `${prefix}${cleanName}-${uniqueSuffix}${ext}`;
    }
    getKey(folder, filename) {
        const safeFilename = path.basename(filename);
        return `uploads/${folder}/${safeFilename}`;
    }
    getS3PublicUrl(key) {
        return `https://${this.bucket}.s3.${this.region}.amazonaws.com/${key}`;
    }
    async uploadFile(params) {
        const filename = this.buildSafeFilename(params.originalName, params.defaultExt, params.prefix || '');
        const key = this.getKey(params.folder, filename);
        const relativeUrl = `/${key}`;
        if (this.s3Client && this.isS3Enabled()) {
            try {
                await this.s3Client.send(new client_s3_1.PutObjectCommand({
                    Bucket: this.bucket,
                    Key: key,
                    Body: params.buffer,
                    ContentType: params.mimeType || 'application/octet-stream',
                }));
                return {
                    storage: 's3',
                    key,
                    filename,
                    url: relativeUrl,
                    s3Url: this.getS3PublicUrl(key),
                };
            }
            catch (err) {
                const msg = err?.message || String(err);
                this.logger.error(`Failed uploading ${key} to S3 bucket ${this.bucket}: ${msg}`);
                throw new common_1.ServiceUnavailableException('File upload service failed. Please try again later.');
            }
        }
        const dirPath = path.join(process.cwd(), 'uploads', params.folder);
        if (!fs.existsSync(dirPath)) {
            fs.mkdirSync(dirPath, { recursive: true });
        }
        const localPath = path.join(dirPath, filename);
        fs.writeFileSync(localPath, params.buffer);
        return {
            storage: 'local',
            key,
            filename,
            url: relativeUrl,
        };
    }
    async deleteFile(folder, filename) {
        const key = this.getKey(folder, filename);
        if (this.s3Client && this.isS3Enabled()) {
            try {
                await this.s3Client.send(new client_s3_1.DeleteObjectCommand({
                    Bucket: this.bucket,
                    Key: key,
                }));
                return;
            }
            catch (err) {
                const msg = err?.message || String(err);
                this.logger.error(`Failed deleting ${key} from S3 bucket ${this.bucket}: ${msg}`);
                throw new common_1.ServiceUnavailableException('File storage service failed. Please try again later.');
            }
        }
        const localPath = path.join(process.cwd(), 'uploads', folder, path.basename(filename));
        if (fs.existsSync(localPath)) {
            fs.unlinkSync(localPath);
        }
    }
    async sendFile(folder, filename, res, options) {
        const safeFilename = path.basename(filename);
        const key = this.getKey(folder, safeFilename);
        const ext = path.extname(safeFilename) || '.pdf';
        let targetFilename = safeFilename;
        if (options?.downloadFilename) {
            const cleaned = path.basename(options.downloadFilename).replace(/[^a-zA-Z0-9._-]/g, '_');
            if (cleaned) {
                targetFilename = path.extname(cleaned) ? cleaned : `${cleaned}${ext}`;
            }
        }
        const disposition = options?.download
            ? `attachment; filename="${targetFilename}"`
            : `inline; filename="${targetFilename}"`;
        if (this.s3Client && this.isS3Enabled()) {
            try {
                const obj = await this.s3Client.send(new client_s3_1.GetObjectCommand({
                    Bucket: this.bucket,
                    Key: key,
                }));
                if (obj.ContentType) {
                    res.setHeader('Content-Type', obj.ContentType);
                }
                else if (options?.download) {
                    res.setHeader('Content-Type', 'application/octet-stream');
                }
                if (obj.ContentLength !== undefined) {
                    res.setHeader('Content-Length', String(obj.ContentLength));
                }
                res.setHeader('Content-Disposition', disposition);
                if (obj.Body instanceof stream_1.Readable) {
                    return obj.Body.pipe(res);
                }
                if (obj.Body && typeof obj.Body.transformToByteArray === 'function') {
                    const bytes = await obj.Body.transformToByteArray();
                    return res.send(Buffer.from(bytes));
                }
            }
            catch (err) {
                const code = err?.Code || err?.name;
                if (code !== 'NoSuchKey' && code !== 'NotFound') {
                    this.logger.warn(`S3 read warning for ${key}: ${err?.message || err}`);
                }
            }
        }
        const localPath = path.join(process.cwd(), 'uploads', folder, safeFilename);
        if (fs.existsSync(localPath)) {
            res.setHeader('Content-Disposition', disposition);
            return res.sendFile(localPath);
        }
        if (options?.fallbackSampleResume && folder === 'resumes') {
            const samplePath = path.join(process.cwd(), 'uploads', 'resumes', 'sample-resume.pdf');
            if (fs.existsSync(samplePath)) {
                res.setHeader('Content-Disposition', disposition);
                return res.sendFile(samplePath);
            }
        }
        throw new common_1.NotFoundException(`Requested file ${safeFilename} not found.`);
    }
};
exports.StorageService = StorageService;
exports.StorageService = StorageService = StorageService_1 = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [])
], StorageService);
//# sourceMappingURL=storage.service.js.map