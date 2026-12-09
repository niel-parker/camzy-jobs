import { Injectable, Logger } from '@nestjs/common';
import { execFile } from 'child_process';
import * as crypto from 'crypto';
import * as fs from 'fs/promises';
import * as os from 'os';
import * as path from 'path';
import { promisify } from 'util';
import { PDFDocument } from 'pdf-lib';

// CommonJS requires work safely under NestJS tsconfig without esModuleInterop
const sharp = require('sharp');
const JSZip = require('jszip');

const execFileAsync = promisify(execFile);

export interface ResumeCompressionResult {
  buffer: Buffer;
  originalSize: number;
  compressedSize: number;
  savedBytes: number;
  compressionPercent: number;
  compressed: boolean;
  method: string;
}

@Injectable()
export class ResumeCompressionService {
  private readonly logger = new Logger(ResumeCompressionService.name);

  async compressResume(params: {
    buffer: Buffer;
    originalName: string;
    mimeType?: string;
  }): Promise<ResumeCompressionResult> {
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
      } else if (
        ['.jpg', '.jpeg', '.png', '.webp'].includes(ext) ||
        mime.startsWith('image/')
      ) {
        const imgBuf = await this.compressImage(params.buffer, ext || mime);
        if (imgBuf.length < bestBuffer.length) {
          bestBuffer = imgBuf;
          method = 'sharp-image';
        }
      } else if (
        ext === '.docx' ||
        ext === '.odt' ||
        mime.includes('wordprocessingml.document') ||
        mime.includes('opendocument.text')
      ) {
        const zipBuf = await this.compressZipDocument(params.buffer);
        if (zipBuf.length < bestBuffer.length) {
          bestBuffer = zipBuf;
          method = 'zip-deflate-9';
        }
      }
    } catch (err: any) {
      this.logger.warn(
        `Resume compression skipped for "${params.originalName}" (${originalSize}B): ${err?.message || err}`,
      );
      bestBuffer = params.buffer;
      method = 'none';
    }

    const compressedSize = bestBuffer.length;
    const savedBytes = Math.max(0, originalSize - compressedSize);
    const compressionPercent =
      originalSize > 0 ? Math.round((savedBytes / originalSize) * 100) : 0;

    if (savedBytes > 0) {
      this.logger.log(
        `Compressed resume "${params.originalName}" via ${method}: ${originalSize}B -> ${compressedSize}B (-${compressionPercent}%)`,
      );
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

  private async compressPdf(input: Buffer): Promise<{ buffer: Buffer; method: string }> {
    let best = input;
    let method = 'none';

    // 1. Primary: Ghostscript PDF optimizer (/ebook = 150dpi images + stream & font compression)
    const id = crypto.randomUUID();
    const tmpDir = os.tmpdir();
    const inPath = path.join(tmpDir, `resume_in_${id}.pdf`);
    const outPath = path.join(tmpDir, `resume_out_${id}.pdf`);

    try {
      await fs.writeFile(inPath, input);
      await execFileAsync(
        'gs',
        [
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
        ],
        { timeout: 20000 },
      );

      const gsBuffer = await fs.readFile(outPath);
      if (
        gsBuffer.length > 0 &&
        gsBuffer.length < best.length &&
        gsBuffer.subarray(0, 4).toString('utf8') === '%PDF'
      ) {
        best = gsBuffer;
        method = 'ghostscript-ebook';
      }
    } catch (err: any) {
      // Ghostscript may be missing in non-Docker dev or fail on encrypted PDFs; fall back cleanly
      this.logger.debug(`Ghostscript fallback triggered: ${err?.message || err}`);
    } finally {
      await Promise.allSettled([fs.unlink(inPath), fs.unlink(outPath)]);
    }

    // 2. Fallback / secondary: pdf-lib structural object stream compression
    if (best === input) {
      try {
        const doc = await PDFDocument.load(input, {
          ignoreEncryption: true,
          updateMetadata: false,
        });
        const pdfLibBytes = await doc.save({ useObjectStreams: true });
        const pdfLibBuffer = Buffer.from(pdfLibBytes);
        if (
          pdfLibBuffer.length > 0 &&
          pdfLibBuffer.length < best.length &&
          pdfLibBuffer.subarray(0, 4).toString('utf8') === '%PDF'
        ) {
          best = pdfLibBuffer;
          method = 'pdf-lib-streams';
        }
      } catch {
        // Leave original untouched
      }
    }

    return { buffer: best, method };
  }

  private async compressImage(input: Buffer, formatHint: string): Promise<Buffer> {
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

  private async compressZipDocument(input: Buffer): Promise<Buffer> {
    const zip = await JSZip.loadAsync(input);

    // Recompress embedded raster images inside DOCX/ODT media folders
    const entries = Object.keys(zip.files);
    for (const entryName of entries) {
      const file = zip.files[entryName];
      if (!file || file.dir) continue;
      const lower = entryName.toLowerCase();
      if (
        lower.includes('media/') &&
        (lower.endsWith('.png') || lower.endsWith('.jpg') || lower.endsWith('.jpeg') || lower.endsWith('.webp'))
      ) {
        try {
          const mediaBuf = await file.async('nodebuffer');
          if (mediaBuf.length > 40 * 1024) {
            const optimized = await this.compressImage(mediaBuf, lower);
            if (optimized.length > 0 && optimized.length < mediaBuf.length) {
              zip.file(entryName, optimized);
            }
          }
        } catch {
          // Keep original embedded media on decode warning
        }
      }
    }

    return await zip.generateAsync({
      type: 'nodebuffer',
      compression: 'DEFLATE',
      compressionOptions: { level: 9 },
    });
  }
}
