"use client";

import { useCallback, useEffect, useId, useRef, useState } from "react";
import { Mic, Square, Play, Pause, Trash2, Loader2, AudioWaveform, Upload } from "lucide-react";
import {
  attachAudioSketch,
  createSketchUploadUrl,
  deleteAudioSketch,
  listAudioSketches,
} from "../../lib/api-client";
import type { AudioSketch } from "../../lib/api-client";
import { supabase } from "../../lib/supabase-browser";
import {
  computeWaveformPeaks,
  decodeRecording,
  encodeWav,
  normalizeForStorage,
} from "../../lib/wav-encoder";
import { MAX_RECORDING_SEC, useAudioRecorder } from "../../lib/use-audio-recorder";
import { Badge } from "../ui/badge";
import { Button, buttonClass } from "../ui/button";
import { ConfirmDialog } from "../ui/confirm-dialog";
import { Toast } from "../ui/toast";
import { EmptyState } from "../ui/empty-state";
import { INPUT_CLASS } from "../ui/form";
import { AiActionButton } from "../ai/ai-ui";
import { AudioToMidiDialog, type AudioToMidiConfirmPayload } from "./audio-to-midi-dialog";
import { errorSource, renderError, type ErrorSource } from "../../lib/error-message";
import { APP_LOCALE } from "../../lib/format-date";
import { useI18n } from "../../context/i18n-context";
import { tNow } from "../../lib/i18n";

const BUCKET = "audio-sketches";
/** BR-56 — nâng từ 10MB lên 20MB ngày 16/09/2026, xem PROJECT_STATE §33. */
const MAX_SIZE_BYTES = 20 * 1024 * 1024;
const MAX_RAW_UPLOAD_BYTES = 50 * 1024 * 1024;
const AUDIO_FILE_ACCEPT =
  "audio/wav,audio/mpeg,audio/mp3,audio/mp4,audio/x-m4a,audio/ogg,audio/webm,audio/flac,.wav,.mp3,.m4a,.ogg,.webm,.flac";
const PEAK_COUNT = 160;

function formatTime(sec: number): string {
  const total = Math.floor(sec);
  return `${String(Math.floor(total / 60)).padStart(2, "0")}:${String(total % 60).padStart(2, "0")}`;
}

function defaultSketchName(): string {
  return `Sketch ${new Date().toLocaleString(APP_LOCALE, {
    day: "2-digit",
    month: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  })}`;
}

function sketchNameFromFile(fileName: string): string {
  const stripped = fileName.replace(/\.[^/.]+$/, "").replace(/\s+/g, " ").trim();
  return stripped ? stripped.slice(0, 100) : defaultSketchName();
}

