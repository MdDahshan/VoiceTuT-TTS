import { useEffect, useRef, useState } from "react";
import { ArrowRight, Mic, Pause, Play, Square, Trash2, Upload } from "lucide-react";
import { toReferenceWav } from "../audio";
import { stopPreview, usePreview } from "../hooks";
import type { RefClip } from "../types";

const MAX_REC_SECONDS = 15;

export interface CloneTabProps {
  clip: RefClip | null;
  onClipChange: (c: RefClip | null) => void;
  refText: string;
  onRefTextChange: (t: string) => void;
  onActivateAndOpenStudio: () => void;
  onToast: (kind: "ok" | "error" | "info", msg: string) => void;
}

export function CloneTab({
  clip,
  onClipChange,
  refText,
  onRefTextChange,
  onActivateAndOpenStudio,
  onToast,
}: CloneTabProps) {
  const fileRef = useRef<HTMLInputElement>(null);
  const [dragOver, setDragOver] = useState(false);
  const [recording, setRecording] = useState(false);
  const [recSecs, setRecSecs] = useState(0);
  const recStopRef = useRef<(() => void) | null>(null);
  const [previewId, togglePreview] = usePreview();

  useEffect(() => () => recStopRef.current?.(), []);

  const loadBlob = async (blob: Blob, name: string) => {
    try {
      const { wav, duration, peaks } = await toReferenceWav(blob, MAX_REC_SECONDS);
      if (clip?.url) URL.revokeObjectURL(clip.url);
      const url = URL.createObjectURL(wav);
      onClipChange({ name, wav, url, duration, peaks });
      onToast("ok", `Loaded reference clip (${duration.toFixed(1)}s)`);
    } catch {
      onToast("error", "Could not decode audio file. Please use WAV, MP3, or M4A.");
    }
  };

  const startRecording = async () => {
    if (!navigator.mediaDevices?.getUserMedia) {
      onToast("error", "Microphone recording is not supported in this browser");
      return;
    }
    try {
      stopPreview();
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mr = new MediaRecorder(stream);
      const chunks: BlobPart[] = [];
      mr.ondataavailable = (e) => {
        if (e.data.size > 0) chunks.push(e.data);
      };
      mr.onstop = () => {
        stream.getTracks().forEach((t) => t.stop());
        const blob = new Blob(chunks, { type: mr.mimeType || "audio/webm" });
        void loadBlob(blob, `mic_sample_${new Date().toLocaleTimeString().replace(/:/g, "-")}.wav`);
      };
      mr.start();
      setRecording(true);
      setRecSecs(0);

      const startedAt = Date.now();
      const timer = window.setInterval(() => {
        const s = Math.floor((Date.now() - startedAt) / 1000);
        setRecSecs(s);
        if (s >= MAX_REC_SECONDS) stop();
      }, 250);

      const stop = () => {
        window.clearInterval(timer);
        if (mr.state !== "inactive") mr.stop();
        setRecording(false);
        recStopRef.current = null;
      };
      recStopRef.current = stop;
    } catch {
      onToast("error", "Microphone permission denied or unavailable");
    }
  };

  const isPreviewPlaying = previewId === "clone-tab-preview";

  return (
    <div>
      <div className="studio-subhead">
        <div className="subhead-titles">
          <h1>Zero-Shot Voice Cloning</h1>
          <div className="subhead-meta">
            <span>Clone any voice from 3–15 seconds of clean reference speech</span>
          </div>
        </div>
      </div>

      <div className="bento-grid">
        {/* Left 6 cols: Upload or Record Reference Audio */}
        <section className="bento-card span-6">
          <div className="card-head">
            <div className="card-title">
              <Mic size={15} />
              <span>Reference Audio</span>
            </div>
            {clip && (
              <span className="badge-lime mono">{clip.duration.toFixed(1)}s WAV</span>
            )}
          </div>

          <input
            ref={fileRef}
            type="file"
            accept="audio/*"
            hidden
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) void loadBlob(f, f.name);
              e.target.value = "";
            }}
          />

          <div
            className={`dropzone ${dragOver ? "over" : ""}`}
            onClick={() => !recording && fileRef.current?.click()}
            onDragOver={(e) => {
              e.preventDefault();
              setDragOver(true);
            }}
            onDragLeave={() => setDragOver(false)}
            onDrop={(e) => {
              e.preventDefault();
              setDragOver(false);
              const f = e.dataTransfer.files?.[0];
              if (f) void loadBlob(f, f.name);
            }}
          >
            <Upload size={24} color="var(--lime-light)" style={{ marginBottom: 10 }} />
            <div style={{ fontSize: 14, fontWeight: 600, color: "var(--text-primary)" }}>
              Drop an audio sample here or click to browse
            </div>
            <div style={{ fontSize: 12, color: "var(--text-muted)", marginTop: 4 }}>
              Supports WAV, MP3, M4A, OGG · Automatically trimmed to 15s mono 24 kHz
            </div>
          </div>

          <div className="clone-actions">
            <button
              type="button"
              className="clone-btn clone-btn-primary"
              onClick={() => fileRef.current?.click()}
              disabled={recording}
            >
              <Upload size={15} />
              <span>Choose File</span>
            </button>

            {recording ? (
              <button
                type="button"
                className="clone-btn clone-btn-recording"
                onClick={() => recStopRef.current?.()}
              >
                <Square size={13} fill="currentColor" />
                <span className="mono">Stop ({recSecs}s / {MAX_REC_SECONDS}s)</span>
              </button>
            ) : (
              <button
                type="button"
                className="clone-btn clone-btn-record"
                onClick={() => void startRecording()}
              >
                <Mic size={15} />
                <span>Record Mic</span>
              </button>
            )}
          </div>

          {clip && (
            <div className="clip-preview-box" style={{ marginTop: 14 }}>
              <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 10 }}>
                <div style={{ minWidth: 0 }}>
                  <div style={{ fontWeight: 600, fontSize: 13, color: "var(--text-primary)", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                    {clip.name}
                  </div>
                  <div className="mono" style={{ fontSize: 11, color: "var(--text-muted)" }}>
                    {clip.duration.toFixed(1)}s · 24 kHz Mono WAV
                  </div>
                </div>

                <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                  <button
                    type="button"
                    className="icon-circle-btn"
                    style={{ width: 32, height: 32 }}
                    onClick={() => togglePreview("clone-tab-preview", clip.url)}
                    aria-label="Preview reference clip"
                  >
                    {isPreviewPlaying ? <Pause size={13} /> : <Play size={13} style={{ marginLeft: 1 }} />}
                  </button>
                  <button
                    type="button"
                    className="icon-circle-btn"
                    style={{ width: 32, height: 32 }}
                    onClick={() => {
                      if (isPreviewPlaying) stopPreview();
                      URL.revokeObjectURL(clip.url);
                      onClipChange(null);
                    }}
                    title="Remove reference clip"
                    aria-label="Remove reference clip"
                  >
                    <Trash2 size={13} color="var(--coral)" />
                  </button>
                </div>
              </div>

              {/* Compact static peak preview */}
              <div style={{ display: "flex", alignItems: "center", gap: 2, height: 32 }}>
                {Array.from(clip.peaks.slice(0, 72)).map((p, i) => (
                  <div
                    key={i}
                    style={{
                      flex: 1,
                      height: `${Math.max(14, Math.round(p * 100))}%`,
                      borderRadius: 999,
                      background: "var(--lime)",
                      opacity: 0.78,
                    }}
                  />
                ))}
              </div>
            </div>
          )}
        </section>

        {/* Right 6 cols: Transcript + Activate */}
        <section className="bento-card span-6">
          <div className="card-head">
            <div className="card-title">
              <span>Reference Transcript</span>
              <span className="mono" style={{ fontSize: 11, color: "var(--text-muted)" }}>
                {refText.length > 0 ? `${refText.length} chars` : "Optional"}
              </span>
            </div>
            <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
              {refText.length > 0 && (
                <button
                  type="button"
                  className="subtle-btn"
                  onClick={() => onRefTextChange("")}
                  title="Clear transcript"
                >
                  <Trash2 size={12} />
                  <span>Clear</span>
                </button>
              )}
              <span className="badge-violet">Auto-ASR if blank</span>
            </div>
          </div>

          <textarea
            className="script-textarea"
            dir="rtl"
            style={{ minHeight: 185 }}
            value={refText}
            onChange={(e) => onRefTextChange(e.target.value)}
            placeholder="اكتب الكلام اللي اتقال في الملف الصوتي هنا (اختياري — لو سبته فاضي الموديل هيتعرف عليه تلقائياً)."
          />

          <div
            style={{
              marginTop: 10,
              fontSize: 11.5,
              color: "var(--text-muted)",
              lineHeight: 1.5,
            }}
          >
            Best results: 5–12s of clean speech with minimal background noise.
          </div>

          <div style={{ marginTop: 14 }}>
            <button
              type="button"
              className="clone-btn clone-btn-primary"
              disabled={!clip}
              onClick={onActivateAndOpenStudio}
            >
              <span>Use Cloned Voice in Studio</span>
              <ArrowRight size={15} />
            </button>
          </div>
        </section>
      </div>
    </div>
  );
}
