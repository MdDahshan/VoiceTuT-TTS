import { useRef } from "react";
import {
  Activity,
  ArrowUpRight,
  Download,
  Loader2,
  Mic,
  Pause,
  Play,
  Radio,
  RotateCcw,
  SlidersHorizontal,
  Sparkles,
  Square,
  Trash2,
  Volume2,
  Wand2,
} from "lucide-react";
import { assetUrl, type Language, type Metrics, type Speaker, type VoiceMode } from "../api";
import { formatTime } from "../audio";
import { DIACRITICS_RE, MARKS } from "../data";
import { usePreview } from "../hooks";
import { DEFAULT_PARAMS, type RefClip, type RunState, type SynthParams, type TabId } from "../types";
import { WaveformCanvas } from "./WaveformCanvas";

export interface StudioTabProps {
  text: string;
  onTextChange: (t: string) => void;
  normalizedPreview: string | null;
  language: Language;
  voiceMode: VoiceMode;
  onVoiceMode: (m: VoiceMode) => void;
  speaker: string | null;
  onSelectSpeaker: (id: string) => void;
  speakers: Speaker[];
  clip: RefClip | null;
  params: SynthParams;
  onChangeParams: (p: SynthParams) => void;
  runState: RunState;
  onSynthesize: () => void;
  onStopStream: () => void;
  isPlaying: boolean;
  onTogglePlay: () => void;
  currentTime: number;
  duration: number;
  maxChars: number;
  hasAudio: boolean;
  onDownload: () => void;
  onLoadExample: () => void;
  onNavigate: (tab: TabId) => void;
  latestMetrics: Metrics | null;
}

const FAVORITE_VOICES = ["Mohammed", "Yasmin", "Ahmed", "Mariam", "Karim"];