/** Dạng sóng tĩnh + 2 tay cầm cắt (UC-54). */
function TrimmableWaveform({
  peaks,
  duration,
  trimStart,
  trimEnd,
  onChange,
}: {
  peaks: number[];
  duration: number;
  trimStart: number;
  trimEnd: number;
  onChange: (next: { start: number; end: number }) => void;
}) {
  const { t } = useI18n();
  const trackRef = useRef<HTMLDivElement>(null);
  const draggingRef = useRef<"start" | "end" | null>(null);

  const positionToSec = useCallback(
    (clientX: number) => {
      const rect = trackRef.current?.getBoundingClientRect();
      if (!rect || rect.width === 0) return 0;
      const ratio = Math.min(1, Math.max(0, (clientX - rect.left) / rect.width));
      return ratio * duration;
    },
    [duration],
  );

  useEffect(() => {
    function handleMove(e: PointerEvent) {
      const handle = draggingRef.current;
      if (!handle) return;
      const sec = positionToSec(e.clientX);
      // Chặn 2 tay cầm vượt qua nhau — luôn chừa tối thiểu 0,1s để đoạn giữ lại
      // không bao giờ rỗng.
      if (handle === "start") {
        onChange({ start: Math.min(sec, trimEnd - 0.1), end: trimEnd });
      } else {
        onChange({ start: trimStart, end: Math.max(sec, trimStart + 0.1) });
      }
    }
    function handleUp() {
      draggingRef.current = null;
    }
    window.addEventListener("pointermove", handleMove);
    window.addEventListener("pointerup", handleUp);
    return () => {
      window.removeEventListener("pointermove", handleMove);
      window.removeEventListener("pointerup", handleUp);
    };
  }, [onChange, positionToSec, trimStart, trimEnd]);

  const startPct = duration > 0 ? (trimStart / duration) * 100 : 0;
  const endPct = duration > 0 ? (trimEnd / duration) * 100 : 100;

  return (
    <div
      ref={trackRef}
      className="relative h-24 select-none overflow-hidden rounded-md border border-border bg-surface-subtle"
    >
      <div className="flex h-full items-center gap-px px-1">
        {peaks.map((peak, i) => {
          const sec = duration * (i / peaks.length);
          const inRange = sec >= trimStart && sec <= trimEnd;
          return (
            <span
              key={i}
              className={`flex-1 rounded-sm ${inRange ? "bg-accent" : "bg-border-strong"}`}
              // Sàn 2% để đoạn im lặng vẫn thấy được vạch, không biến mất hẳn.
              style={{ height: `${Math.max(2, peak * 100)}%` }}
            />
          );
        })}
      </div>

      {/* Vùng bị cắt bỏ làm mờ đi cho thấy rõ phần sẽ giữ lại */}
      <div
        className="absolute inset-y-0 left-0 bg-surface/70"
        style={{ width: `${startPct}%` }}
      />
      <div
        className="absolute inset-y-0 right-0 bg-surface/70"
        style={{ width: `${100 - endPct}%` }}
      />

      {(["start", "end"] as const).map((handle) => (
        <button
          key={handle}
          type="button"
          aria-label={handle === "start" ? t("sk.handleStart") : t("sk.handleEnd")}
          onPointerDown={() => {
            draggingRef.current = handle;
          }}
          className="absolute inset-y-0 w-2 cursor-ew-resize bg-accent"
          style={{
            left: `calc(${handle === "start" ? startPct : endPct}% - 4px)`,
          }}
        />
      ))}
    </div>
  );
}

/**
 * UC-53 (ghi âm) + UC-54 (cắt đầu/cuối) + UC-55 (đính kèm vào dự án).
 *
 * File đi THẲNG từ trình duyệt lên Supabase Storage bằng signed URL do backend
 * cấp — backend chỉ quyết định quyền (BR-26) và giới hạn (BR-56), không nhận
 * byte file (kiến trúc đã chốt, PROJECT_STATE §31).
 */
export type AudioSketchState = "idle" | "recording" | "reviewing" | "attaching";

type TranscribeTarget =
  | {
      kind: "live";
      buffer: AudioBuffer;
      trim: { start: number; end: number };
      defaultName: string;
    }
  | { kind: "saved"; sketch: AudioSketch };

