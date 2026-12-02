/**
 * redesign/track-panel.tsx
 * Panel Tracks của bản UI redesign — dựng theo mockup thật
 * (STAVE.dc.html screen "editor", dòng 203–230): mỗi track là 1 card dọc
 * gồm chấm màu + tên + nút M/S vuông + thanh VOL có thumb tròn.
 *
 * Toàn bộ dữ liệu và handler đều nhận từ `MidiEditor`.
 */
"use client";

import React, { useEffect, useRef, useState, useSyncExternalStore } from "react";
import type { DraftTrack } from "@stave/shared-types";
import { GM_INSTRUMENTS } from "../../../lib/instruments";
import { hasInstrumentSamples } from "../../../lib/instrument-samples";
import { getTrackLoad, subscribeTrackLoads, trackLoadsVersion } from "../../../lib/sample-load-timing";
import { useDevMode } from "../../../context/dev-mode-context";
import { DC, DC_SIZE } from "./tokens";
import { TRACK_COLOR_PALETTE } from "../../../lib/track-colors";
import { useI18n } from "../../../context/i18n-context";

// UC-35 exception 4.E2 — giữ đúng giới hạn của UI gốc.
const MAX_LABEL_LENGTH = 50;


interface TrackPanelProps {
  tracks: DraftTrack[];
  selectedTrackId: string | null;
  onSelectTrack: (id: string) => void;
  onAddTrack: () => void;
  onToggleMute: (id: string) => void;
  onToggleSolo: (id: string) => void;
  onDeleteTrack: (id: string) => void;
  onAssignInstrument: (id: string, instrument: string | null) => void;
  onSetTrackColor: (id: string, color: string) => void;
  onSetTrackLabel: (id: string, label: string) => void;
  onSetTrackVolume: (id: string, volume: number) => void;
  onSetTrackPan: (id: string, pan: number) => void;
  canAddTrack: boolean;
  maxTracks: number; // BR-29 — chỉ để hiện đúng số trong tooltip khi đạt giới hạn
}

