import { 
  Body, Controller, Get, Param, Put, Post, Query, 
  UseInterceptors, UploadedFile, BadRequestException, Req, Res 
} from '@nestjs/common';
import { ApiOperation, ApiQuery, ApiTags } from '@nestjs/swagger';
import { FileInterceptor } from '@nestjs/platform-express';
import { memoryStorage } from 'multer';
import * as path from 'path';
import { Response } from 'express';
import { CandidatesService, CandidateProfileDto } from './candidates.service';
import { StorageService } from '../storage/storage.service';
import { ResumeCompressionService } from '../storage/resume-compression.service';
import { AuthService } from '../auth/auth.service';

@ApiTags('Candidate Profiles & Talent Database Sourcing')
@Controller('api/v1/candidates')
export class CandidatesController {
  constructor(
    private readonly candidatesService: CandidatesService,
    private readonly storageService: StorageService,
    private readonly compressionService: ResumeCompressionService,
    private readonly authService: AuthService,
  ) {}

  @Post('upload-resume')
  @ApiOperation({ summary: 'Upload candidate resume document (PDF, DOC, DOCX) to S3 storage' })
  @UseInterceptors(
    FileInterceptor('file', {
      storage: memoryStorage(),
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
        } else {
          cb(
            new BadRequestException(
              'Unsupported file format. Please upload a PDF, Document (.doc, .docx), or Image (.jpg, .png).',
            ),
            false,
          );
        }
      },
      limits: { fileSize: 15 * 1024 * 1024 }, // Max 15MB input; automatically compressed before storage
    }),
  )
  async uploadResume(@UploadedFile() file: Express.Multer.File, @Req() req: any) {
    const authHeader: string = req?.headers?.authorization || '';
    const token = authHeader.toLowerCase().startsWith('bearer ') ? authHeader.slice(7).trim() : '';
    await this.authService.getCurrentUser(token);

    if (!file) {
      throw new BadRequestException('No file uploaded or invalid file format.');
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

  @Get('resumes/:filename')
  @ApiOperation({ summary: 'Authorized download or stream of candidate resume PDF' })
  async getResumeFile(
    @Param('filename') filename: string,
    @Query('download') download: string | undefined,
    @Query('filename') customFilename: string | undefined,
    @Req() req: any,
    @Res() res: Response,
  ) {
    await this.candidatesService.assertCanAccessResume(filename, req?.headers?.authorization);
    return await this.storageService.sendFile('resumes', filename, res, {
      fallbackSampleResume: false,
      download: download === '1' || download === 'true',
      downloadFilename: customFilename,
    });
  }

  @Post('upload-avatar')
  @ApiOperation({ summary: 'Upload candidate profile avatar picture to S3 storage (JPG, PNG, WEBP)' })
  @UseInterceptors(
    FileInterceptor('file', {
      storage: memoryStorage(),
      limits: { fileSize: 5 * 1024 * 1024 }, // 5MB limit
    }),
  )
  async uploadAvatar(@UploadedFile() file: Express.Multer.File, @Req() req: any) {
    if (!file) {
      throw new BadRequestException('No image file uploaded or invalid file format.');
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

  @Get('avatars/:filename')
  @ApiOperation({ summary: 'Download or stream uploaded candidate avatar image' })
  async getAvatarFile(@Param('filename') filename: string, @Res() res: Response) {
    return await this.storageService.sendFile('avatars', filename, res);
  }

  @Get()
  @ApiOperation({ summary: 'Search candidate talent database (Guarded by Company Resume Access Plan)' })
  @ApiQuery({ name: 'skill', required: false })
  @ApiQuery({ name: 'query', required: false })
  @ApiQuery({ name: 'noticePeriod', required: false })
  @ApiQuery({ name: 'city', required: false })
  @ApiQuery({ name: 'minExp', required: false })
  @ApiQuery({ name: 'maxExp', required: false })
  @ApiQuery({ name: 'minSalary', required: false })
  @ApiQuery({ name: 'maxSalary', required: false })
  @ApiQuery({ name: 'company', required: false })
  @ApiQuery({ name: 'designation', required: false })
  @ApiQuery({ name: 'page', required: false })
  @ApiQuery({ name: 'limit', required: false })
  @ApiQuery({ name: 'sortBy', required: false })
  async findAll(
    @Query('skill') skill?: string,
    @Query('query') query?: string,
    @Query('excludeKeywords') excludeKeywords?: string,
    @Query('searchIn') searchIn?: string,
    @Query('noticePeriod') noticePeriod?: string,
    @Query('city') city?: string,
    @Query('location') location?: string,
    @Query('minExp') minExp?: string,
    @Query('maxExp') maxExp?: string,
    @Query('minSalary') minSalary?: string,
    @Query('maxSalary') maxSalary?: string,
    @Query('company') company?: string,
    @Query('designation') designation?: string,
    @Query('activeIn') activeIn?: string,
    @Query('page') page?: string,
    @Query('limit') limit?: string,
    @Query('sortBy') sortBy?: string,
  ) {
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

  @Get('search')
  @ApiOperation({ summary: 'Search candidate talent database alias' })
  async searchAlias(
    @Query('skill') skill?: string,
    @Query('query') query?: string,
    @Query('excludeKeywords') excludeKeywords?: string,
    @Query('searchIn') searchIn?: string,
    @Query('noticePeriod') noticePeriod?: string,
    @Query('city') city?: string,
    @Query('location') location?: string,
    @Query('minExp') minExp?: string,
    @Query('maxExp') maxExp?: string,
    @Query('minSalary') minSalary?: string,
    @Query('maxSalary') maxSalary?: string,
    @Query('company') company?: string,
    @Query('designation') designation?: string,
    @Query('activeIn') activeIn?: string,
    @Query('page') page?: string,
    @Query('limit') limit?: string,
    @Query('sortBy') sortBy?: string,
  ) {
    return this.findAll(
      skill,
      query,
      excludeKeywords,
      searchIn,
      noticePeriod,
      city,
      location,
      minExp,
      maxExp,
      minSalary,
      maxSalary,
      company,
      designation,
      activeIn,
      page,
      limit,
      sortBy,
    );
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get candidate profile details' })
  async findOne(@Param('id') id: string): Promise<CandidateProfileDto> {
    return await this.candidatesService.findOne(id);
  }

  @Put(':id')
  @ApiOperation({ summary: 'Candidate: Update profile details & resume' })
  async updateProfile(
    @Param('id') id: string,
    @Body() body: any,
  ): Promise<CandidateProfileDto> {
    return await this.candidatesService.updateProfile(id, body);
  }

  @Post(':id/saved-jobs/:jobId')
  @ApiOperation({ summary: 'Toggle save/bookmark job for candidate' })
  async toggleSaveJob(
    @Param('id') id: string,
    @Param('jobId') jobId: string,
  ) {
    return await this.candidatesService.toggleSaveJob(id, jobId);
  }

  @Get(':id/saved-jobs')
  @ApiOperation({ summary: 'Get all bookmarked/saved jobs for candidate' })
  async getSavedJobs(@Param('id') id: string) {
    return await this.candidatesService.getSavedJobs(id);
  }

  @Post('invite')
  @ApiOperation({ summary: 'Employer / Recruiter: Send job opportunity invitation email to candidate(s)' })
  async inviteCandidates(@Body() body: any, @Req() req: any) {
    return await this.candidatesService.inviteCandidate(body, req.user, req?.headers?.authorization);
  }

  @Post(':id/invite')
  @ApiOperation({ summary: 'Employer / Recruiter: Send job opportunity invitation email to single candidate' })
  async inviteSingleCandidate(
    @Param('id') id: string,
    @Body() body: any,
    @Req() req: any,
  ) {
    return await this.candidatesService.inviteCandidate({ ...body, candidateId: id }, req.user, req?.headers?.authorization);
  }
}