export function AudioSketchPanel({
  projectId,
  onStateChange,
  tempo = 120,
  ppq = 480,
  canAddTrack = true,
  onCreateMidiTrack,
}: {
  projectId: string;
  onStateChange?: (state: AudioSketchState) => void;
  tempo?: number;
  ppq?: number;
  canAddTrack?: boolean;
  onCreateMidiTrack?: (payload: AudioToMidiConfirmPayload) => void;
}) {
  const { t, tx } = useI18n();
  const recorder = useAudioRecorder();

  const [sketches, setSketches] = useState<AudioSketch[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<ErrorSource | null>(null);

  // Bản ghi vừa thu, đang chờ cắt + đặt tên
  const [buffer, setBuffer] = useState<AudioBuffer | null>(null);
  const [peaks, setPeaks] = useState<number[]>([]);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [trim, setTrim] = useState({ start: 0, end: 0 });
  const [name, setName] = useState("");
  const [attaching, setAttaching] = useState(false);
  const [decodingFile, setDecodingFile] = useState(false);
  const [confirmDiscard, setConfirmDiscard] = useState(false);
  const [transcribeTarget, setTranscribeTarget] = useState<TranscribeTarget | null>(null);
  const uploadInputId = useId();

  const [playingId, setPlayingId] = useState<string | null>(null);
  const [pendingDelete, setPendingDelete] = useState<AudioSketch | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<ErrorSource | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const dismissNotice = useCallback(() => setNotice(null), []);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const previewUrlRef = useRef<string | null>(null);
  const decodeSeqRef = useRef(0);
  const mountedRef = useRef(true);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      decodeSeqRef.current += 1;
      if (previewUrlRef.current) {
        URL.revokeObjectURL(previewUrlRef.current);
        previewUrlRef.current = null;
      }
    };
  }, []);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      setSketches(await listAudioSketches(projectId));
      setError(null);
    } catch (err) {
      setError(errorSource(err, "sk.loadFail"));
    } finally {
      setLoading(false);
    }
  }, [projectId]);

  async function confirmDelete() {
    if (!pendingDelete) return;
    setDeleting(true);
    setDeleteError(null);
    try {
      await deleteAudioSketch(projectId, pendingDelete.id);
      if (playingId === pendingDelete.id) {
        audioRef.current?.pause();
        setPlayingId(null);
      }
      setSketches((current) => current.filter((s) => s.id !== pendingDelete.id));
      setPendingDelete(null);
      setNotice(tNow("sk.deleted"));
    } catch (err) {
      setDeleteError(errorSource(err, "sk.deleteFail"));
    } finally {
      setDeleting(false);
    }
  }

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- nạp danh sách lần đầu
    void load();
  }, [load]);

  const applyDecodedAudio = useCallback((sourceBlob: Blob, decoded: AudioBuffer, defaultName: string) => {
    if (previewUrlRef.current) {
      URL.revokeObjectURL(previewUrlRef.current);
    }
    const url = URL.createObjectURL(sourceBlob);
    previewUrlRef.current = url;
    setBuffer(decoded);
    setPeaks(computeWaveformPeaks(decoded, PEAK_COUNT));
    setTrim({ start: 0, end: decoded.duration });
    setPreviewUrl(url);
    setName(defaultName);
  }, []);

  // Sau khi dừng ghi: giải mã MỘT lần, dùng chung cho dạng sóng và cho lúc encode WAV.
  useEffect(() => {
    if (!recorder.blob) return;
    const seq = ++decodeSeqRef.current;
    const recordedBlob = recorder.blob;

    void (async () => {
      try {
        const decoded = await decodeRecording(recordedBlob);
        if (!mountedRef.current || decodeSeqRef.current !== seq) return;
        applyDecodedAudio(recordedBlob, decoded, defaultSketchName());
      } catch {
        if (mountedRef.current && decodeSeqRef.current === seq) {
          setError(errorSource(null, "sk.unreadable"));
        }
      }
    })();

    return () => {
      decodeSeqRef.current += 1;
    };
  }, [recorder.blob, applyDecodedAudio]);

  async function handleFileChange(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.currentTarget.value = "";
    if (!file) return;

    if (file.size === 0) {
      setError(errorSource(null, "sk.fileUnreadable"));
      return;
    }
    if (file.size > MAX_RAW_UPLOAD_BYTES) {
      setError(errorSource(null, "sk.fileTooBig"));
      return;
    }

    const seq = ++decodeSeqRef.current;
    setDecodingFile(true);
    setError(null);

    try {
      const decoded = await decodeRecording(file);
      if (!mountedRef.current || decodeSeqRef.current !== seq) return;
      if (!Number.isFinite(decoded.duration) || decoded.duration < 0.1) {
        setError(errorSource(null, "sk.fileUnreadable"));
        return;
      }
      if (decoded.duration > MAX_RECORDING_SEC) {
        setError(errorSource(null, "sk.fileTooLong", { duration: formatTime(decoded.duration) }));
        return;
      }
      applyDecodedAudio(file, decoded, sketchNameFromFile(file.name));
    } catch {
      if (mountedRef.current && decodeSeqRef.current === seq) {
        setError(errorSource(null, "sk.fileUnreadable"));
      }
    } finally {
      if (mountedRef.current && decodeSeqRef.current === seq) {
        setDecodingFile(false);
      }
    }
  }

  // Cầu nối cho kiểm thử tự động: nạp một bản ghi giả có độ dài tuỳ ý vào bước cắt.
  // Chỉ bật khi build có NEXT_PUBLIC_E2E_HOOKS=1 (dùng trong Playwright), không có ở bản thật.
  useEffect(() => {
    if (process.env.NEXT_PUBLIC_E2E_HOOKS !== "1") return;
    const target = window as unknown as { __staveLoadRecording?: (seconds: number) => void };
    target.__staveLoadRecording = (seconds: number) => {
      const rate = 8000;
      const context = new AudioContext();
      const loaded = context.createBuffer(1, Math.round(seconds * rate), rate);
      const data = loaded.getChannelData(0);
      for (let i = 0; i < data.length; i += 1) data[i] = Math.sin(i / 20) * 0.4;
      void context.close();
      setBuffer(loaded);
      setPeaks(computeWaveformPeaks(loaded, PEAK_COUNT));
      setTrim({ start: 0, end: loaded.duration });
      setName("Test recording");
    };
    return () => {
      delete target.__staveLoadRecording;
    };
  }, []);

  function discardRecording() {
    decodeSeqRef.current += 1;
    audioRef.current?.pause();
    setPlayingId(null);
    if (previewUrlRef.current) {
      URL.revokeObjectURL(previewUrlRef.current);
      previewUrlRef.current = null;
    }
    setBuffer(null);
    setPeaks([]);
    setPreviewUrl(null);
    setName("");
    recorder.reset();
  }

  /** Phát thử đúng đoạn giữa 2 tay cầm (UC-54 bước 3-4). */
  function previewTrimmed() {
    const audio = audioRef.current;
    if (!audio || !previewUrl) return;
    if (!audio.paused) {
      audio.pause();
      return;
    }
    setPlayingId(null); // đang nghe bản ghi mới, không phải sketch đã lưu
    if (audio.src !== previewUrl) audio.src = previewUrl;
    audio.currentTime = trim.start;
    void audio.play();
  }

  async function handleAttach() {
    if (!buffer) return;
    setAttaching(true);
    setError(null);
    try {
      // Hạ mono 22.05kHz rồi mới encode: WAV không nén, giữ nguyên chất lượng
      // thu thì 3 phút vượt xa giới hạn 10MB (xem `normalizeForStorage`).
      const normalized = await normalizeForStorage(buffer);
      const wav = encodeWav(normalized);

      if (wav.size > MAX_SIZE_BYTES) {
        // UC-53 ngoại lệ 6.E1 — báo rõ giới hạn, giữ nguyên bản ghi để người
        // dùng cắt ngắn rồi thử lại.
        setError(errorSource(null, "sk.tooBig", { size: (wav.size / 1024 / 1024).toFixed(1) }));
        return;
      }

      const { sketchId, path, token } = await createSketchUploadUrl(projectId, {
        durationSec: buffer.duration,
        sizeBytes: wav.size,
      });

      const { error: uploadError } = await supabase.storage
        .from(BUCKET)
        .uploadToSignedUrl(path, token, wav, { contentType: "audio/wav" });

      if (uploadError) {
        // UC-55 ngoại lệ 4.E1 — giữ nguyên bản ghi trong trình soạn để thử lại.
        throw new Error(tNow("sk.uploadFail"));
      }

      await attachAudioSketch(projectId, {
        sketchId,
        name: name.trim() || `Sketch ${new Date().toISOString()}`,
        durationSec: buffer.duration,
        sizeBytes: wav.size,
        trimStartSec: trim.start,
        // Cắt tới đúng cuối bản ghi thì coi như không cắt đuôi (lưu NULL).
        trimEndSec: trim.end < buffer.duration ? trim.end : undefined,
      });

      discardRecording();
      await load();
    } catch (err) {
      setError(errorSource(err, "sk.attachFail"));
    } finally {
      setAttaching(false);
    }
  }

  function playSketch(sketch: AudioSketch) {
    const audio = audioRef.current;
    if (!audio || !sketch.playbackUrl) return;
    if (playingId === sketch.id && !audio.paused) {
      audio.pause();
      return;
    }
    audio.src = sketch.playbackUrl;
    audio.currentTime = sketch.trim_start_sec;
    setPlayingId(sketch.id);
    void audio.play();
  }

  /** Dừng đúng điểm cắt cuối thay vì phát tới hết file gốc. */
  function handleTimeUpdate() {
    const audio = audioRef.current;
    if (!audio) return;
    if (playingId) {
      const sketch = sketches.find((s) => s.id === playingId);
      if (sketch?.trim_end_sec != null && audio.currentTime >= sketch.trim_end_sec) {
        audio.pause();
      }
    } else if (buffer && audio.currentTime >= trim.end) {
      audio.pause();
    }
  }

  const recording = recorder.status === "recording";
  const reviewing = !!buffer;
  const busyRecording = recording || recorder.status === "requesting";
  const sketchState: AudioSketchState = attaching
    ? "attaching"
    : busyRecording
      ? "recording"
      : reviewing
        ? "reviewing"
        : "idle";

  useEffect(() => {
    onStateChange?.(sketchState);
  }, [sketchState, onStateChange]);

  return (
    <div className="flex flex-col gap-4">
      {/*
        CỐ Ý không đặt `src` qua JSX: cùng một thẻ audio phục vụ 2 nguồn (bản
        ghi đang xem lại và sketch đã lưu). Nếu để React quản `src`, mỗi lần
        `previewUrl` đổi là nó ghi đè nguồn đang phát dở.
      */}
      <audio
        ref={audioRef}
        onTimeUpdate={handleTimeUpdate}
        onEnded={() => setPlayingId(null)}
        hidden
      />

      {(error || recorder.error) && (
        <div role="alert" className="rounded-card border border-danger/20 bg-danger-muted px-4 py-3">
          <p className="text-xs text-danger">{renderError(error) ?? recorder.error}</p>
        </div>
      )}
      {recorder.warning && (
        <div className="rounded-card border border-warning/30 bg-warning-muted px-4 py-3">
          <p className="text-xs text-warning-foreground">{recorder.warning}</p>
        </div>
      )}

      {/* ── Ghi âm (UC-53) ─────────────────────────────────────── */}
      {!reviewing && (
        <div className="rounded-card border border-border bg-surface p-4">
          {recording ? (
            <div className="flex flex-wrap items-center gap-4">
              <span className="flex items-center gap-2 font-mono text-[17px] font-bold">
                <span className="h-2.5 w-2.5 animate-pulse rounded-full bg-danger" />
                {formatTime(recorder.elapsedSec)}
                <span className="text-xs font-normal text-muted">
                  / {formatTime(MAX_RECORDING_SEC)}
                </span>
              </span>

              {/* Dạng sóng trực tiếp: cột cao thấp theo mức tín hiệu thật từ micro */}
              <span className="flex h-8 flex-1 items-center gap-0.5">
                {Array.from({ length: 40 }).map((_, i) => (
                  <span
                    key={i}
                    className="flex-1 rounded-sm bg-accent"
                    style={{
                      height: `${Math.max(4, recorder.level * 100 * (0.55 + 0.45 * Math.sin(i * 0.7)))}%`,
                    }}
                  />
                ))}
              </span>

              <Button type="button" onClick={recorder.stop}>
                <Square className="h-3.5 w-3.5" aria-hidden="true" /> {t("sk.stop")}
              </Button>
            </div>
          ) : (
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="min-w-0 flex-1">
                <p className="text-[13px] font-semibold">{t("sk.quick")}</p>
                <p className="mt-0.5 text-xs text-muted">
                  {t("sk.quickHint")}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <Button
                  type="button"
                  onClick={() => {
                    setError(null);
                    void recorder.start();
                  }}
                  disabled={recorder.status === "requesting" || decodingFile}
                >
                  {recorder.status === "requesting" ? (
                    <>
                      <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" /> {t("sk.requesting")}
                    </>
                  ) : (
                    <>
                      <Mic className="h-3.5 w-3.5" aria-hidden="true" /> {t("sk.record")}
                    </>
                  )}
                </Button>
                <div className="relative inline-flex">
                  <input
                    id={uploadInputId}
                    name="audioSketchFile"
                    type="file"
                    accept={AUDIO_FILE_ACCEPT}
                    disabled={busyRecording || decodingFile}
                    onChange={(e) => void handleFileChange(e)}
                    className="peer sr-only"
                  />
                  <label
                    htmlFor={uploadInputId}
                    aria-disabled={busyRecording || decodingFile || undefined}
                    className={`${buttonClass("secondary")} cursor-pointer peer-focus-visible:outline peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-accent ${busyRecording || decodingFile ? "pointer-events-none opacity-50" : ""}`}
                  >
                    {decodingFile ? (
                      <>
                        <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" /> {t("sk.decoding")}
                      </>
                    ) : (
                      <>
                        <Upload className="h-3.5 w-3.5" aria-hidden="true" /> {t("sk.uploadFile")}
                      </>
                    )}
                  </label>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* ── Cắt + đặt tên + đính kèm (UC-54, UC-55) ────────────── */}
      {reviewing && buffer && (
        <div className="flex flex-col gap-3 rounded-card border border-border bg-surface p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-[13px] font-semibold">{t("sk.trimTitle")}</p>
            <span className="font-mono text-xs text-muted">
              {t("sk.keeping", { kept: formatTime(trim.end - trim.start), total: formatTime(buffer.duration) })}
            </span>
          </div>

          <TrimmableWaveform
            peaks={peaks}
            duration={buffer.duration}
            trimStart={trim.start}
            trimEnd={trim.end}
            onChange={(next) => setTrim(next)}
          />

          <p className="text-xs text-muted">
            {t("sk.trimHint")}
          </p>
          {trim.end - trim.start < 1 && (
            <p role="status" className="text-xs text-warning-foreground">
              {t("sk.shortWarn")}
            </p>
          )}

          <div className="flex flex-wrap items-end gap-2">
            <label className="flex min-w-[220px] flex-1 flex-col gap-1.5">
              <span className="text-xs font-semibold">{t("sk.name")}</span>
              <input
                name="sketchName"
                autoComplete="off"
                value={name}
                onChange={(e) => setName(e.target.value)}
                maxLength={100}
                className={`${INPUT_CLASS} h-[37px]`}
              />
            </label>
            <Button variant="secondary" onClick={previewTrimmed}>
              <Play className="h-3.5 w-3.5" /> {t("sk.previewTrim")}
            </Button>
            {onCreateMidiTrack && (
              <AiActionButton
                compact
                label={t("a2m.action")}
                title={t("a2m.actionTitle")}
                disabled={attaching || trim.end - trim.start <= 0}
                onClick={() =>
                  setTranscribeTarget({
                    kind: "live",
                    buffer,
                    trim,
                    defaultName: name.trim() || "Audio Sketch",
                  })
                }
                testId="transcribe-live-sketch"
              />
            )}
            <Button onClick={() => void handleAttach()} disabled={attaching}>
              {attaching ? (
                <>
                  <Loader2 className="h-3.5 w-3.5 animate-spin" /> {t("sk.uploading")}
                </>
              ) : (
                t("sk.attach")
              )}
            </Button>
            <Button
              variant="ghost"
              onClick={() => setTrim({ start: 0, end: buffer.duration })}
              disabled={attaching || (trim.start === 0 && trim.end === buffer.duration)}
            >
              {t("sk.resetTrim")}
            </Button>
            <Button variant="ghost" onClick={() => setConfirmDiscard(true)} disabled={attaching}>
              <Trash2 className="h-3.5 w-3.5" /> {t("sk.discard")}
            </Button>
          </div>
        </div>
      )}

      {/* ── Danh sách sketch đã đính kèm ───────────────────────── */}
      {loading ? (
        <div className="h-16 animate-pulse rounded-card border border-border bg-surface-subtle" />
      ) : sketches.length === 0 ? (
        <EmptyState
          icon={AudioWaveform}
          title={t("sk.emptyTitle")}
          description={t("sk.emptyBody")}
        />
      ) : (
        <div className="overflow-hidden rounded-card border border-border bg-surface">
          {sketches.map((sketch) => {
            const playing = playingId === sketch.id;
            const heard =
              (sketch.trim_end_sec ?? sketch.duration_sec) - sketch.trim_start_sec;
            return (
              <div
                key={sketch.id}
                className="flex min-h-[64px] flex-wrap items-center gap-3 border-b border-border px-3.5 py-3 last:border-b-0"
              >
                <Button
                  variant="secondary"
                  onClick={() => playSketch(sketch)}
                  disabled={!sketch.playbackUrl}
                  title={sketch.playbackUrl ? undefined : t("sk.noLink")}
                >
                  {playing ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
                </Button>

                <div className="min-w-0 flex-1">
                  <p className="truncate text-[13px] font-semibold">{sketch.name}</p>
                  <p className="font-mono text-xs text-muted">
                    {formatTime(heard)} · {(sketch.size_bytes / 1024 / 1024).toFixed(1)}MB
                  </p>
                </div>

                {sketch.trim_start_sec > 0 || sketch.trim_end_sec != null ? (
                  <Badge variant="neutral">{t("sk.trimmed")}</Badge>
                ) : null}

                {onCreateMidiTrack && (
                  <AiActionButton
                    compact
                    label={t("a2m.action")}
                    title={sketch.playbackUrl ? t("a2m.actionTitle") : t("sk.noLink")}
                    disabled={!sketch.playbackUrl}
                    onClick={() => setTranscribeTarget({ kind: "saved", sketch })}
                    testId={`transcribe-sketch-${sketch.id}`}
                  />
                )}

                <Button
                  variant="ghost"
                  onClick={() => {
                    setDeleteError(null);
                    setPendingDelete(sketch);
                  }}
                  aria-label={t("sk.deleteLabel", { name: sketch.name })}
                  title={t("sk.delete")}
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </Button>
              </div>
            );
          })}
        </div>
      )}
      <ConfirmDialog
        open={confirmDiscard}
        title={t("sk.discardTitle")}
        message={t("sk.discardBody")}
        confirmLabel={t("sk.discardConfirm")}
        danger
        onConfirm={() => {
          setConfirmDiscard(false);
          discardRecording();
        }}
        onCancel={() => setConfirmDiscard(false)}
      />
      <ConfirmDialog
        open={pendingDelete !== null}
        title={t("sk.deleteTitle")}
        message={
          <>
            {tx("sk.deleteBody", { name: <strong>&quot;{pendingDelete?.name}&quot;</strong> })}
          </>
        }
        confirmLabel={t("sk.deleteConfirm")}
        danger
        loading={deleting}
        error={renderError(deleteError)}
        onConfirm={() => void confirmDelete()}
        onCancel={() => setPendingDelete(null)}
      />
      {notice && <Toast message={notice} variant="success" onDismiss={dismissNotice} />}
      {onCreateMidiTrack && (
        <AudioToMidiDialog
          open={transcribeTarget !== null}
          onClose={() => setTranscribeTarget(null)}
          buffer={transcribeTarget?.kind === "live" ? transcribeTarget.buffer : null}
          trim={transcribeTarget?.kind === "live" ? transcribeTarget.trim : undefined}
          sketch={transcribeTarget?.kind === "saved" ? transcribeTarget.sketch : null}
          tempo={tempo}
          ppq={ppq}
          canAddTrack={canAddTrack}
          defaultTrackName={
            transcribeTarget?.kind === "live"
              ? transcribeTarget.defaultName
              : (transcribeTarget?.sketch.name ?? "Audio Sketch")
          }
          onConfirm={(payload) => {
            setTranscribeTarget(null);
            onCreateMidiTrack(payload);
          }}
        />
      )}
    </div>
  );
}
