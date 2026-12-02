import { Module } from '@nestjs/common';
import { PlatformSettingsModule } from '../platform-settings/platform-settings.module';
import { DevModeController } from './dev-mode.controller';
import { DevModeService } from './dev-mode.service';

@Module({
  imports: [PlatformSettingsModule],
  controllers: [DevModeController],
  providers: [DevModeService],
})
export class DevModeModule {}
