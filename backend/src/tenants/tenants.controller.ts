import { 
  Body, Controller, Get, Param, Put, Post, Req, Res, 
  UseInterceptors, UploadedFile, BadRequestException 
} from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { FileInterceptor } from '@nestjs/platform-express';
import { memoryStorage } from 'multer';
import { Response } from 'express';
import { TenantsService } from './tenants.service';
import { StorageService } from '../storage/storage.service';

@ApiTags('Companies & Tenants')
@Controller('api/v1/tenants')
export class TenantsController {
  constructor(
    private readonly tenantsService: TenantsService,
    private readonly storageService: StorageService,
  ) {}

  @Get()
  @ApiOperation({ summary: 'Get list of active company tenants' })
  async findAll() {
    return await this.tenantsService.findAll();
  }

  @Get('logos/:filename')
  @ApiOperation({ summary: 'Stream uploaded company logo image' })
  async getLogoFile(@Param('filename') filename: string, @Res() res: Response) {
    return await this.storageService.sendFile('logos', filename, res);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get specific company tenant details' })
  async findOne(@Param('id') id: string) {
    return await this.tenantsService.findOne(id);
  }

  @Put(':id')
  @ApiOperation({ summary: 'Update company tenant profile (Company name cannot be modified)' })
  async update(@Param('id') id: string, @Body() updateData: any) {
    return await this.tenantsService.update(id, updateData);
  }

  @Post(':id/upload-logo')
  @ApiOperation({ summary: 'Upload company logo image to S3 storage (Max 5MB)' })
  @UseInterceptors(
    FileInterceptor('file', {
      storage: memoryStorage(),
      fileFilter: (req, file, cb) => {
        if (!file.mimetype.startsWith('image/')) {
          return cb(
            new BadRequestException('Only image files (PNG, JPG, JPEG, WEBP, SVG) are allowed for company logo.'),
            false,
          );
        }
        cb(null, true);
      },
      limits: { fileSize: 5 * 1024 * 1024 }, // 5MB limit
    }),
  )
  async uploadLogo(
    @Param('id') id: string,
    @UploadedFile() file: Express.Multer.File,
    @Req() req: any,
  ) {
    if (!file) {
      throw new BadRequestException('No image file uploaded or invalid format.');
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

    // Update tenant logoUrl directly in database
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

  @Post(':id/upload-gst')
  @ApiOperation({ summary: 'Upload company GST certificate document to S3 storage (PDF, PNG, JPG - Max 10MB)' })
  @UseInterceptors(
    FileInterceptor('file', {
      storage: memoryStorage(),
      fileFilter: (req, file, cb) => {
        const allowedMimes = ['application/pdf', 'image/jpeg', 'image/png', 'image/jpg', 'image/webp'];
        if (!allowedMimes.includes(file.mimetype.toLowerCase()) && !file.mimetype.startsWith('image/')) {
          return cb(
            new BadRequestException('Only PDF and image files (PDF, PNG, JPG, JPEG, WEBP) are allowed for GST certificate.'),
            false,
          );
        }
        cb(null, true);
      },
      limits: { fileSize: 10 * 1024 * 1024 }, // 10MB limit
    }),
  )
  async uploadGstCertificate(
    @Param('id') id: string,
    @UploadedFile() file: Express.Multer.File,
    @Req() req: any,
  ) {
    if (!file) {
      throw new BadRequestException('No certificate file uploaded or invalid format.');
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

    // Update tenant gstCertificateUrl directly in database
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
}
