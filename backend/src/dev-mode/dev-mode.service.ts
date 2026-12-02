import {
  Inject,
  Injectable,
  InternalServerErrorException,
  Logger,
  type OnModuleDestroy,
  type OnModuleInit,
} from '@nestjs/common';
import type { SupabaseClient } from '@supabase/supabase-js';
import { DEV_MODE_SETTING_KEY, type DevModeStatus } from '@stave/shared-types';
import { SUPABASE_ADMIN_CLIENT } from '../supabase/supabase.constants';
import { PlatformSettingsService } from '../platform-settings/platform-settings.service';
import { isDevModeEnabled, setDevModeState } from './dev-mode.state';

const REFRESH_MS = 30_000;

@Injectable()
export class DevModeService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(DevModeService.name);
  private timer?: NodeJS.Timeout;

  constructor(
    @Inject(SUPABASE_ADMIN_CLIENT)
    private readonly supabase: SupabaseClient,
    private readonly platformSettings: PlatformSettingsService,
  ) {}

  async onModuleInit(): Promise<void> {
    await this.refresh();
    this.timer = setInterval(() => void this.refresh(), REFRESH_MS);
    this.timer.unref?.();
  }

  onModuleDestroy(): void {
    if (this.timer) clearInterval(this.timer);
  }

  status(): DevModeStatus {
    return { enabled: isDevModeEnabled() };
  }

  async refresh(): Promise<void> {
    const { data, error } = await this.supabase
      .from('platform_settings')
      .select('value')
      .eq('key', DEV_MODE_SETTING_KEY)
      .maybeSingle<{ value: unknown }>();
    if (error) {
      this.logger.warn(`Could not read dev mode: ${error.message}`);
      return;
    }
    setDevModeState(data?.value === true || data?.value === 'true');
  }

  async setEnabled(adminId: string, enabled: boolean): Promise<DevModeStatus> {
    const { error } = await this.supabase
      .from('platform_settings')
      .upsert(
        { key: DEV_MODE_SETTING_KEY, value: enabled },
        { onConflict: 'key' },
      );
    if (error) {
      this.logger.error(`Could not save dev mode: ${error.message}`);
      throw new InternalServerErrorException('Could not save dev mode');
    }
    setDevModeState(enabled);
    this.platformSettings.invalidate(DEV_MODE_SETTING_KEY);
    const { error: auditError } = await this.supabase
      .from('admin_audit_log')
      .insert({
        admin_id: adminId,
        action: 'settings.update',
        target_type: 'platform_setting',
        target_id: null,
        reason: `Dev mode turned ${enabled ? 'on' : 'off'}`,
      });
    if (auditError) {
      this.logger.warn(
        `Could not record dev mode change: ${auditError.message}`,
      );
    }
    return { enabled };
  }
}
