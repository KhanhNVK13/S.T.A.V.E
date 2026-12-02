"use client";

import { useState } from "react";
import Link from "next/link";
import { CalendarClock, Loader2, TriangleAlert, Users } from "lucide-react";
import type { JamEvent, JamEventStatus } from "@stave/shared-types";
import { Card } from "../../ui/card";
import { Badge } from "../../ui/badge";
import { Button } from "../../ui/button";
import { EmptyState } from "../../ui/empty-state";
import { formatDateTime } from "../../../lib/format-date";
import { EndJamConfirmModal } from "./end-jam-confirm-modal";
import { useI18n } from "../../../context/i18n-context";
import { useDevMode } from "../../../context/dev-mode-context";
import { startJamEventNow } from "../../../lib/dev-mode-api";
import { apiErrorMessage } from "../../../lib/error-message";
import { tNow } from "../../../lib/i18n";

export function JamStatusBadge({ status }: { status: JamEventStatus }) {
  switch (status) {
    case "active":
      return <Badge variant="success">{tNow("aj.live")}</Badge>;
    case "scheduled":
      return <Badge variant="info">{tNow("aj.scheduled")}</Badge>;
    case "cancelled":
      return <Badge variant="danger">{tNow("aj.cancelled")}</Badge>;
    default:
      return <Badge variant="neutral">{tNow("aj.ended")}</Badge>;
  }
}

export interface JamEventControlPanelProps {
  /** `null` = empty state "Không tìm thấy thông tin sự kiện Jam". */
  event: (JamEvent & { currentParticipantCount?: number }) | null;
  /** Lỗi tải dữ kiện (hiển thị alert đỏ + nút thử lại). */
  loadError: string | null;
  onRetry: () => void;
  loading: boolean;
  /** Sự kiện vừa được kết thúc thành công → toast. */
  onEnded: (eventId: string) => void;
  /** Dev mode: the event was started early, reload it. */
  onStarted?: () => void;
}

/**
 * UC-95 — bảng điều khiển quản trị cho 1 sự kiện Jam: thông tin sự kiện,
 * trạng thái, số người online và nút "Kết thúc sự kiện" (chỉ khi
 * `active`/`scheduled` — mở `EndJamConfirmModal`).
 */
export function JamEventControlPanel({
  event,
  loadError,
  onRetry,
  loading,
  onEnded,
  onStarted,
}: JamEventControlPanelProps) {
  const { t } = useI18n();
  const { enabled: devMode } = useDevMode();
  const [confirming, setConfirming] = useState(false);
  const [starting, setStarting] = useState(false);
  const [startError, setStartError] = useState<string | null>(null);

  async function startNow(id: string) {
    setStarting(true);
    setStartError(null);
    try {
      await startJamEventNow(id);
      onStarted?.();
    } catch (err) {
      setStartError(apiErrorMessage(err, t("dev.startError")));
    } finally {
      setStarting(false);
    }
  }
  const canEnd =
    event !== null &&
    (event.status === "active" || event.status === "scheduled");

  if (loading) {
    return (
      <Card className="flex min-h-[200px] items-center justify-center">
        <div className="flex items-center gap-2 text-sm text-muted">
          <Loader2 className="h-4 w-4 animate-spin text-accent" />
          {t("aj.ctlLoading")}
        </div>
      </Card>
    );
  }

  if (loadError && !event) {
    return (
      <Card className="p-6">
        <div
          role="alert"
          className="flex items-center gap-2 rounded-card bg-danger-muted px-3 py-2 text-xs text-danger"
        >
          <TriangleAlert className="h-3.5 w-3.5" />
          {loadError}
        </div>
      </Card>
    );
  }

  if (!event) {
    return (
      <Card className="p-8">
        <EmptyState
          icon={TriangleAlert}
          title={t("aj.ctlNotFound")}
          description={t("aj.ctlNotFoundBody")}
          action={
            <Link href="/admin/jam" className="inline-block">
              <Button variant="secondary">{t("aj.backToList")}</Button>
            </Link>
          }
        />
      </Card>
    );
  }

  const online = (event as JamEvent & { currentParticipantCount?: number })
    .currentParticipantCount;

  return (
    <div className="space-y-4">
      <Card className="space-y-4 p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-lg font-semibold">{event.name}</h2>
              <JamStatusBadge status={event.status} />
            </div>
            {event.description && (
              <p className="mt-1 text-sm text-muted">{event.description}</p>
            )}
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {devMode && event.status === "scheduled" && (
              <Button variant="secondary" disabled={starting} onClick={() => void startNow(event.id)}>
                {starting ? t("dev.starting") : t("dev.startNow")}
              </Button>
            )}
            {canEnd && (
              <Button variant="danger" onClick={() => setConfirming(true)}>
                {t("aj.endEvent")}
              </Button>
            )}
          </div>
        </div>
        {startError && (
          <p role="alert" className="text-sm text-danger">
            {startError}
          </p>
        )}

        <dl className="grid gap-3 text-[13px] sm:grid-cols-2">
          <div>
            <dt className="flex items-center gap-1.5 text-muted">
              <CalendarClock className="h-3.5 w-3.5" /> {t("aj.ctlWindow")}
            </dt>
            <dd className="mt-1 tabular-nums text-foreground">
              {event.scheduled_start_at
                ? formatDateTime(event.scheduled_start_at)
                : "—"}
              {" → "}
              {event.scheduled_end_at
                ? formatDateTime(event.scheduled_end_at)
                : event.status === "ended" && event.ended_at
                  ? t("aj.endsAtLower", { when: formatDateTime(event.ended_at) })
                  : t("aj.open")}
            </dd>
          </div>
          <div>
            <dt className="flex items-center gap-1.5 text-muted">
              <Users className="h-3.5 w-3.5" /> {t("aj.online")}
            </dt>
            <dd className="mt-1 font-mono tabular-nums text-foreground">
              {typeof online === "number" ? online : "—"}
            </dd>
          </div>
          {event.status === "ended" && event.ended_at && (
            <div>
              <dt className="text-muted">{t("aj.endedAtLabel")}</dt>
              <dd className="mt-1 tabular-nums text-foreground">
                {formatDateTime(event.ended_at)}
              </dd>
            </div>
          )}
          {event.resulting_project_id && (
            <div>
              <dt className="text-muted">{t("aj.resultProject")}</dt>
              <dd className="mt-1">
                <Link
                  href={`/projects/${event.resulting_project_id}`}
                  className="text-accent hover:underline"
                >
                  {t("aj.viewProject")}
                </Link>
              </dd>
            </div>
          )}
        </dl>
      </Card>

      {confirming && event && (
        <EndJamConfirmModal
          event={event}
          participantCount={typeof online === "number" ? online : 0}
          onClosed={() => setConfirming(false)}
          onEnded={(id) => {
            setConfirming(false);
            onEnded(id);
          }}
        />
      )}
    </div>
  );
}