export function StudioTab({
  text,
  onTextChange,
  normalizedPreview,
  language,
  voiceMode,
  onVoiceMode,
  speaker,
  onSelectSpeaker,
  speakers,
  clip,
  params,
  onChangeParams,
  runState,
  onSynthesize,
  onStopStream,
  isPlaying,
  onTogglePlay,
  currentTime,
  duration,
  maxChars,
  hasAudio,
  onDownload,
  onLoadExample,
  onNavigate,
  latestMetrics,
}: StudioTabProps) {
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const [previewId, togglePreview] = usePreview();

  const busy = runState === "busy" || runState === "streaming";
  const currentSpeaker = speakers.find((s) => s.speaker_id === speaker) || speakers[0];

  const heroTitle =
    voiceMode === "clone"
      ? clip?.name || "No Reference Clip"
      : currentSpeaker?.speaker_name || "Mohammed";

  const heroSub =
    voiceMode === "clone"
      ? clip
        ? `Custom voice · ${clip.duration.toFixed(1)}s reference`
        : "Upload or record a reference sample"
      : `${currentSpeaker?.arabic_name || "محمد"} · ${currentSpeaker?.gender === "female" ? "Female" : "Male"} Egyptian`;

  const insertMark = (markChar: string) => {
    const el = textareaRef.current;
    if (!el) {
      onTextChange(text + markChar);
      return;
    }
    const start = el.selectionStart ?? text.length;
    const end = el.selectionEnd ?? text.length;
    const next = text.slice(0, start) + markChar + text.slice(end);
    onTextChange(next);
    requestAnimationFrame(() => {
      el.focus();
      const pos = start + markChar.length;
      el.setSelectionRange(pos, pos);
    });
  };

  const stripMarks = () => {
    onTextChange(text.replace(DIACRITICS_RE, ""));
  };

  const handleAudition = () => {
    if (voiceMode === "clone") {
      if (clip) togglePreview("clone-preview", clip.url);
      else onNavigate("clone");
      return;
    }
    if (currentSpeaker) {
      togglePreview(currentSpeaker.speaker_id, assetUrl(currentSpeaker.audio_url));
    }
  };

  const isAuditioning =
    voiceMode === "clone" ? previewId === "clone-preview" : previewId === currentSpeaker?.speaker_id;

  // Radial Segmented Arc Gauge calculation (18 crisp ticks across 220deg arc)
  const totalSegments = 18;
  const rtf = latestMetrics?.rtf ?? null;
  const gaugeRatio = rtf !== null ? Math.max(0.12, Math.min(1, 1.35 - rtf * 0.5)) : params.numStep / 64;
  const activeSegments = Math.max(1, Math.round(gaugeRatio * totalSegments));

  return (
    <div>
      {/* Sub-header Action Row */}
      <div className="studio-subhead">
        <div className="subhead-titles">
          <h1>Egyptian Arabic Speech Studio</h1>
          <div className="subhead-meta">
            <span>{heroTitle}</span>
            <span>·</span>
            <span className="mono">24 kHz</span>
            <span>·</span>
            <span>{language === "arz" ? "Egyptian Colloquial" : "English"}</span>
          </div>
        </div>

        <div className="subhead-actions">
          <div className="mode-switch" role="group" aria-label="Generation mode">
            <button
              type="button"
              className={`mode-btn ${!params.stream ? "active" : ""}`}
              onClick={() => onChangeParams({ ...params, stream: false })}
              title="Generate complete WAV clip"
            >
              <Sparkles size={13} />
              <span>One-Shot</span>
            </button>
            <button
              type="button"
              className={`mode-btn ${params.stream ? "active" : ""}`}
              onClick={() => onChangeParams({ ...params, stream: true })}
              title="Stream sentence-by-sentence as audio generates"
            >
              <Radio size={13} />
              <span>Stream</span>
            </button>
          </div>

          {runState === "streaming" ? (
            <button type="button" className="cta-coral" onClick={onStopStream}>
              <Square size={14} fill="currentColor" />
              <span>Stop Stream</span>
            </button>
          ) : (
            <button
              type="button"
              className="cta-violet"
              onClick={onSynthesize}
              disabled={busy || !text.trim()}
              title="Synthesize speech (Ctrl + Enter)"
            >
              {runState === "busy" ? (
                <>
                  <Loader2 size={15} className="spin" />
                  <span>Synthesizing…</span>
                </>
              ) : (
                <>
                  <Wand2 size={15} />
                  <span>Synthesize</span>
                  <span className="kbd-hint">Ctrl+↵</span>
                </>
              )}
            </button>
          )}
        </div>
      </div>

      {/* 12-Column Bento Grid */}
      <div className="bento-grid">
        {/* ROW 1 LEFT (8 cols): Script Composer Card */}
        <section className="bento-card span-8">
          <div className="card-head">
            <div className="card-title">
              <span>Script</span>
              <span className="mono" style={{ fontSize: 11, color: "var(--text-muted)" }}>
                {text.length} / {maxChars}
              </span>
            </div>

            <div className="composer-tools">
              <div className="harakat-bar" title="Insert Arabic diacritics to guide pronunciation">
                <span className="harakat-label ar-text">تشكيل</span>
                {MARKS.map((m) => (
                  <button
                    key={m.char}
                    type="button"
                    className="harakat-btn"
                    onClick={() => insertMark(m.char)}
                    title={m.name}
                  >
                    {`\u25CC${m.char}`}
                  </button>
                ))}
                <button
                  type="button"
                  className="harakat-strip-btn"
                  onClick={stripMarks}
                  title="Remove all diacritics"
                >
                  Strip
                </button>
              </div>

              <button type="button" className="subtle-btn" onClick={onLoadExample}>
                <Sparkles size={12} />
                <span>Example</span>
              </button>
              <button
                type="button"
                className="subtle-btn"
                onClick={() => onTextChange("")}
                disabled={!text.length}
                title="Clear script"
              >
                <Trash2 size={12} />
              </button>
            </div>
          </div>

          <textarea
            ref={textareaRef}
            className="script-textarea"
            dir={language === "arz" ? "rtl" : "ltr"}
            value={text}
            maxLength={maxChars}
            onChange={(e) => onTextChange(e.target.value)}
            onKeyDown={(e) => {
              if ((e.ctrlKey || e.metaKey) && e.key === "Enter") {
                e.preventDefault();
                if (!busy && text.trim()) onSynthesize();
              }
            }}
            placeholder={
              language === "arz"
                ? "اكتب النص المصري أو الإنجليزي هنا... (Ctrl + Enter للتشغيل)"
                : "Write your English or mixed script here... (Ctrl + Enter to synthesize)"
            }
          />

          {params.normalize && normalizedPreview && normalizedPreview.trim() !== text.trim() && (
            <div className="norm-preview">
              <span className="norm-preview-label">Spoken Normalized Preview</span>
              <span className="norm-preview-text" dir={language === "arz" ? "rtl" : "ltr"}>
                {normalizedPreview}
              </span>
            </div>
          )}
        </section>

        {/* ROW 1 RIGHT (4 cols): Voice Hero + Parameters */}
        <div className="bento-stack span-4">
          {/* Active Voice Gradient Hero Card */}
          <section className="voice-hero-card">
            <div className="voice-hero-top">
              <span className="hero-badge">
                {voiceMode === "clone" ? <Mic size={12} /> : <Volume2 size={12} />}
                <span>{voiceMode === "clone" ? "Zero-Shot Clone" : "Built-in Speaker"}</span>
              </span>
              <button
                type="button"
                className="hero-link-btn"
                onClick={() => onNavigate(voiceMode === "clone" ? "clone" : "voices")}
              >
                <span>{voiceMode === "clone" ? "Manage Clip" : "All 19 Voices"}</span>
                <ArrowUpRight size={12} />
              </button>
            </div>

            <div className="voice-hero-main">
              <div style={{ minWidth: 0 }}>
                <div className="voice-hero-name">{heroTitle}</div>
                <div className="voice-hero-sub">{heroSub}</div>
              </div>
              <button
                type="button"
                className="hero-play-btn"
                onClick={handleAudition}
                title={voiceMode === "clone" ? "Preview reference clip" : "Preview speaker voice"}
                aria-label="Preview active voice"
              >
                {isAuditioning ? <Pause size={16} /> : <Play size={16} style={{ marginLeft: 2 }} />}
              </button>
            </div>

            <div className="quick-voices-strip">
              {FAVORITE_VOICES.map((id) => {
                const active = voiceMode === "speaker" && speaker === id;
                return (
                  <button
                    key={id}
                    type="button"
                    className={`quick-voice-chip ${active ? "active" : ""}`}
                    onClick={() => {
                      onVoiceMode("speaker");
                      onSelectSpeaker(id);
                    }}
                  >
                    {id}
                  </button>
                );
              })}
            </div>
          </section>

          {/* Real Parameters Card */}
          <section className="bento-card">
            <div className="card-head">
              <div className="card-title">
                <SlidersHorizontal size={15} />
                <span>Parameters</span>
              </div>
              <button
                type="button"
                className="subtle-btn"
                onClick={() => onChangeParams(DEFAULT_PARAMS)}
                title="Reset to defaults"
              >
                <RotateCcw size={12} />
                <span>Reset</span>
              </button>
            </div>

            <div className="param-list">
              {[
                {
                  label: "Speed",
                  min: 0.5,
                  max: 2.0,
                  step: 0.05,
                  value: params.speed,
                  display: `${params.speed.toFixed(2)}x`,
                  onChange: (v: number) => onChangeParams({ ...params, speed: v }),
                },
                {
                  label: "Quality Steps",
                  min: 8,
                  max: 64,
                  step: 2,
                  value: params.numStep,
                  display: `${params.numStep}`,
                  onChange: (v: number) => onChangeParams({ ...params, numStep: Math.round(v) }),
                },
                {
                  label: "Guidance Scale",
                  min: 0.0,
                  max: 6.0,
                  step: 0.1,
                  value: params.guidance,
                  display: params.guidance.toFixed(1),
                  onChange: (v: number) => onChangeParams({ ...params, guidance: v }),
                },
              ].map((s) => {
                const pct = Math.max(0, Math.min(100, ((s.value - s.min) / (s.max - s.min)) * 100));
                return (
                  <div key={s.label} className="capsule-slider">
                    <div className="capsule-slider-fill" style={{ width: `${pct}%` }} />
                    <div className="capsule-slider-content">
                      <span className="capsule-slider-label">{s.label}</span>
                      <span className="capsule-slider-val">{s.display}</span>
                    </div>
                    <input
                      type="range"
                      className="capsule-slider-input"
                      min={s.min}
                      max={s.max}
                      step={s.step}
                      value={s.value}
                      aria-label={s.label}
                      onChange={(e) => s.onChange(parseFloat(e.target.value))}
                    />
                  </div>
                );
              })}

              <div className="toggle-row">
                <div>
                  <div className="param-label" style={{ fontSize: 12.5 }}>
                    Egyptian Normalization
                  </div>
                  <div style={{ fontSize: 11, color: "var(--text-muted)" }}>
                    Numbers, dates, times & phone groups
                  </div>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={params.normalize}
                  className={`toggle-pill ${params.normalize ? "on" : ""}`}
                  onClick={() => onChangeParams({ ...params, normalize: !params.normalize })}
                  aria-label="Toggle Egyptian text normalization"
                >
                  <span className="toggle-knob" />
                </button>
              </div>
            </div>
          </section>
        </div>

        {/* ROW 2 LEFT (8 cols): Live Audio Stage Card */}
        <section className="bento-card span-8">
          <div className="card-head">
            <div className="card-title">
              <Activity size={15} />
              <span>Output Audio</span>
              {runState === "streaming" && <span className="badge-violet">Streaming</span>}
              {runState === "ready" && hasAudio && <span className="badge-lime">Ready</span>}
            </div>
            <span className="mono" style={{ fontSize: 11.5, color: "var(--text-muted)" }}>
              {hasAudio ? `${heroTitle} · 24 kHz WAV` : "No clip generated yet"}
            </span>
          </div>

          <WaveformCanvas busy={busy} />

          <div className="transport-bar">
            <div className="transport-left">
              <button
                type="button"
                className="play-circle-btn"
                onClick={onTogglePlay}
                disabled={!hasAudio && runState !== "streaming"}
                title="Play / Pause (Space)"
                aria-label="Play or pause audio"
              >
                {isPlaying ? <Pause size={17} /> : <Play size={17} style={{ marginLeft: 2 }} />}
              </button>
              <div className="time-readout">
                {formatTime(currentTime)} / {formatTime(duration)}
              </div>
            </div>

            <button
              type="button"
              className="subtle-btn"
              onClick={onDownload}
              disabled={!hasAudio}
              style={{ height: 34, padding: "0 14px" }}
            >
              <Download size={14} />
              <span>Download WAV</span>
            </button>
          </div>
        </section>

        {/* ROW 2 RIGHT (4 cols): Segmented Radial Telemetry Gauge */}
        <section className="bento-card span-4">
          <div className="card-head">
            <div className="card-title">
              <span>Synthesis Telemetry</span>
            </div>
            {rtf !== null && rtf < 1.0 && <span className="badge-lime">Real-time</span>}
          </div>

          <div className="gauge-wrap">
            <svg viewBox="0 0 220 128" width="210" height="122" aria-hidden="true">
              {Array.from({ length: totalSegments }).map((_, idx) => {
                const startDeg = -195;
                const endDeg = 15;
                const angle =
                  ((startDeg + (idx / (totalSegments - 1)) * (endDeg - startDeg)) * Math.PI) / 180;
                const rIn = 64;
                const rOut = 92;
                const cx = 110;
                const cy = 108;
                const x1 = cx + Math.cos(angle) * rIn;
                const y1 = cy + Math.sin(angle) * rIn;
                const x2 = cx + Math.cos(angle) * rOut;
                const y2 = cy + Math.sin(angle) * rOut;
                const lit = idx < activeSegments;
                const color = lit
                  ? idx === activeSegments - 1
                    ? "#FFFFFF"
                    : idx > totalSegments * 0.55
                      ? "#A1A1AA"
                      : "#E4E4E7"
                  : "rgba(255, 255, 255, 0.12)";
                return (
                  <line
                    key={idx}
                    x1={x1}
                    y1={y1}
                    x2={x2}
                    y2={y2}
                    stroke={color}
                    strokeWidth={8.5}
                    strokeLinecap="round"
                  />
                );
              })}
            </svg>
            <div className="gauge-center">
              <div className="gauge-value">
                {rtf !== null ? `${rtf.toFixed(2)}x` : `${params.numStep}`}
              </div>
              <div className="gauge-label">
                {rtf !== null ? "Real-Time Factor" : "Diffusion Steps"}
              </div>
            </div>
          </div>

          <div className="telemetry-row">
            <div className="telemetry-cell">
              <span className="telemetry-k">Audio</span>
              <span className="telemetry-v">
                {latestMetrics ? `${latestMetrics.audio.toFixed(1)}s` : "—"}
              </span>
            </div>
            <div className="telemetry-cell">
              <span className="telemetry-k">Gen Time</span>
              <span className="telemetry-v">
                {latestMetrics ? `${latestMetrics.total.toFixed(2)}s` : "—"}
              </span>
            </div>
            <div className="telemetry-cell">
              <span className="telemetry-k">
                {latestMetrics?.vram_gb ? "VRAM" : "TTFA"}
              </span>
              <span className="telemetry-v">
                {latestMetrics?.vram_gb
                  ? `${latestMetrics.vram_gb.toFixed(1)}G`
                  : latestMetrics?.ttfa
                    ? `${latestMetrics.ttfa.toFixed(2)}s`
                    : "—"}
              </span>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
