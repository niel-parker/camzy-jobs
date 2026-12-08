import { Injectable, Logger, NotFoundException, ServiceUnavailableException } from '@nestjs/common';
import {
  DeleteObjectCommand,
  GetObjectCommand,
  PutObjectCommand,
  S3Client,
} from '@aws-sdk/client-s3';
import { Response } from 'express';
import * as fs from 'fs';
import * as path from 'path';
import { Readable } from 'stream';

export type StorageFolder = 'resumes' | 'avatars' | 'logos' | 'gst';

export interface StoredFileResult {
  storage: 's3' | 'local';
  key: string;
  filename: string;
  url: string;
  s3Url?: string;
}

@Injectable()
export class StorageService {
  private readonly logger = new Logger(StorageService.name);
  private readonly region: string;
  private readonly bucket: string;
  private readonly accessKeyId: string;
  private readonly secretAccessKey: string;
  private readonly s3Client: S3Client | null = null;

  constructor() {
    this.region = (process.env.AWS_REGION || '').trim();
    this.bucket = (process.env.AWS_S3_BUCKET || '').trim();
    this.accessKeyId = (process.env.AWS_ACCESS_KEY_ID || '').trim();
    this.secretAccessKey = (process.env.AWS_SECRET_ACCESS_KEY || '').trim();

    if (this.isS3Enabled()) {
      this.s3Client = new S3Client({
        region: this.region,
        credentials: {
          accessKeyId: this.accessKeyId,
          secretAccessKey: this.secretAccessKey,
        },
      });
      this.logger.log(`AWS S3 storage initialized (bucket=${this.bucket}, region=${this.region})`);
    } else {
      this.logger.warn('AWS S3 env vars incomplete; falling back to local disk storage.');
    }
  }

  isS3Enabled(): boolean {
    return Boolean(this.region && this.bucket && this.accessKeyId && this.secretAccessKey);
  }

  buildSafeFilename(originalName: string, defaultExt: string, prefix = ''): string {
    const ext = path.extname(originalName || '').toLowerCase() || defaultExt;
    const rawBase = path.basename(originalName || 'file', ext);
    const cleanName = rawBase.replace(/[^a-zA-Z0-9_-]/g, '_') || 'file';
    const uniqueSuffix = `${Date.now()}-${Math.round(Math.random() * 1e6)}`;
    return `${prefix}${cleanName}-${uniqueSuffix}${ext}`;
  }

  private getKey(folder: StorageFolder, filename: string): string {
    const safeFilename = path.basename(filename);
    return `uploads/${folder}/${safeFilename}`;
  }

  getS3PublicUrl(key: string): string {
    return `https://${this.bucket}.s3.${this.region}.amazonaws.com/${key}`;
  }

  async uploadFile(params: {
    folder: StorageFolder;
    originalName: string;
    defaultExt: string;
    prefix?: string;
    buffer: Buffer;
    mimeType?: string;
  }): Promise<StoredFileResult> {
    const filename = this.buildSafeFilename(params.originalName, params.defaultExt, params.prefix || '');
    const key = this.getKey(params.folder, filename);
    const relativeUrl = `/${key}`;

    if (this.s3Client && this.isS3Enabled()) {
      try {
        await this.s3Client.send(
          new PutObjectCommand({
            Bucket: this.bucket,
            Key: key,
            Body: params.buffer,
            ContentType: params.mimeType || 'application/octet-stream',
          }),
        );
        return {
          storage: 's3',
          key,
          filename,
          url: relativeUrl,
          s3Url: this.getS3PublicUrl(key),
        };
      } catch (err: any) {
        const msg = err?.message || String(err);
        this.logger.error(`Failed uploading ${key} to S3 bucket ${this.bucket}: ${msg}`);
        throw new ServiceUnavailableException('File upload service failed. Please try again later.');
      }
    }

    // Local disk fallback when AWS S3 is not configured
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

  async deleteFile(folder: StorageFolder, filename: string): Promise<void> {
    const key = this.getKey(folder, filename);
    if (this.s3Client && this.isS3Enabled()) {
      try {
        await this.s3Client.send(
          new DeleteObjectCommand({
            Bucket: this.bucket,
            Key: key,
          }),
        );
        return;
      } catch (err: any) {
        const msg = err?.message || String(err);
        this.logger.error(`Failed deleting ${key} from S3 bucket ${this.bucket}: ${msg}`);
        throw new ServiceUnavailableException('File storage service failed. Please try again later.');
      }
    }

    const localPath = path.join(process.cwd(), 'uploads', folder, path.basename(filename));
    if (fs.existsSync(localPath)) {
      fs.unlinkSync(localPath);
    }
  }

  async sendFile(
    folder: StorageFolder,
    filename: string,
    res: Response,
    options?: { fallbackSampleResume?: boolean; download?: boolean; downloadFilename?: string },
  ): Promise<any> {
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
        const obj = await this.s3Client.send(
          new GetObjectCommand({
            Bucket: this.bucket,
            Key: key,
          }),
        );

        if (obj.ContentType) {
          res.setHeader('Content-Type', obj.ContentType);
        } else if (options?.download) {
          res.setHeader('Content-Type', 'application/octet-stream');
        }
        if (obj.ContentLength !== undefined) {
          res.setHeader('Content-Length', String(obj.ContentLength));
        }
        res.setHeader('Content-Disposition', disposition);

        if (obj.Body instanceof Readable) {
          return obj.Body.pipe(res);
        }
        if (obj.Body && typeof (obj.Body as any).transformToByteArray === 'function') {
          const bytes = await (obj.Body as any).transformToByteArray();
          return res.send(Buffer.from(bytes));
        }
      } catch (err: any) {
        const code = err?.Code || err?.name;
        if (code !== 'NoSuchKey' && code !== 'NotFound') {
          this.logger.warn(`S3 read warning for ${key}: ${err?.message || err}`);
        }
      }
    }

    // Legacy local disk check (including seeded sample-resume.pdf)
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

    throw new NotFoundException(`Requested file ${safeFilename} not found.`);
  }
}
