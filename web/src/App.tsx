import { useEffect, useRef, useState } from "react";
import {
  getInfo,
  normalizeText,
  streamSynth,
  synthesize,
  type Info,
  type Language,
  type Metrics,
  type SynthRequest,
  type VoiceMode,
} from "./api";
import { audioContext, concat, decode, encodeWav, engine, mono } from "./audio";
import { CloneTab } from "./components/CloneTab";
import { HistoryTab } from "./components/HistoryTab";
import { StudioTab } from "./components/StudioTab";
import { ToastStack } from "./components/ToastStack";
import { TopBar } from "./components/TopBar";
import { VoicesTab } from "./components/VoicesTab";
import { DEFAULT_SCRIPT, DEFAULT_SPEAKERS, loadParams } from "./defaults";
import { stopPreview, useEngine, useFrame, useToasts } from "./hooks";
import type { HistoryItem, RefClip, RunState, SynthParams, TabId } from "./types";

const FALLBACK_EXAMPLES_ARZ = [
  "النهارده الجو حلو أوي في إسكندرية، يلا نطلع نتمشى شوية على الكورنيش ونشرب قهوة سوا.",
  "عندي meeting بكرة الساعة 3:30، فمحتاجين نجهز ال presentation بدري النهارده.",
  "الموضوع محتاج دراسة وتخطيط، وكل حاجة ماشية أحسن مما إنت مْخَطَّط ومُتَخَيِّل.",
];

const FALLBACK_EXAMPLES_EN = [
  "Good morning! The meeting has been moved to Thursday at 3:30, so please update your calendar.",
  "Our new Egyptian Arabic speech studio supports real-time streaming and zero-shot voice cloning.",
];