export function TrackPanel({
  tracks,
  selectedTrackId,
  onSelectTrack,
  onAddTrack,
  onToggleMute,
  onToggleSolo,
  onDeleteTrack,
  onAssignInstrument,
  onSetTrackColor,
  onSetTrackLabel,
  onSetTrackVolume,
  onSetTrackPan,
  canAddTrack,
  maxTracks,
}: TrackPanelProps) {
  const { t } = useI18n();
  const [openInstrumentFor, setOpenInstrumentFor] = useState<string | null>(null);
  // Tìm nhạc cụ — 128 nhạc cụ cuộn tay trong hộp nhỏ rất mất thời gian; lọc
  // theo tên/nhóm nhạc cụ khi gõ. Xoá khi đóng/mở lại dropdown.
  const { enabled: devMode } = useDevMode();
  useSyncExternalStore(subscribeTrackLoads, trackLoadsVersion, () => 0);
  const [instrumentSearch, setInstrumentSearch] = useState("");
  const instrumentSearchRef = useRef<HTMLInputElement>(null);
  const [openColorFor, setOpenColorFor] = useState<string | null>(null);
  const [editingLabelFor, setEditingLabelFor] = useState<string | null>(null);
  const [labelDraft, setLabelDraft] = useState("");
  const labelInputRef = useRef<HTMLInputElement>(null);
  // Enter/Escape đóng ô nhập → input unmount → bắn blur; cờ này chặn blur
  // lưu đè lên ý định vừa xử lý (giống lý do ở UI gốc, UC-35 alt-flow 3.1).
  const labelIntentHandledRef = useRef(false);

  useEffect(() => {
    if (editingLabelFor !== null && labelInputRef.current) {
      labelIntentHandledRef.current = false;
      labelInputRef.current.focus();
      labelInputRef.current.select();
    }
  }, [editingLabelFor]);

  // Focus ô tìm mỗi lần mở dropdown nhạc cụ — ô tìm đã được xoá rỗng ngay tại
  // nơi mở (xem nút bên dưới), không setState ở đây để tránh cascading
  // render (ESLint react-hooks/set-state-in-effect).
  useEffect(() => {
    if (openInstrumentFor !== null) {
      instrumentSearchRef.current?.focus();
    }
  }, [openInstrumentFor]);

  function commitLabel(trackId: string) {
    const trimmed = labelDraft.trim();
    if (trimmed) onSetTrackLabel(trackId, trimmed);
    labelIntentHandledRef.current = true;
    setEditingLabelFor(null);
  }

  function cancelLabel() {
    labelIntentHandledRef.current = true;
    setEditingLabelFor(null);
  }

  return (
    <aside style={styles.root}>
      <div style={styles.header}>
        <span style={styles.headerLabel}>TRACKS</span>
        <span style={styles.headerCount}>{tracks.length}</span>
      </div>

      <div style={styles.list}>
        {tracks.length === 0 && <div style={styles.empty}>{t("tp.empty")}</div>}

        {tracks.map((track) => {
          const selected = track.id === selectedTrackId;
          const volumePct = Math.round((track.volume ?? 1) * 100);
          const panValue = track.pan ?? 0;
          // Display: "L50" / "0" / "R50" style
          const panPct = Math.round((panValue + 1) * 50); // 0=L100, 50=0, 100=R100
          const panDisplay = panValue === 0 ? "0"
            : panValue < 0 ? `L${Math.abs(Math.round(panValue * 100))}`
            : `R${Math.round(panValue * 100)}`;

          return (
            <div key={track.id}>
              <div
                onClick={() => onSelectTrack(track.id)}
                style={{
                  ...styles.trackCard,
                  background: selected ? DC.accentSoft : "transparent",
                  boxShadow: selected ? `inset 3px 0 0 ${DC.accent}` : "none",
                }}
              >
                {/* Hàng 1 — chấm màu, tên, M / S / xoá */}
                <div style={styles.row}>
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      setOpenColorFor(openColorFor === track.id ? null : track.id);
                    }}
                    title={t("tp.color")}
                    style={{ ...styles.colorDot, background: track.color }}
                  />

                  {editingLabelFor === track.id ? (
                    <span style={styles.labelEditWrap}>
                      <input
                        autoComplete="off"
                        ref={labelInputRef}
                        type="text"
                        value={labelDraft}
                        maxLength={MAX_LABEL_LENGTH}
                        onChange={(e) => setLabelDraft(e.target.value)}
                        onClick={(e) => e.stopPropagation()}
                        onKeyDown={(e) => {
                          if (e.key === "Enter") commitLabel(track.id);
                          else if (e.key === "Escape") cancelLabel();
                        }}
                        onBlur={() => {
                          if (labelIntentHandledRef.current) return;
                          commitLabel(track.id);
                        }}
                        style={styles.labelInput}
                      />
                      <span style={styles.labelCounter}>
                        {labelDraft.length}/{MAX_LABEL_LENGTH}
                      </span>
                    </span>
                  ) : (
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        setLabelDraft(track.name);
                        setEditingLabelFor(track.id);
                      }}
                      title={t("tp.rename")}
                      style={styles.trackName}
                    >
                      {track.name}
                    </button>
                  )}

                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      onToggleMute(track.id);
                    }}
                    title={track.muted ? t("tp.unmute") : t("tp.mute")}
                    style={{
                      ...styles.msBtn,
                      background: track.muted ? DC.warning : DC.surface,
                      color: track.muted ? DC.text : DC.textMuted,
                      borderColor: track.muted ? DC.warning : DC.border,
                    }}
                  >
                    M
                  </button>
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      onToggleSolo(track.id);
                    }}
                    title={track.solo ? t("tp.unsolo") : t("tp.solo")}
                    style={{
                      ...styles.msBtn,
                      background: track.solo ? DC.success : DC.surface,
                      color: track.solo ? DC.onAccent : DC.textMuted,
                      borderColor: track.solo ? DC.success : DC.border,
                    }}
                  >
                    S
                  </button>
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      onDeleteTrack(track.id);
                    }}
                    title={t("tp.delete")}
                    style={{
                      ...styles.deleteBtn,
                      cursor: "pointer",
                      opacity: 1,
                    }}
                  >
                    ✕
                  </button>
                </div>

                {/* Hàng 2 — nhạc cụ (UC-30) */}
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    setInstrumentSearch("");
                    setOpenInstrumentFor(openInstrumentFor === track.id ? null : track.id);
                  }}
                  title={
                    track.instrument && !hasInstrumentSamples(track.instrument)
                      ? `${track.instrument} · ${t("tp.noSample")}`
                      : (track.instrument ?? t("tp.assign"))
                  }
                  style={{
                    ...styles.instrumentChip,
                    ...(track.instrument && !hasInstrumentSamples(track.instrument) ? styles.noSampleText : {}),
                  }}
                >
                  {track.instrument ?? t("tp.noInstrument")}
                </button>
                {devMode && (
                  <div style={styles.devRow}>
                    <span style={hasInstrumentSamples(track.instrument ?? "") ? styles.devSampled : styles.devSynth}>
                      {track.instrument && hasInstrumentSamples(track.instrument) ? t("dev.sampled") : t("dev.synth")}
                    </span>
                    <span>
                      {(() => {
                        const load = getTrackLoad(track.id);
                        return load && load.instrument === track.instrument
                          ? t("dev.loadTime", { ms: Math.round(load.ms) })
                          : t("dev.notLoaded");
                      })()}
                    </span>
                  </div>
                )}

                {/* Hàng 3 — VOL (mockup dòng 216–223) */}
                <div style={styles.volRow} onClick={(e) => e.stopPropagation()}>
                  <span style={styles.volLabel}>VOL</span>
                  <span className="stave-range-track" style={styles.volTrack}>
                    <span style={{ ...styles.volFill, width: `${volumePct}%` }} />
                    <span style={{ ...styles.volThumb, left: `${volumePct}%` }} />
                    {/* Input thật nằm trong suốt phía trên: giữ nguyên hành vi
                        kéo/bàn phím/a11y của native range, phần nhìn do 2 span
                        ở trên vẽ đúng theo mockup. */}
                    <input
                      type="range"
                      min={0}
                      max={100}
                      value={volumePct}
                      onChange={(e) => onSetTrackVolume(track.id, Number(e.target.value) / 100)}
                      aria-label={t("tp.volume", { name: track.name })}
                      style={styles.volInput}
                    />
                  </span>
                  <span style={styles.volValue}>{volumePct}</span>
                </div>

                {/* Hàng 4 — PAN (UC-41) */}
                <div style={styles.volRow} onClick={(e) => e.stopPropagation()}>
                  <span style={styles.volLabel}>PAN</span>
                  <span className="stave-range-track" style={styles.volTrack}>
                    <span style={{ ...styles.volFill, width: `${panPct}%` }} />
                    <span style={{ ...styles.volThumb, left: `${panPct}%` }} />
                    <input
                      type="range"
                      min={-100}
                      max={100}
                      value={Math.round(panValue * 100)}
                      onChange={(e) => onSetTrackPan(track.id, Number(e.target.value) / 100)}
                      onDoubleClick={() => onSetTrackPan(track.id, 0)}
                      aria-label={`Pan track ${track.name}`}
                      style={styles.volInput}
                    />
                  </span>
                  <span style={styles.volValue}>{panDisplay}</span>
                </div>
              </div>

              {/* UC-30 — danh sách nhạc cụ */}
              {openInstrumentFor === track.id && (() => {
                const query = instrumentSearch.trim().toLowerCase();
                const filtered = query
                  ? GM_INSTRUMENTS.filter(
                      (i) =>
                        i.name.toLowerCase().includes(query) ||
                        i.category.toLowerCase().includes(query),
                    )
                  : GM_INSTRUMENTS;
                const categories = Array.from(new Set(filtered.map((i) => i.category)));

                return (
                  <div style={styles.dropdown}>
                    <div style={styles.dropdownHead}>
                      <span style={styles.dropdownTitle}>{t("tp.pickInstrument")}</span>
                      <button onClick={() => setOpenInstrumentFor(null)} style={styles.dropdownClose}>
                        ✕
                      </button>
                    </div>
                    <div style={styles.noSampleLegend}>{t("tp.noSampleLegend")}</div>
                    <div style={styles.instrumentSearchWrap}>
                      <input
                        autoComplete="off"
                        spellCheck={false}
                        ref={instrumentSearchRef}
                        type="search"
                        value={instrumentSearch}
                        onChange={(e) => setInstrumentSearch(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === "Escape") {
                            setOpenInstrumentFor(null);
                          } else if (e.key === "Enter" && filtered[0]) {
                            onAssignInstrument(track.id, filtered[0].name);
                            setOpenInstrumentFor(null);
                          }
                        }}
                        placeholder={t("tp.searchInstrument")}
                        style={styles.instrumentSearchInput}
                      />
                    </div>
                    {!query && (
                      <button
                        onClick={() => {
                          onAssignInstrument(track.id, null);
                          setOpenInstrumentFor(null);
                        }}
                        style={{
                          ...styles.instrumentOption,
                          ...(track.instrument === null ? styles.instrumentOptionActive : {}),
                        }}
                      >
                        {t("tp.unassign")}
                      </button>
                    )}
                    {categories.map((category) => (
                      <div key={category}>
                        <div style={styles.instrumentCategory}>{category}</div>
                        {filtered
                          .filter((i) => i.category === category)
                          .map((inst) => (
                            <button
                              key={inst.id}
                              onClick={() => {
                                onAssignInstrument(track.id, inst.name);
                                setOpenInstrumentFor(null);
                              }}
                              title={hasInstrumentSamples(inst.name) ? undefined : t("tp.noSample")}
                              style={{
                                ...styles.instrumentOption,
                                ...(hasInstrumentSamples(inst.name) ? {} : styles.noSampleText),
                                ...(track.instrument === inst.name ? styles.instrumentOptionActive : {}),
                              }}
                            >
                              {inst.name}
                              {!hasInstrumentSamples(inst.name) && (
                                <span style={styles.srOnly}> ({t("tp.noSample")})</span>
                              )}
                            </button>
                          ))}
                      </div>
                    ))}
                    {query && filtered.length === 0 && (
                      <div style={styles.instrumentSearchEmpty}>{t("tp.noInstrumentFound")}</div>
                    )}
                  </div>
                );
              })()}

              {/* UC-34 — bảng màu */}
              {openColorFor === track.id && (
                <div style={styles.dropdown}>
                  <div style={styles.dropdownHead}>
                    <span style={styles.dropdownTitle}>{t("tp.trackColor")}</span>
                    <button onClick={() => setOpenColorFor(null)} style={styles.dropdownClose}>
                      ✕
                    </button>
                  </div>
                  <div style={styles.colorGrid}>
                    {TRACK_COLOR_PALETTE.map((color) => (
                      <button
                        key={color}
                        onClick={() => {
                          onSetTrackColor(track.id, color);
                          setOpenColorFor(null);
                        }}
                        title={color}
                        style={{
                          ...styles.colorSwatch,
                          background: color,
                          borderColor: track.color === color ? DC.accentDeep : "transparent",
                        }}
                      />
                    ))}
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </div>

      <button
        onClick={onAddTrack}
        aria-disabled={!canAddTrack || undefined}
        title={canAddTrack ? t("tp.addTrack") : t("tp.maxTracks", { n: maxTracks })}
        style={{
          ...styles.addBtn,
          cursor: canAddTrack ? "pointer" : "not-allowed",
          opacity: canAddTrack ? 1 : 0.5,
        }}
      >
        + Add Track
      </button>
    </aside>
  );
}

