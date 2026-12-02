"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { getDevMode, setDevMode } from "../lib/dev-mode-api";
import { useAuth } from "./auth-context";
import { useSessionReady } from "../lib/use-session-ready";

const REFRESH_MS = 30_000;

interface DevModeValue {
  enabled: boolean;
  setEnabled: (next: boolean) => Promise<void>;
}

const DevModeContext = createContext<DevModeValue>({ enabled: false, setEnabled: async () => {} });

export function DevModeProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const ready = useSessionReady();
  const userId = user?.id ?? null;
  const [enabled, setEnabledState] = useState(false);

  useEffect(() => {
    if (!ready || !userId) return;
    let cancelled = false;
    const load = () => {
      getDevMode()
        .then((status) => {
          if (!cancelled) setEnabledState(status.enabled);
        })
        .catch(() => {});
    };
    load();
    const timer = window.setInterval(load, REFRESH_MS);
    window.addEventListener("focus", load);
    return () => {
      cancelled = true;
      window.clearInterval(timer);
      window.removeEventListener("focus", load);
    };
  }, [ready, userId]);

  const setEnabled = useCallback(async (next: boolean) => {
    const status = await setDevMode(next);
    setEnabledState(status.enabled);
  }, []);

  const value = useMemo(() => ({ enabled: enabled && !!userId, setEnabled }), [enabled, userId, setEnabled]);
  return <DevModeContext.Provider value={value}>{children}</DevModeContext.Provider>;
}

export function useDevMode(): DevModeValue {
  return useContext(DevModeContext);
}
