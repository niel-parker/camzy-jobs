"use strict";
var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
var ResumeCompressionService_1;
Object.defineProperty(exports, "__esModule", { value: true });
exports.ResumeCompressionService = void 0;
const common_1 = require("@nestjs/common");
const child_process_1 = require("child_process");
const crypto = require("crypto");
const fs = require("fs/promises");
const os = require("os");
const path = require("path");
const util_1 = require("util");
const pdf_lib_1 = require("pdf-lib");
const sharp = require('sharp');
const JSZip = require('jszip');
const execFileAsync = (0, util_1.promisify)(child_process_1.execFile);
let ResumeCompressionService = ResumeCompressionService_1 = class ResumeCompressionService {
    constructor() {
        this.logger = new common_1.Logger(ResumeCompressionService_1.name);
    }
    async compressResume(params) {
        const originalSize = params.buffer.length;
        const ext = path.extname(params.originalName || '').toLowerCase();
        const mime = (params.mimeType || '').toLowerCase();
        let bestBuffer = params.buffer;
        let method = 'none';
        try {
            if (ext === '.pdf' || mime === 'application/pdf') {
                const pdfRes = await this.compressPdf(params.buffer);
                if (pdfRes.buffer.length < bestBuffer.length) {
                    bestBuffer = pdfRes.buffer;
                    method = pdfRes.method;
                }
            }
            else if (['.jpg', '.jpeg', '.png', '.webp'].includes(ext) ||
                mime.startsWith('image/')) {
                const imgBuf = await this.compressImage(params.buffer, ext || mime);
                if (imgBuf.length < bestBuffer.length) {
                    bestBuffer = imgBuf;
                    method = 'sharp-image';
                }
            }
            else if (ext === '.docx' ||
                ext === '.odt' ||
                mime.includes('wordprocessingml.document') ||
                mime.includes('opendocument.text')) {
                const zipBuf = await this.compressZipDocument(params.buffer);
                if (zipBuf.length < bestBuffer.length) {
                    bestBuffer = zipBuf;
                    method = 'zip-deflate-9';
                }
            }
        }
        catch (err) {
            this.logger.warn(`Resume compression skipped for "${params.originalName}" (${originalSize}B): ${err?.message || err}`);
            bestBuffer = params.buffer;
            method = 'none';
        }
        const compressedSize = bestBuffer.length;
        const savedBytes = Math.max(0, originalSize - compressedSize);
        const compressionPercent = originalSize > 0 ? Math.round((savedBytes / originalSize) * 100) : 0;
        if (savedBytes > 0) {
            this.logger.log(`Compressed resume "${params.originalName}" via ${method}: ${originalSize}B -> ${compressedSize}B (-${compressionPercent}%)`);
        }
        return {
            buffer: bestBuffer,
            originalSize,
            compressedSize,
            savedBytes,
            compressionPercent,
            compressed: savedBytes > 0,
            method,
        };
    }
    async compressPdf(input) {
        let best = input;
        let method = 'none';
        const id = crypto.randomUUID();
        const tmpDir = os.tmpdir();
        const inPath = path.join(tmpDir, `resume_in_${id}.pdf`);
        const outPath = path.join(tmpDir, `resume_out_${id}.pdf`);
        try {
            await fs.writeFile(inPath, input);
            await execFileAsync('gs', [
                '-sDEVICE=pdfwrite',
                '-dCompatibilityLevel=1.4',
                '-dPDFSETTINGS=/screen',
                '-dDownsampleColorImages=true',
                '-dColorImageDownsampleType=/Bicubic',
                '-dColorImageDownsampleThreshold=1.0',
                '-dColorImageResolution=120',
                '-dDownsampleGrayImages=true',
                '-dGrayImageDownsampleType=/Bicubic',
                '-dGrayImageDownsampleThreshold=1.0',
                '-dGrayImageResolution=120',
                '-dNOPAUSE',
                '-dQUIET',
                '-dBATCH',
                '-dDetectDuplicateImages=true',
                '-dCompressFonts=true',
                '-dSubsetFonts=true',
                `-sOutputFile=${outPath}`,
                inPath,
            ], { timeout: 20000 });
            const gsBuffer = await fs.readFile(outPath);
            if (gsBuffer.length > 0 &&
                gsBuffer.length < best.length &&
                gsBuffer.subarray(0, 4).toString('utf8') === '%PDF') {
                best = gsBuffer;
                method = 'ghostscript-ebook';
            }
        }
        catch (err) {
            this.logger.debug(`Ghostscript fallback triggered: ${err?.message || err}`);
        }
        finally {
            await Promise.allSettled([fs.unlink(inPath), fs.unlink(outPath)]);
        }
        if (best === input) {
            try {
                const doc = await pdf_lib_1.PDFDocument.load(input, {
                    ignoreEncryption: true,
                    updateMetadata: false,
                });
                const pdfLibBytes = await doc.save({ useObjectStreams: true });
                const pdfLibBuffer = Buffer.from(pdfLibBytes);
                if (pdfLibBuffer.length > 0 &&
                    pdfLibBuffer.length < best.length &&
                    pdfLibBuffer.subarray(0, 4).toString('utf8') === '%PDF') {
                    best = pdfLibBuffer;
                    method = 'pdf-lib-streams';
                }
            }
            catch {
            }
        }
        return { buffer: best, method };
    }
    async compressImage(input, formatHint) {
        const pipeline = sharp(input).rotate().resize({
            width: 1600,
            height: 1600,
            fit: 'inside',
            withoutEnlargement: true,
        });
        if (formatHint.includes('png')) {
            return await pipeline
                .png({ compressionLevel: 9, palette: true, quality: 80 })
                .toBuffer();
        }
        if (formatHint.includes('webp')) {
            return await pipeline.webp({ quality: 75 }).toBuffer();
        }
        return await pipeline.jpeg({ quality: 75, mozjpeg: true }).toBuffer();
    }
    async compressZipDocument(input) {
        const zip = await JSZip.loadAsync(input);
        const entries = Object.keys(zip.files);
        for (const entryName of entries) {
            const file = zip.files[entryName];
            if (!file || file.dir)
                continue;
            const lower = entryName.toLowerCase();
            if (lower.includes('media/') &&
                (lower.endsWith('.png') || lower.endsWith('.jpg') || lower.endsWith('.jpeg') || lower.endsWith('.webp'))) {
                try {
                    const mediaBuf = await file.async('nodebuffer');
                    if (mediaBuf.length > 40 * 1024) {
                        const optimized = await this.compressImage(mediaBuf, lower);
                        if (optimized.length > 0 && optimized.length < mediaBuf.length) {
                            zip.file(entryName, optimized);
                        }
                    }
                }
                catch {
                }
            }
        }
        return await zip.generateAsync({
            type: 'nodebuffer',
            compression: 'DEFLATE',
            compressionOptions: { level: 9 },
        });
    }
};
exports.ResumeCompressionService = ResumeCompressionService;
exports.ResumeCompressionService = ResumeCompressionService = ResumeCompressionService_1 = __decorate([
    (0, common_1.Injectable)()
], ResumeCompressionService);
//# sourceMappingURL=resume-compression.service.js.map