export default function App() {
  const { toasts, push } = useToasts();
  const st = useEngine();

  const [info, setInfo] = useState<Info | null>(null);
  const [offline, setOffline] = useState(false);

  const [activeTab, setActiveTab] = useState<TabId>("studio");
  const [text, setText] = useState(DEFAULT_SCRIPT);
  const [normalizedPreview, setNormalizedPreview] = useState<string | null>(null);
  const [language, setLanguage] = useState<Language>("arz");
  const [voiceMode, setVoiceMode] = useState<VoiceMode>("speaker");
  const [speaker, setSpeaker] = useState<string | null>("Mohammed");
  const [clip, setClip] = useState<RefClip | null>(null);
  const [refText, setRefText] = useState("");
  const [params, setParams] = useState<SynthParams>(loadParams);

  const [runState, setRunState] = useState<RunState>("idle");
  const [history, setHistory] = useState<HistoryItem[]>([]);
  const [currentId, setCurrentId] = useState<number | null>(null);
  const [latestMetrics, setLatestMetrics] = useState<Metrics | null>(null);
  const [currentTime, setCurrentTime] = useState(0);

  const exampleIdxRef = useRef(0);
  const streamAbortRef = useRef<AbortController | null>(null);

  useFrame(() => {
    if (st.playing || st.mode === "ready" || st.mode === "streaming") {
      setCurrentTime(engine.currentTime());
    }
  }, st.playing || st.mode === "ready" || st.mode === "streaming");

  // Fetch server info once on mount
  useEffect(() => {
    let dead = false;
    getInfo()
      .then((data) => {
        if (dead) return;
        setInfo(data);
        setOffline(false);
        if (data.speakers?.length) {
          setSpeaker((curr) => curr || data.speakers[0].speaker_id);
        }
      })
      .catch(() => {
        if (dead) return;
        setOffline(true);
      });
    return () => {
      dead = true;
    };
  }, []);

  // Persist user synthesis params
  useEffect(() => {
    try {
      localStorage.setItem("voicetut-params", JSON.stringify(params));
    } catch {
      /* ignore */
    }
  }, [params]);

  // Debounced live normalization preview when online & enabled
  useEffect(() => {
    if (offline || !params.normalize || !text.trim()) {
      setNormalizedPreview(null);
      return;
    }
    let cancelled = false;
    const timer = window.setTimeout(() => {
      normalizeText(text.trim(), language)
        .then((res) => {
          if (!cancelled) setNormalizedPreview(res);
        })
        .catch(() => {
          if (!cancelled) setNormalizedPreview(null);
        });
    }, 450);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [text, language, params.normalize, offline]);

  // Global Space shortcut for play/pause outside inputs
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        e.code === "Space" &&
        target &&
        !["INPUT", "TEXTAREA", "BUTTON"].includes(target.tagName)
      ) {
        const mode = engine.getState().mode;
        if (mode === "ready" || mode === "streaming") {
          e.preventDefault();
          engine.toggle();
        }
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const availableSpeakers = info?.speakers?.length ? info.speakers : DEFAULT_SPEAKERS;
  const currentSpeaker = availableSpeakers.find((s) => s.speaker_id === speaker);
  const maxChars = info?.max_chars || 3000;

  const activeVoiceLabel =
    voiceMode === "clone"
      ? clip?.name || "Cloned Voice"
      : currentSpeaker?.speaker_name || "Mohammed";

  const addHistory = (
    audio: ArrayBuffer,
    metrics: Metrics,
    dur: number,
    voice: string,
    scriptText: string,
    lang: Language,
  ) => {
    const id = Date.now();
    const item: HistoryItem = {
      id,
      text: scriptText,
      voice,
      language: lang,
      duration: dur,
      audio,
      metrics,
      createdAt: id,
    };
    setHistory((prev) => [item, ...prev].slice(0, 50));
    setCurrentId(id);
    setLatestMetrics(metrics);
  };

  const handleStopStream = () => {
    streamAbortRef.current?.abort();
    streamAbortRef.current = null;
    engine.endStream({ cancelled: true });
    setRunState("ready");
    push("info", "Streaming stopped");
  };

  const handleSynthesize = async () => {
    if (runState === "busy" || runState === "streaming") return;
    const trimmed = text.trim();
    if (!trimmed) {
      push("error", "Please enter some text to synthesize");
      return;
    }
    if (trimmed.length > maxChars) {
      push("error", `Text exceeds limit of ${maxChars} characters`);
      return;
    }
    if (voiceMode === "clone" && !clip) {
      push("error", "Upload or record a reference clip first");
      setActiveTab("clone");
      return;
    }

    stopPreview();
    audioContext();

    const voiceLabel = activeVoiceLabel;
    const req: SynthRequest = {
      text: trimmed,
      language,
      voiceMode,
      speaker: voiceMode === "speaker" ? speaker : null,
      refAudio: voiceMode === "clone" && clip ? clip.wav : null,
      refText,
      numStep: params.numStep,
      guidance: params.guidance,
      speed: params.speed,
      normalize: params.normalize,
    };

    if (params.stream) {
      const ac = new AbortController();
      streamAbortRef.current = ac;
      setRunState("streaming");
      engine.beginStream();

      const pcmParts: Float32Array[] = [];
      let sampleRate = info?.sampling_rate || 24000;
      let lastMetrics: Metrics | null = null;

      try {
        for await (const { audio, metrics } of streamSynth(req, ac.signal)) {
          if (ac.signal.aborted) break;
          await engine.pushChunk(audio);
          const decoded = await decode(audio);
          sampleRate = decoded.sampleRate;
          pcmParts.push(mono(decoded));
          lastMetrics = metrics;
          setLatestMetrics(metrics);
        }
        if (!ac.signal.aborted) {
          engine.endStream();
          if (pcmParts.length && lastMetrics) {
            const fullWav = await encodeWav(concat(pcmParts), sampleRate).arrayBuffer();
            addHistory(fullWav, lastMetrics, lastMetrics.audio, voiceLabel, trimmed, language);
            push("ok", `Streamed in ${lastMetrics.total.toFixed(2)}s`);
          }
          setRunState("ready");
        }
      } catch (err) {
        if (!ac.signal.aborted) {
          engine.endStream({ cancelled: true });
          setRunState("error");
          push("error", err instanceof Error ? err.message : "Streaming failed");
        }
      } finally {
        streamAbortRef.current = null;
      }
      return;
    }

    setRunState("busy");
    engine.setLoading();
    try {
      const { audio, metrics } = await synthesize(req);
      await engine.load(audio);
      addHistory(audio, metrics, metrics.audio, voiceLabel, trimmed, language);
      setRunState("ready");
      push("ok", `Generated in ${metrics.total.toFixed(2)}s`);
    } catch (err) {
      engine.reset();
      setRunState("error");
      push("error", err instanceof Error ? err.message : "Synthesis failed");
    }
  };

  const handleLoadExample = () => {
    const pool =
      language === "en"
        ? info?.examples_en?.length
          ? info.examples_en
          : FALLBACK_EXAMPLES_EN
        : info?.examples?.length
          ? info.examples
          : FALLBACK_EXAMPLES_ARZ;
    const next = pool[exampleIdxRef.current % pool.length];
    exampleIdxRef.current += 1;
    setText(next);
  };

  const downloadWav = (buf: ArrayBuffer, filename: string) => {
    const blob = new Blob([buf], { type: "audio/wav" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleDownloadLatest = () => {
    const latest = history.find((h) => h.id === currentId) || history[0];
    if (!latest) return;
    downloadWav(latest.audio, `voicetut_${latest.voice.toLowerCase()}_${latest.id}.wav`);
    push("ok", "Downloaded WAV");
  };

  const handlePlayHistoryItem = async (item: HistoryItem) => {
    setCurrentId(item.id);
    setLatestMetrics(item.metrics);
    setRunState("ready");
    await engine.load(item.audio);
  };

  const handleLoadHistoryInStudio = async (item: HistoryItem) => {
    setText(item.text);
    setLanguage(item.language);
    setCurrentId(item.id);
    setLatestMetrics(item.metrics);
    setRunState("ready");
    await engine.load(item.audio, { autoplay: false });
    setActiveTab("studio");
  };

  const handleDownloadAll = () => {
    history.forEach((item, i) => {
      downloadWav(item.audio, `voicetut_${i + 1}_${item.voice.toLowerCase()}.wav`);
    });
    push("ok", `Exported ${history.length} WAV files`);
  };

  const hasAudio = st.mode === "ready" || st.mode === "streaming";

  return (
    <div className="studio-viewport">
      <div className="studio-shell">
        <TopBar
          activeTab={activeTab}
          onSelectTab={setActiveTab}
          info={info}
          offline={offline}
          language={language}
          onChangeLanguage={setLanguage}
          speakersCount={availableSpeakers.length}
          historyCount={history.length}
          hasCloneClip={Boolean(clip)}
        />

        {activeTab === "studio" && (
          <StudioTab
            text={text}
            onTextChange={setText}
            normalizedPreview={normalizedPreview}
            language={language}
            voiceMode={voiceMode}
            onVoiceMode={setVoiceMode}
            speaker={speaker}
            onSelectSpeaker={setSpeaker}
            speakers={availableSpeakers}
            clip={clip}
            params={params}
            onChangeParams={setParams}
            runState={runState}
            onSynthesize={() => void handleSynthesize()}
            onStopStream={handleStopStream}
            isPlaying={st.playing}
            onTogglePlay={() => engine.toggle()}
            currentTime={currentTime}
            duration={st.duration || 0}
            maxChars={maxChars}
            hasAudio={hasAudio}
            onDownload={handleDownloadLatest}
            onLoadExample={handleLoadExample}
            onNavigate={setActiveTab}
            latestMetrics={latestMetrics}
          />
        )}

        {activeTab === "voices" && (
          <VoicesTab
            speakers={availableSpeakers}
            selectedSpeaker={speaker}
            isSpeakerMode={voiceMode === "speaker"}
            onSelectSpeaker={(id) => {
              setSpeaker(id);
              setVoiceMode("speaker");
            }}
            onUseInStudio={(id) => {
              setSpeaker(id);
              setVoiceMode("speaker");
              setActiveTab("studio");
            }}
          />
        )}

        {activeTab === "clone" && (
          <CloneTab
            clip={clip}
            onClipChange={setClip}
            refText={refText}
            onRefTextChange={setRefText}
            onActivateAndOpenStudio={() => {
              setVoiceMode("clone");
              setActiveTab("studio");
              push("info", `Active voice set to ${clip?.name || "Cloned Voice"}`);
            }}
            onToast={push}
          />
        )}

        {activeTab === "history" && (
          <HistoryTab
            history={history}
            currentId={currentId}
            onPlayItem={(item) => void handlePlayHistoryItem(item)}
            onLoadInStudio={(item) => void handleLoadHistoryInStudio(item)}
            onDownloadItem={(item) => {
              downloadWav(item.audio, `voicetut_${item.voice.toLowerCase()}_${item.id}.wav`);
              push("ok", "Downloaded WAV");
            }}
            onDeleteItem={(id) => {
              setHistory((prev) => prev.filter((x) => x.id !== id));
            }}
            onDownloadAll={handleDownloadAll}
            onClearAll={() => {
              setHistory([]);
              setCurrentId(null);
              push("info", "Session history cleared");
            }}
            onGoToStudio={() => setActiveTab("studio")}
          />
        )}
      </div>

      <ToastStack toasts={toasts} />
    </div>
  );
}
