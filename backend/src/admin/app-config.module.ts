import { Global, Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AppConfigService } from './app-config.service';
import { SystemTaxonomy } from './entities/system-taxonomy.entity';

@Global()
@Module({
  imports: [TypeOrmModule.forFeature([SystemTaxonomy])],
  providers: [AppConfigService],
  exports: [AppConfigService],
})
export class AppConfigModule {}
