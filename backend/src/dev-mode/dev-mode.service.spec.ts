import { InternalServerErrorException } from '@nestjs/common';
import {
  createSupabaseMock,
  type SupabaseMockOptions,
} from '../test-utils/supabase-mock';
import { DevModeService } from './dev-mode.service';
import { isDevModeEnabled, setDevModeState } from './dev-mode.state';
import type { PlatformSettingsService } from '../platform-settings/platform-settings.service';

const ADMIN = '11111111-1111-4111-8111-111111111111';

function build(tables: SupabaseMockOptions['tables']) {
  const mock = createSupabaseMock([], { tables });
  const settings = { invalidate: jest.fn() };
  const service = new DevModeService(
    mock.client,
    settings as unknown as PlatformSettingsService,
  );
  return { service, mock, settings };
}

afterEach(() => setDevModeState(false));

describe('BE-DEV-01 DevModeService', () => {
  it('UTCID01 refresh reads the stored setting', async () => {
    const { service } = build({
      platform_settings: [{ data: { value: true }, error: null }],
    });
    await service.refresh();
    expect(isDevModeEnabled()).toBe(true);
    expect(service.status()).toEqual({ enabled: true });
  });

  it('UTCID02 a missing setting means off', async () => {
    setDevModeState(true);
    const { service } = build({
      platform_settings: [{ data: null, error: null }],
    });
    await service.refresh();
    expect(isDevModeEnabled()).toBe(false);
  });

  it('UTCID03 a failed read keeps the current value', async () => {
    setDevModeState(true);
    const { service } = build({
      platform_settings: [{ data: null, error: { message: 'down' } }],
    });
    await service.refresh();
    expect(isDevModeEnabled()).toBe(true);
  });

  it('UTCID04 an admin turning it on saves, audits and applies at once', async () => {
    const { service, settings } = build({
      platform_settings: [{ data: null, error: null }],
      admin_audit_log: [{ data: null, error: null }],
    });
    await expect(service.setEnabled(ADMIN, true)).resolves.toEqual({
      enabled: true,
    });
    expect(isDevModeEnabled()).toBe(true);
    expect(settings.invalidate).toHaveBeenCalledWith('dev_mode');
  });

  it('UTCID05 a failed save is an error and changes nothing', async () => {
    const { service } = build({
      platform_settings: [{ data: null, error: { message: 'boom' } }],
    });
    await expect(service.setEnabled(ADMIN, true)).rejects.toBeInstanceOf(
      InternalServerErrorException,
    );
    expect(isDevModeEnabled()).toBe(false);
  });
});
