import { Module } from '@nestjs/common';
import { DevModeController } from './dev-mode.controller';
import { DevModeService } from './dev-mode.service';

@Module({
  controllers: [DevModeController],
  providers: [DevModeService],
})
export class DevModeModule {}
