import { AudioWaveform, Github, History, Mic, Users } from "lucide-react";
import type { Info, Language } from "../api";
import type { TabId } from "../types";

export interface TopBarProps {
  activeTab: TabId;
  onSelectTab: (tab: TabId) => void;
  info: Info | null;
  offline: boolean;
  language: Language;
  onChangeLanguage: (lang: Language) => void;
  speakersCount: number;
  historyCount: number;
  hasCloneClip: boolean;
}

export function TopBar({
  activeTab,
  onSelectTab,
  info,
  offline,
  language,
  onChangeLanguage,
  speakersCount,
  historyCount,
  hasCloneClip,
}: TopBarProps) {
  const statusClass = offline ? "off" : !info || info.mock ? "warn" : "";
  const statusText = offline
    ? "Offline"
    : !info
      ? "Connecting"
      : info.mock
        ? "Mock Preview"
        : info.device.toUpperCase();

  return (
    <header className="topbar">
      <div className="topbar-left">
        <div className="brand-mark">
          <span className="brand-dot">V</span>
          <span>VoiceTuT</span>
        </div>
        <div className="status-pill" title="Backend inference status">
          <span className={`status-led ${statusClass}`} />
          <span className="mono">{statusText}</span>
        </div>
      </div>

      <nav className="nav-capsule" aria-label="Primary sections">
        <button
          type="button"
          className={`nav-pill-btn ${activeTab === "studio" ? "active" : ""}`}
          onClick={() => onSelectTab("studio")}
        >
          <AudioWaveform size={15} />
          <span>Studio</span>
        </button>
        <button
          type="button"
          className={`nav-pill-btn ${activeTab === "voices" ? "active" : ""}`}
          onClick={() => onSelectTab("voices")}
        >
          <Users size={15} />
          <span>Voices</span>
          <span className="nav-count">{speakersCount}</span>
        </button>
        <button
          type="button"
          className={`nav-pill-btn ${activeTab === "clone" ? "active" : ""}`}
          onClick={() => onSelectTab("clone")}
        >
          <Mic size={15} />
          <span>Voice Clone</span>
          {hasCloneClip && <span className="nav-clone-dot" title="Reference clip loaded" />}
        </button>
        <button
          type="button"
          className={`nav-pill-btn ${activeTab === "history" ? "active" : ""}`}
          onClick={() => onSelectTab("history")}
        >
          <History size={15} />
          <span>History</span>
          {historyCount > 0 && <span className="nav-count">{historyCount}</span>}
        </button>
      </nav>

      <div className="topbar-right">
        <div className="lang-switch" role="group" aria-label="Synthesis language">
          <button
            type="button"
            className={`lang-btn ar-text ${language === "arz" ? "active" : ""}`}
            onClick={() => onChangeLanguage("arz")}
          >
            ARZ مصري
          </button>
          <button
            type="button"
            className={`lang-btn ${language === "en" ? "active" : ""}`}
            onClick={() => onChangeLanguage("en")}
          >
            EN
          </button>
        </div>
        <a
          className="icon-circle-btn"
          href="https://github.com/MdDahshan/VoiceTuT-TTS"
          target="_blank"
          rel="noopener noreferrer"
          title="MdDahshan/VoiceTuT-TTS on GitHub"
          aria-label="GitHub repository"
        >
          <Github size={16} />
        </a>
      </div>
    </header>
  );
}
