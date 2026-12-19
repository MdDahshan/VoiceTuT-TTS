import { ArrowUpRight, Download, History, Play, Trash2 } from "lucide-react";
import { formatTime } from "../audio";
import type { HistoryItem } from "../types";

export interface HistoryTabProps {
  history: HistoryItem[];
  currentId: number | null;
  onPlayItem: (item: HistoryItem) => void;
  onLoadInStudio: (item: HistoryItem) => void;
  onDownloadItem: (item: HistoryItem) => void;
  onDeleteItem: (id: number) => void;
  onDownloadAll: () => void;
  onClearAll: () => void;
  onGoToStudio: () => void;
}

export function HistoryTab({
  history,
  currentId,
  onPlayItem,
  onLoadInStudio,
  onDownloadItem,
  onDeleteItem,
  onDownloadAll,
  onClearAll,
  onGoToStudio,
}: HistoryTabProps) {
  return (
    <div>
      <div className="studio-subhead">
        <div className="subhead-titles">
          <h1>Session Recordings</h1>
          <div className="subhead-meta">
            <span>{history.length} synthesized clips in this session</span>
          </div>
        </div>

        {history.length > 0 && (
          <div className="subhead-actions">
            <button
              type="button"
              className="subtle-btn"
              style={{ height: 34, padding: "0 14px" }}
              onClick={onDownloadAll}
            >
              <Download size={13} />
              <span>Download All</span>
            </button>
            <button
              type="button"
              className="subtle-btn"
              style={{ height: 34, padding: "0 14px", color: "var(--coral)" }}
              onClick={onClearAll}
            >
              <Trash2 size={13} />
              <span>Clear All</span>
            </button>
          </div>
        )}
      </div>

      {history.length === 0 ? (
        <div className="bento-card" style={{ alignItems: "center", textAlign: "center", padding: "48px 24px" }}>
          <History size={28} color="var(--text-muted)" style={{ marginBottom: 12 }} />
          <div style={{ fontSize: 16, fontWeight: 600, color: "var(--text-primary)" }}>
            No recordings yet
          </div>
          <div style={{ fontSize: 12.5, color: "var(--text-muted)", marginTop: 6, marginBottom: 18 }}>
            Generated audio clips from this session will appear here for playback and WAV export.
          </div>
          <button type="button" className="cta-violet" onClick={onGoToStudio}>
            <span>Open Studio</span>
            <ArrowUpRight size={14} />
          </button>
        </div>
      ) : (
        <div className="history-list">
          {history.map((item) => {
            const active = item.id === currentId;
            return (
              <div key={item.id} className={`history-row ${active ? "active" : ""}`}>
                <div className="history-main">
                  <button
                    type="button"
                    className="play-circle-btn"
                    style={{ width: 36, height: 36 }}
                    onClick={() => onPlayItem(item)}
                    title="Play recording"
                    aria-label="Play recording"
                  >
                    <Play size={14} style={{ marginLeft: 2 }} />
                  </button>

                  <div style={{ minWidth: 0 }}>
                    <div className="history-text" dir={item.language === "arz" ? "rtl" : "ltr"}>
                      {item.text.length > 140 ? `${item.text.slice(0, 140)}…` : item.text}
                    </div>
                    <div className="history-meta">
                      <span className="badge-violet">{item.voice}</span>
                      <span className="mono">{formatTime(item.duration)}</span>
                      <span className="mono">gen {item.metrics.total.toFixed(2)}s</span>
                      {item.metrics.rtf !== null && (
                        <span className="mono">RTF {item.metrics.rtf.toFixed(2)}x</span>
                      )}
                    </div>
                  </div>
                </div>

                <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                  <button
                    type="button"
                    className="subtle-btn"
                    onClick={() => onLoadInStudio(item)}
                    title="Load script and audio into Studio"
                  >
                    <span>Load</span>
                    <ArrowUpRight size={12} />
                  </button>
                  <button
                    type="button"
                    className="subtle-btn"
                    onClick={() => onDownloadItem(item)}
                    title="Download WAV"
                  >
                    <Download size={12} />
                    <span>WAV</span>
                  </button>
                  <button
                    type="button"
                    className="subtle-btn"
                    onClick={() => onDeleteItem(item.id)}
                    title="Delete clip"
                    aria-label="Delete clip"
                  >
                    <Trash2 size={12} color="var(--coral)" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
