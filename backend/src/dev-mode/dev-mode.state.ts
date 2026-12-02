const state = { enabled: false };

export function isDevModeEnabled(): boolean {
  return state.enabled;
}

export function setDevModeState(enabled: boolean): void {
  state.enabled = enabled;
}
