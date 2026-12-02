"use client";

import { useId, useState } from "react";
import { Wrench } from "lucide-react";
import { Switch } from "../ui/switch";
import { useDevMode } from "../../context/dev-mode-context";
import { useI18n } from "../../context/i18n-context";

export function DevModeToggle() {
  const { t } = useI18n();
  const { enabled, setEnabled } = useDevMode();
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const labelId = useId();
  const hintId = useId();

  async function toggle(next: boolean) {
    setBusy(true);
    setFailed(false);
    try {
      await setEnabled(next);
    } catch {
      setFailed(true);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex flex-col gap-1 px-2.5 py-1.5">
      <div className="flex items-center justify-between gap-2">
        <span id={labelId} className="flex items-center gap-2 text-sm">
          <Wrench aria-hidden="true" className={`h-4 w-4 shrink-0 ${enabled ? "text-warning" : "text-muted"}`} />
          {t("dev.label")}
        </span>
        <Switch checked={enabled} onChange={(next) => void toggle(next)} disabled={busy} labelledBy={labelId} describedBy={hintId} />
      </div>
      <p id={hintId} className="text-xs leading-snug text-muted">
        {enabled ? t("dev.onHint") : t("dev.offHint")}
      </p>
      {failed && (
        <p role="alert" className="text-xs text-danger">
          {t("dev.error")}
        </p>
      )}
    </div>
  );
}
