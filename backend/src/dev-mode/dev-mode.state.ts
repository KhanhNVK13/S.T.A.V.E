const enabledUsers = new Set<string>();

export function isDevModeEnabled(userId: string | null | undefined): boolean {
  return !!userId && enabledUsers.has(userId);
}

export function setDevModeState(userId: string, enabled: boolean): void {
  if (enabled) enabledUsers.add(userId);
  else enabledUsers.delete(userId);
}

export function resetDevModeState(): void {
  enabledUsers.clear();
}
