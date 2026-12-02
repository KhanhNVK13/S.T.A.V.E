import { Body, Controller, Get, Put, Req, UseGuards } from '@nestjs/common';
import type { DevModeStatus } from '@stave/shared-types';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import type { AuthenticatedRequest } from '../common/guards/jwt-auth.guard';
import { SessionAuthGuard } from '../common/guards/session-auth.guard';
import { AdminGuard } from '../common/guards/admin.guard';
import { DevModeService } from './dev-mode.service';
import { SetDevModeDto } from './dto/set-dev-mode.dto';

@Controller()
export class DevModeController {
  constructor(private readonly devMode: DevModeService) {}

  @Get('dev-mode')
  get(): DevModeStatus {
    return this.devMode.status();
  }

  @UseGuards(JwtAuthGuard, SessionAuthGuard, AdminGuard)
  @Put('admin/dev-mode')
  set(
    @Req() req: AuthenticatedRequest,
    @Body() dto: SetDevModeDto,
  ): Promise<DevModeStatus> {
    return this.devMode.setEnabled(req.user.id, dto.enabled);
  }
}
