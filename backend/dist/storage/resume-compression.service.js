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
        this.TARGET_REDUCTION_RATIO = 0.7;
    }
    async compressResume(params) {
        const originalSize = params.buffer.length;
        const targetBytes = Math.floor(originalSize * (1 - this.TARGET_REDUCTION_RATIO));
        const ext = path.extname(params.originalName || '').toLowerCase();
        const mime = (params.mimeType || '').toLowerCase();
        let bestBuffer = params.buffer;
        let method = 'none';
        try {
            if (ext === '.pdf' || mime === 'application/pdf') {
                const pdfRes = await this.compressPdf(params.buffer, targetBytes);
                if (pdfRes.buffer.length < bestBuffer.length) {
                    bestBuffer = pdfRes.buffer;
                    method = pdfRes.method;
                }
            }
            else if (['.jpg', '.jpeg', '.png', '.webp'].includes(ext) ||
                mime.startsWith('image/')) {
                const imgBuf = await this.compressImageAdaptive(params.buffer, ext || mime, targetBytes);
                if (imgBuf.length < bestBuffer.length) {
                    bestBuffer = imgBuf;
                    method = 'sharp-adaptive';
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
    async runGhostscriptPdfPass(input, dpi, qFactor, grayscale = false) {
        const id = crypto.randomUUID();
        const tmpDir = os.tmpdir();
        const inPath = path.join(tmpDir, `resume_in_${id}.pdf`);
        const outPath = path.join(tmpDir, `resume_out_${id}.pdf`);
        try {
            await fs.writeFile(inPath, input);
            const distillerParams = `<</ColorACSImageDict <</QFactor ${qFactor} /Blend 1 /HSample [2 1 1 2] /VSample [2 1 1 2]>> ` +
                `/ColorImageDict <</QFactor ${qFactor} /Blend 1 /HSample [2 1 1 2] /VSample [2 1 1 2]>> ` +
                `/GrayACSImageDict <</QFactor ${qFactor} /Blend 1 /HSample [2 1 1 2] /VSample [2 1 1 2]>> ` +
                `/GrayImageDict <</QFactor ${qFactor} /Blend 1 /HSample [2 1 1 2] /VSample [2 1 1 2]>> >> setdistillerparams`;
            const args = [
                '-sDEVICE=pdfwrite',
                '-dCompatibilityLevel=1.5',
                '-dPDFSETTINGS=/screen',
                '-dDownsampleColorImages=true',
                '-dColorImageDownsampleType=/Bicubic',
                `-dColorImageResolution=${dpi}`,
                '-dColorImageDownsampleThreshold=1.0',
                '-dDownsampleGrayImages=true',
                '-dGrayImageDownsampleType=/Bicubic',
                `-dGrayImageResolution=${dpi}`,
                '-dGrayImageDownsampleThreshold=1.0',
                '-dDownsampleMonoImages=true',
                `-dMonoImageResolution=${Math.max(100, dpi)}`,
                '-dDetectDuplicateImages=true',
                '-dCompressFonts=true',
                '-dSubsetFonts=true',
                ...(grayscale ? ['-sColorConversionStrategy=Gray', '-dProcessColorModel=/DeviceGray'] : []),
                '-dNOPAUSE',
                '-dQUIET',
                '-dBATCH',
                `-sOutputFile=${outPath}`,
                '-c',
                distillerParams,
                '-f',
                inPath,
            ];
            await execFileAsync('gs', args, { timeout: 20000 });
            const outBuf = await fs.readFile(outPath);
            if (outBuf.length > 0 && outBuf.subarray(0, 4).toString('utf8') === '%PDF') {
                return outBuf;
            }
            return null;
        }
        catch (err) {
            this.logger.debug(`Ghostscript pass (${dpi}dpi, q=${qFactor}) skipped: ${err?.message || err}`);
            return null;
        }
        finally {
            await Promise.allSettled([fs.unlink(inPath), fs.unlink(outPath)]);
        }
    }
    async tryPdfLibRepack(input) {
        try {
            const doc = await pdf_lib_1.PDFDocument.load(input, {
                ignoreEncryption: true,
                updateMetadata: false,
            });
            doc.setTitle('');
            doc.setAuthor('');
            doc.setSubject('');
            doc.setKeywords([]);
            doc.setProducer('');
            doc.setCreator('');
            const bytes = await doc.save({ useObjectStreams: true, addDefaultPage: false });
            const buf = Buffer.from(bytes);
            if (buf.length > 0 && buf.subarray(0, 4).toString('utf8') === '%PDF') {
                return buf;
            }
            return null;
        }
        catch {
            return null;
        }
    }
    async runPdfRasterFallback(input, targetBytes) {
        const id = crypto.randomUUID();
        const tmpDir = os.tmpdir();
        const inPath = path.join(tmpDir, `resume_rast_in_${id}.pdf`);
        const outPrefix = `resume_rast_pg_${id}_`;
        const outPattern = path.join(tmpDir, `${outPrefix}%03d.png`);
        try {
            await fs.writeFile(inPath, input);
            await execFileAsync('gs', ['-sDEVICE=png16m', '-r96', '-dNOPAUSE', '-dQUIET', '-dBATCH', `-sOutputFile=${outPattern}`, inPath], { timeout: 25000 });
            const tmpFiles = (await fs.readdir(tmpDir))
                .filter((f) => f.startsWith(outPrefix) && f.endsWith('.png'))
                .sort();
            if (tmpFiles.length === 0)
                return null;
            const steps = [
                { width: 900, quality: 50, colours: 16 },
                { width: 780, quality: 36, colours: 8 },
                { width: 700, quality: 24, colours: 8 },
                { width: 620, quality: 16, colours: 4 },
            ];
            let bestRasterPdf = null;
            for (const step of steps) {
                const outDoc = await pdf_lib_1.PDFDocument.create();
                for (const fileName of tmpFiles) {
                    const pgBuf = await fs.readFile(path.join(tmpDir, fileName));
                    const meta = await sharp(pgBuf).metadata();
                    const ptW = meta.width ? (meta.width * 72) / 96 : 595;
                    const ptH = meta.height ? (meta.height * 72) / 96 : 842;
                    const jpgBuf = await sharp(pgBuf)
                        .resize({ width: step.width, withoutEnlargement: true })
                        .jpeg({ quality: step.quality, mozjpeg: true })
                        .toBuffer();
                    const pngBuf = await sharp(pgBuf)
                        .resize({ width: step.width, withoutEnlargement: true })
                        .grayscale()
                        .png({ compressionLevel: 9, palette: true, colours: step.colours, dither: 0 })
                        .toBuffer();
                    const embedded = pngBuf.length < jpgBuf.length
                        ? await outDoc.embedPng(pngBuf)
                        : await outDoc.embedJpg(jpgBuf);
                    const page = outDoc.addPage([ptW, ptH]);
                    page.drawImage(embedded, { x: 0, y: 0, width: ptW, height: ptH });
                }
                const candidate = Buffer.from(await outDoc.save({ useObjectStreams: true }));
                if (!bestRasterPdf || candidate.length < bestRasterPdf.length) {
                    bestRasterPdf = candidate;
                }
                if (candidate.length <= targetBytes) {
                    break;
                }
            }
            return bestRasterPdf;
        }
        catch (err) {
            this.logger.debug(`Raster PDF fallback skipped: ${err?.message || err}`);
            return null;
        }
        finally {
            const entries = await fs.readdir(tmpDir).catch(() => []);
            const toDelete = entries.filter((f) => f.startsWith(outPrefix)).map((f) => path.join(tmpDir, f));
            await Promise.allSettled([fs.unlink(inPath), ...toDelete.map((p) => fs.unlink(p))]);
        }
    }
    async compressPdf(input, targetBytes) {
        let best = input;
        let method = 'none';
        const consider = (candidate, label) => {
            if (candidate && candidate.length > 0 && candidate.length < best.length) {
                best = candidate;
                method = label;
            }
        };
        const gs72 = await this.runGhostscriptPdfPass(input, 72, 1.2, false);
        consider(gs72, 'ghostscript-72dpi');
        if (best.length <= targetBytes) {
            return { buffer: best, method };
        }
        const gs55 = await this.runGhostscriptPdfPass(best, 55, 1.8, false);
        consider(gs55, 'ghostscript-55dpi');
        const repacked = await this.tryPdfLibRepack(best);
        consider(repacked, method === 'none' ? 'pdf-lib-streams' : `${method}+streams`);
        if (best.length <= targetBytes) {
            return { buffer: best, method };
        }
        if (input.length > 60 * 1024 && best.length > targetBytes) {
            const rasterized = await this.runPdfRasterFallback(input, targetBytes);
            consider(rasterized, 'adaptive-raster-pdf');
        }
        return { buffer: best, method };
    }
    async compressImageAdaptive(input, formatHint, targetBytes) {
        let best = input;
        const attempts = [
            { maxDim: 1300, quality: 65, colors: 32 },
            { maxDim: 1050, quality: 50, colors: 16 },
            { maxDim: 850, quality: 35, colors: 8 },
            { maxDim: 720, quality: 25, colors: 4 },
        ];
        for (const step of attempts) {
            const pipeline = sharp(input).rotate().resize({
                width: step.maxDim,
                height: step.maxDim,
                fit: 'inside',
                withoutEnlargement: true,
            });
            let outBuf;
            if (formatHint.includes('png')) {
                outBuf = await pipeline
                    .png({ compressionLevel: 9, palette: true, colours: step.colors, dither: 0 })
                    .toBuffer();
            }
            else if (formatHint.includes('webp')) {
                outBuf = await pipeline.webp({ quality: step.quality }).toBuffer();
            }
            else {
                outBuf = await pipeline.jpeg({ quality: step.quality, mozjpeg: true }).toBuffer();
            }
            if (outBuf.length < best.length) {
                best = outBuf;
            }
            if (best.length <= targetBytes) {
                break;
            }
        }
        return best;
    }
    async compressZipDocument(input) {
        const zip = await JSZip.loadAsync(input);
        const entries = Object.keys(zip.files);
        for (const entryName of entries) {
            const file = zip.files[entryName];
            if (!file || file.dir)
                continue;
            const lower = entryName.toLowerCase();
            if (lower.startsWith('docprops/thumbnail')) {
                zip.remove(entryName);
                continue;
            }
            if (lower.includes('media/') &&
                (lower.endsWith('.png') || lower.endsWith('.jpg') || lower.endsWith('.jpeg') || lower.endsWith('.webp'))) {
                try {
                    const mediaBuf = await file.async('nodebuffer');
                    if (mediaBuf.length > 15 * 1024) {
                        const optimized = await this.compressImageAdaptive(mediaBuf, lower, Math.floor(mediaBuf.length * 0.25));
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