import 'dotenv/config';
import { NestFactory } from '@nestjs/core';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { AppModule } from './app.module';
import { StorageService, StorageFolder } from './storage/storage.service';
import { CandidatesService } from './candidates/candidates.service';
import * as express from 'express';
import * as path from 'path';
import * as fs from 'fs';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  const storageService = app.get(StorageService);
  const candidatesService = app.get(CandidatesService);

  // Enable CORS before static/uploads middleware so file downloads work seamlessly via fetch/XHR
  app.enableCors({
    origin: (origin, callback) => {
      // Allow all origins dynamically while reflecting origin header (fixes browser wildcard credentials issue)
      callback(null, true);
    },
    methods: 'GET,HEAD,PUT,PATCH,POST,DELETE,OPTIONS',
    allowedHeaders: 'Content-Type,Accept,Authorization,X-Requested-With,Tenant-ID,X-Company-Slug,Access-Control-Allow-Origin',
    credentials: true,
  });

  // Serve uploaded files from S3 (with local static fallback for seeded sample files)
  const uploadsDir = path.join(process.cwd(), 'uploads');
  if (!fs.existsSync(uploadsDir)) {
    fs.mkdirSync(uploadsDir, { recursive: true });
  }
  const allowedFolders: Set<StorageFolder> = new Set(['resumes', 'avatars', 'logos', 'gst']);
  app.use('/uploads/:folder/:filename', async (req: any, res: any, next: any) => {
    const folder = String(req.params.folder || '') as StorageFolder;
    const filename = String(req.params.filename || '');
    if (!allowedFolders.has(folder) || !filename) {
      return next();
    }
    if (folder === 'resumes') {
      try {
        await candidatesService.assertCanAccessResume(filename, req?.headers?.authorization);
      } catch (err: any) {
        const status = typeof err?.getStatus === 'function' ? err.getStatus() : 401;
        return res.status(status).json({
          statusCode: status,
          message: err?.message || 'Unauthorized resume access',
        });
      }
    }
    try {
      const isDownload = req.query?.download === '1' || req.query?.download === 'true';
      const customFilename = typeof req.query?.filename === 'string' ? req.query.filename : undefined;
      return await storageService.sendFile(folder, filename, res, {
        fallbackSampleResume: false,
        download: isDownload,
        downloadFilename: customFilename,
      });
    } catch (err: any) {
      if (folder === 'resumes') {
        const status = typeof err?.getStatus === 'function' ? err.getStatus() : 404;
        return res.status(status).json({
          statusCode: status,
          message: err?.message || 'Resume file not found',
        });
      }
      return next();
    }
  });
  // Block any unauthenticated static access under /uploads/resumes
  app.use('/uploads/resumes', (_req, res) => {
    return res.status(401).json({
      statusCode: 401,
      message: 'Authentication required to access candidate resumes.',
    });
  });
  app.use('/uploads', express.static(uploadsDir));

  // Setup Swagger OpenAPI Documentation
  const config = new DocumentBuilder()
    .setTitle('Camzy Jobs Enterprise Platform API')
    .setDescription('NestJS REST API documentation for Camzy Jobs multi-tenant job portal with dynamic theme configuration and company plan subscriptions.')
    .setVersion('1.0.0')
    .addBearerAuth()
    .build();
    
  const document = SwaggerModule.createDocument(app, config);
  SwaggerModule.setup('api/docs', app, document);

  const port = process.env.PORT || 4000;
  await app.listen(port);
  console.log(`🚀 NestJS Backend Server running on http://localhost:${port}`);
  console.log(`📚 Swagger API Specs available on http://localhost:${port}/api/docs`);
}

bootstrap();
