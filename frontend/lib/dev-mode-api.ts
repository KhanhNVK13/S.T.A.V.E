import type { DevModeStatus, JamEvent } from "@stave/shared-types";
import { apiFetch } from "./api-client";

export function getDevMode(): Promise<DevModeStatus> {
  return apiFetch<DevModeStatus>("/dev-mode");
}

export function setDevMode(enabled: boolean): Promise<DevModeStatus> {
  return apiFetch<DevModeStatus>("/admin/dev-mode", {
    method: "PUT",
    body: JSON.stringify({ enabled }),
  });
}

export function startJamEventNow(eventId: string): Promise<JamEvent> {
  return apiFetch<JamEvent>(`/admin/jam-events/${eventId}/start`, { method: "POST" });
}
