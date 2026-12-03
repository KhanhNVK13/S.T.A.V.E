import { Body, Controller, Get, Put, Req, UseGuards } from '@nestjs/common';
import type { DevModeStatus } from '@stave/shared-types';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import type { AuthenticatedRequest } from '../common/guards/jwt-auth.guard';
import { SessionAuthGuard } from '../common/guards/session-auth.guard';
import { DevModeService } from './dev-mode.service';
import { SetDevModeDto } from './dto/set-dev-mode.dto';

@UseGuards(JwtAuthGuard, SessionAuthGuard)
@Controller('dev-mode')
export class DevModeController {
  constructor(private readonly devMode: DevModeService) {}

  @Get()
  get(@Req() req: AuthenticatedRequest): DevModeStatus {
    return this.devMode.status(req.user.id);
  }

  @Put()
  set(
    @Req() req: AuthenticatedRequest,
    @Body() dto: SetDevModeDto,
  ): DevModeStatus {
    return this.devMode.setEnabled(req.user.id, dto.enabled);
  }
}
