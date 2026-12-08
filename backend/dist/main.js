"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
require("dotenv/config");
const core_1 = require("@nestjs/core");
const swagger_1 = require("@nestjs/swagger");
const app_module_1 = require("./app.module");
const storage_service_1 = require("./storage/storage.service");
const candidates_service_1 = require("./candidates/candidates.service");
const express = require("express");
const path = require("path");
const fs = require("fs");
async function bootstrap() {
    const app = await core_1.NestFactory.create(app_module_1.AppModule);
    const storageService = app.get(storage_service_1.StorageService);
    const candidatesService = app.get(candidates_service_1.CandidatesService);
    app.enableCors({
        origin: (origin, callback) => {
            callback(null, true);
        },
        methods: 'GET,HEAD,PUT,PATCH,POST,DELETE,OPTIONS',
        allowedHeaders: 'Content-Type,Accept,Authorization,X-Requested-With,Tenant-ID,X-Company-Slug,Access-Control-Allow-Origin',
        credentials: true,
    });
    const uploadsDir = path.join(process.cwd(), 'uploads');
    if (!fs.existsSync(uploadsDir)) {
        fs.mkdirSync(uploadsDir, { recursive: true });
    }
    const allowedFolders = new Set(['resumes', 'avatars', 'logos', 'gst']);
    app.use('/uploads/:folder/:filename', async (req, res, next) => {
        const folder = String(req.params.folder || '');
        const filename = String(req.params.filename || '');
        if (!allowedFolders.has(folder) || !filename) {
            return next();
        }
        if (folder === 'resumes') {
            try {
                await candidatesService.assertCanAccessResume(filename, req?.headers?.authorization);
            }
            catch (err) {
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
        }
        catch (err) {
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
    app.use('/uploads/resumes', (_req, res) => {
        return res.status(401).json({
            statusCode: 401,
            message: 'Authentication required to access candidate resumes.',
        });
    });
    app.use('/uploads', express.static(uploadsDir));
    const config = new swagger_1.DocumentBuilder()
        .setTitle('Camzy Jobs Enterprise Platform API')
        .setDescription('NestJS REST API documentation for Camzy Jobs multi-tenant job portal with dynamic theme configuration and company plan subscriptions.')
        .setVersion('1.0.0')
        .addBearerAuth()
        .build();
    const document = swagger_1.SwaggerModule.createDocument(app, config);
    swagger_1.SwaggerModule.setup('api/docs', app, document);
    const port = process.env.PORT || 4000;
    await app.listen(port);
    console.log(`🚀 NestJS Backend Server running on http://localhost:${port}`);
    console.log(`📚 Swagger API Specs available on http://localhost:${port}/api/docs`);
}
bootstrap();
//# sourceMappingURL=main.js.map