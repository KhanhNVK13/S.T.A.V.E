"use client";

import { useEffect, useState } from "react";
import * as Tone from "tone";
import { getSampleCacheBytes, MAX_CACHE_BYTES } from "../../lib/sample-buffer-cache";
import { formatBytes } from "../../lib/format-bytes";
import { useI18n } from "../../context/i18n-context";

const POLL_MS = 1000;

interface Reading {
  cacheBytes: number;
  audioState: string;
  sampleRate: number;
  heapBytes: number | null;
}

function read(): Reading {
  const ctx = Tone.getContext();
  const memory = (performance as Performance & { memory?: { usedJSHeapSize: number } }).memory;
  return {
    cacheBytes: getSampleCacheBytes(),
    audioState: ctx.state,
    sampleRate: ctx.sampleRate,
    heapBytes: memory ? memory.usedJSHeapSize : null,
  };
}

export function DevDiagnostics({ noteCount, trackCount }: { noteCount: number; trackCount: number }) {
  const { t } = useI18n();
  const [reading, setReading] = useState<Reading | null>(null);

  useEffect(() => {
    const tick = () => setReading(read());
    tick();
    const timer = window.setInterval(tick, POLL_MS);
    return () => window.clearInterval(timer);
  }, []);

  const rows: [string, string][] = [
    [t("dev.diag.notes"), String(noteCount)],
    [t("dev.diag.tracks"), String(trackCount)],
    [t("dev.diag.cache"), reading ? `${formatBytes(reading.cacheBytes)} / ${formatBytes(MAX_CACHE_BYTES)}` : "…"],
    [t("dev.diag.audio"), reading ? `${reading.audioState} · ${reading.sampleRate} Hz` : "…"],
    [t("dev.diag.heap"), reading ? (reading.heapBytes === null ? t("dev.diag.na") : formatBytes(reading.heapBytes)) : "…"],
  ];

  return (
    <section
      aria-label={t("dev.diag.title")}
      className="pointer-events-auto fixed bottom-3 left-3 z-40 min-w-[220px] rounded-card border border-warning/60 bg-surface/95 p-3 text-xs shadow-card"
    >
      <p className="mb-1.5 font-semibold text-warning-foreground">{t("dev.diag.title")}</p>
      <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1">
        {rows.map(([label, value]) => (
          <div key={label} className="contents">
            <dt className="text-muted">{label}</dt>
            <dd className="text-right font-mono tabular-nums">{value}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}
