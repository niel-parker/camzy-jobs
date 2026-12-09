import { Global, Module } from '@nestjs/common';
import { StorageService } from './storage.service';
import { ResumeCompressionService } from './resume-compression.service';

@Global()
@Module({
  providers: [StorageService, ResumeCompressionService],
  exports: [StorageService, ResumeCompressionService],
})
export class StorageModule {}
