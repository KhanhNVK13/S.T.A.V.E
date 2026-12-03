import { Injectable } from '@nestjs/common';
import type { DevModeStatus } from '@stave/shared-types';
import { isDevModeEnabled, setDevModeState } from './dev-mode.state';

@Injectable()
export class DevModeService {
  status(userId: string): DevModeStatus {
    return { enabled: isDevModeEnabled(userId) };
  }

  setEnabled(userId: string, enabled: boolean): DevModeStatus {
    setDevModeState(userId, enabled);
    return { enabled };
  }
}
