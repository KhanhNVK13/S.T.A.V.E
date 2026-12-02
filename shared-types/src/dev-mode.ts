export const DEV_MODE_SETTING_KEY = "dev_mode";

/** GET /dev-mode, PUT /admin/dev-mode */
export interface DevModeStatus {
  enabled: boolean;
}
