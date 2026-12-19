import { useState } from "react";
import { ArrowUpRight, Check, Pause, Play, Search, X } from "lucide-react";
import { assetUrl, type Speaker } from "../api";
import { usePreview } from "../hooks";

export interface VoicesTabProps {
  speakers: Speaker[];
  selectedSpeaker: string | null;
  isSpeakerMode: boolean;
  onSelectSpeaker: (id: string) => void;
  onUseInStudio: (id: string) => void;
}

export function VoicesTab({
  speakers,
  selectedSpeaker,
  isSpeakerMode,
  onSelectSpeaker,
  onUseInStudio,
}: VoicesTabProps) {
  const [query, setQuery] = useState("");
  const [gender, setGender] = useState<"all" | "male" | "female">("all");
  const [previewId, togglePreview] = usePreview();

  const filtered = speakers.filter((s) => {
    if (gender !== "all" && s.gender !== gender) return false;
    const q = query.trim().toLowerCase();
    if (!q) return true;
    return (
      s.speaker_name.toLowerCase().includes(q) ||
      s.arabic_name.includes(q) ||
      s.tags.some((t) => t.toLowerCase().includes(q))
    );
  });

  return (
    <div>
      <div className="studio-subhead">
        <div className="subhead-titles">
          <h1>Egyptian Voice Library</h1>
          <div className="subhead-meta">
            <span>{speakers.length} built-in native Egyptian speakers</span>
            <span>·</span>
            <span>Click any voice to select or audition</span>
          </div>
        </div>
      </div>

      <div className="gallery-toolbar">
        <div className="search-box">
          <Search size={15} color="var(--text-muted)" />
          <input
            type="text"
            placeholder="Search by English or Arabic name..."
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery("")}
              style={{ border: "none", background: "transparent", color: "var(--text-muted)", cursor: "pointer", padding: 0 }}
              aria-label="Clear search"
            >
              <X size={14} />
            </button>
          )}
        </div>

        <div className="nav-capsule" role="group" aria-label="Filter by gender">
          {(["all", "male", "female"] as const).map((g) => (
            <button
              key={g}
              type="button"
              className={`nav-pill-btn ${gender === g ? "active" : ""}`}
              style={{ height: 30, padding: "0 14px" }}
              onClick={() => setGender(g)}
            >
              {g === "all" ? "All" : g === "male" ? "Male" : "Female"}
            </button>
          ))}
        </div>
      </div>

      <div className="voices-grid">
        {filtered.map((s) => {
          const active = isSpeakerMode && selectedSpeaker === s.speaker_id;
          const auditioning = previewId === s.speaker_id;
          return (
            <div
              key={s.speaker_id}
              className={`voice-card ${active ? "active" : ""}`}
              onClick={() => onSelectSpeaker(s.speaker_id)}
              role="button"
              tabIndex={0}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") {
                  e.preventDefault();
                  onSelectSpeaker(s.speaker_id);
                }
              }}
            >
              <div className="voice-card-top">
                <div className="voice-card-id">
                  <div className="voice-avatar">{s.speaker_name.charAt(0)}</div>
                  <div>
                    <div style={{ fontWeight: 600, fontSize: 14, color: "var(--text-primary)" }}>
                      {s.speaker_name}
                    </div>
                    <div className="ar-text" style={{ fontSize: 12, color: "var(--text-muted)" }}>
                      {s.arabic_name} · {s.gender === "female" ? "Female" : "Male"}
                    </div>
                  </div>
                </div>

                <button
                  type="button"
                  className="icon-circle-btn"
                  style={{ width: 32, height: 32 }}
                  onClick={(e) => {
                    e.stopPropagation();
                    togglePreview(s.speaker_id, assetUrl(s.audio_url));
                  }}
                  title={`Preview ${s.speaker_name}`}
                  aria-label={`Preview ${s.speaker_name}`}
                >
                  {auditioning ? <Pause size={13} /> : <Play size={13} style={{ marginLeft: 1 }} />}
                </button>
              </div>

              <div className="voice-tags">
                {s.tags.map((t) => (
                  <span key={t} className="voice-tag ar-text">
                    {t}
                  </span>
                ))}
                <div style={{ flex: 1 }} />
                {active ? (
                  <span className="badge-violet">
                    <Check size={11} />
                    <span>Active</span>
                  </span>
                ) : (
                  <button
                    type="button"
                    className="subtle-btn"
                    onClick={(e) => {
                      e.stopPropagation();
                      onUseInStudio(s.speaker_id);
                    }}
                  >
                    <span>Use</span>
                    <ArrowUpRight size={12} />
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