const styles: Record<string, React.CSSProperties> = {
  root: {
    width: DC_SIZE.trackPanelW,
    flexShrink: 0,
    background: DC.surface,
    borderRight: `1px solid ${DC.border}`,
    display: "flex",
    flexDirection: "column",
    overflow: "hidden",
  },
  header: {
    padding: 16,
    borderBottom: `1px solid ${DC.border}`,
    display: "flex",
    alignItems: "center",
    justifyContent: "space-between",
    flexShrink: 0,
  },
  headerLabel: {
    font: `700 11px ${DC.mono}`,
    letterSpacing: ".1em",
    color: DC.textMuted,
  },
  headerCount: {
    font: `600 11px ${DC.mono}`,
    color: DC.textMuted,
  },
  list: { flex: 1, minHeight: 0, overflowY: "auto" },
  empty: {
    padding: "24px 16px",
    fontSize: 13,
    color: DC.textMuted,
    textAlign: "center",
  },
  trackCard: {
    padding: "14px 16px",
    borderBottom: `1px solid ${DC.borderSoft}`,
    display: "flex",
    flexDirection: "column",
    gap: 11,
    cursor: "pointer",
  },
  row: { display: "flex", alignItems: "center", gap: 9 },
  colorDot: {
    width: 10,
    height: 10,
    borderRadius: 3,
    flexShrink: 0,
    border: "none",
    padding: 0,
    cursor: "pointer",
  },
  trackName: {
    flex: 1,
    minWidth: 0,
    fontSize: 14,
    fontWeight: 600,
    color: DC.text,
    background: "none",
    border: "none",
    padding: 0,
    textAlign: "left",
    cursor: "pointer",
    overflow: "hidden",
    textOverflow: "ellipsis",
    whiteSpace: "nowrap",
  },
  labelEditWrap: { flex: 1, minWidth: 0, display: "flex", flexDirection: "column", gap: 2 },
  labelInput: {
    width: "100%",
    fontSize: 14,
    fontWeight: 600,
    color: DC.text,
    background: DC.surface,
    borderWidth: 1,
    borderStyle: "solid",
    borderColor: DC.accent,
    borderRadius: 6,
    padding: "2px 6px",
    outline: "none",
    boxSizing: "border-box",
  },
  labelCounter: { font: `500 11px ${DC.mono}`, color: DC.textMuted },
  msBtn: {
    width: 27,
    height: 27,
    flexShrink: 0,
    borderRadius: 6,
    font: `700 11px ${DC.mono}`,
    borderWidth: 1,
    borderStyle: "solid",
    cursor: "pointer",
    padding: 0,
  },
  deleteBtn: {
    width: 27,
    height: 27,
    flexShrink: 0,
    borderRadius: 6,
    border: "none",
    background: "none",
    color: DC.textMuted,
    fontSize: 12,
    padding: 0,
  },
  instrumentChip: {
    alignSelf: "flex-start",
    maxWidth: "100%",
    font: `500 11px ${DC.mono}`,
    color: DC.accent,
    background: DC.accentSoft,
    borderWidth: 1,
    borderStyle: "solid",
    borderColor: "transparent",
    borderRadius: 5,
    padding: "3px 7px",
    cursor: "pointer",
    overflow: "hidden",
    textOverflow: "ellipsis",
    whiteSpace: "nowrap",
  },
  volRow: { display: "flex", alignItems: "center", gap: 10 },
  volLabel: { font: `500 11px ${DC.mono}`, color: DC.textMuted, flexShrink: 0 },
  volTrack: {
    flex: 1,
    height: 5,
    borderRadius: 3,
    background: DC.border,
    position: "relative",
  },
  volFill: {
    display: "block",
    height: "100%",
    background: DC.accent,
    borderRadius: 3,
  },
  volThumb: {
    position: "absolute",
    top: "50%",
    width: 13,
    height: 13,
    background: DC.accentDeep,
    border: `2px solid ${DC.surface}`,
    borderRadius: "50%",
    transform: "translate(-50%,-50%)",
    boxShadow: "0 1px 3px rgba(0,0,0,.5)",
    pointerEvents: "none",
  },
  volInput: {
    position: "absolute",
    inset: "-6px 0",
    width: "100%",
    opacity: 0,
    cursor: "pointer",
    margin: 0,
  },
  volValue: {
    font: `600 11px ${DC.mono}`,
    color: DC.text,
    width: 22,
    textAlign: "right",
    flexShrink: 0,
  },
  dropdown: {
    background: DC.pageBg,
    borderBottom: `1px solid ${DC.border}`,
    maxHeight: 260,
    overflowY: "auto",
    padding: "8px 0",
  },
  dropdownHead: {
    display: "flex",
    alignItems: "center",
    justifyContent: "space-between",
    padding: "0 16px 6px",
  },
  dropdownTitle: { font: `700 11px ${DC.mono}`, letterSpacing: ".08em", color: DC.textMuted },
  dropdownClose: {
    border: "none",
    background: "none",
    color: DC.textMuted,
    cursor: "pointer",
    fontSize: 12,
    padding: 0,
  },
  instrumentSearchWrap: {
    padding: "8px 16px 4px",
  },
  instrumentSearchInput: {
    width: "100%",
    background: DC.pageBg,
    border: `1px solid ${DC.border}`,
    borderRadius: 6,
    padding: "5px 8px",
    fontSize: 12,
    color: DC.text,
  },
  instrumentSearchEmpty: {
    padding: "10px 16px",
    fontSize: 12,
    color: DC.textMuted,
    textAlign: "center",
  },
  instrumentCategory: {
    font: `700 11px ${DC.mono}`,
    letterSpacing: ".08em",
    color: DC.textMuted,
    padding: "8px 16px 3px",
  },
  instrumentOption: {
    display: "block",
    width: "100%",
    textAlign: "left",
    padding: "5px 16px",
    fontSize: 12,
    border: "none",
    background: "none",
    color: DC.text,
    cursor: "pointer",
  },
  instrumentOptionActive: { background: DC.accentSoft, color: DC.accent, fontWeight: 600 },
  noSampleText: { color: DC.danger },
  devRow: { display: "flex", gap: 8, alignItems: "center", fontSize: 11, color: DC.textMuted, fontFamily: DC.mono },
  devSynth: { color: DC.danger, fontWeight: 600 },
  devSampled: { color: DC.textMuted, fontWeight: 600 },
  noSampleLegend: { padding: "6px 16px 0", fontSize: 12, color: DC.danger },
  srOnly: {
    position: "absolute",
    width: 1,
    height: 1,
    overflow: "hidden",
    clip: "rect(0 0 0 0)",
    whiteSpace: "nowrap",
  },
  colorGrid: {
    display: "grid",
    gridTemplateColumns: "repeat(6, 1fr)",
    gap: 6,
    padding: "0 16px",
  },
  colorSwatch: {
    width: "100%",
    aspectRatio: "1",
    borderWidth: 2,
    borderStyle: "solid",
    borderRadius: 5,
    cursor: "pointer",
    padding: 0,
  },
  addBtn: {
    margin: "14px 16px",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    background: "none",
    borderWidth: 1.5,
    borderStyle: "dashed",
    borderColor: "var(--border-strong)",
    color: DC.textMuted,
    borderRadius: 8,
    padding: 10,
    fontWeight: 600,
    fontSize: 13,
    flexShrink: 0,
  },
};
