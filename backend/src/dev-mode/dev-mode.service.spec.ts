import { DevModeService } from './dev-mode.service';
import { isDevModeEnabled, resetDevModeState } from './dev-mode.state';

const A = '11111111-1111-4111-8111-111111111111';
const B = '22222222-2222-4222-8222-222222222222';

afterEach(() => resetDevModeState());

describe('BE-DEV-01 DevModeService', () => {
  it('UTCID01 starts off for everyone', () => {
    const service = new DevModeService();
    expect(service.status(A)).toEqual({ enabled: false });
  });

  it('UTCID02 turning it on applies to that account only', () => {
    const service = new DevModeService();
    expect(service.setEnabled(A, true)).toEqual({ enabled: true });
    expect(service.status(A)).toEqual({ enabled: true });
    expect(service.status(B)).toEqual({ enabled: false });
    expect(isDevModeEnabled(B)).toBe(false);
  });

  it('UTCID03 turning it off restores the normal limits', () => {
    const service = new DevModeService();
    service.setEnabled(A, true);
    service.setEnabled(A, false);
    expect(isDevModeEnabled(A)).toBe(false);
  });

  it('UTCID04 an unknown or missing user is never in dev mode', () => {
    expect(isDevModeEnabled(undefined)).toBe(false);
    expect(isDevModeEnabled(null)).toBe(false);
    expect(isDevModeEnabled('')).toBe(false);
  });
});
