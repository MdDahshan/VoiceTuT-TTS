import type { Language, Metrics } from "./api";

export type TabId = "studio" | "voices" | "clone" | "history";

export interface SynthParams {
  numStep: number;
  guidance: number;
  speed: number;
  normalize: boolean;
  stream: boolean;
}

export const DEFAULT_PARAMS: SynthParams = {
  numStep: 32,
  guidance: 2.0,
  speed: 1.0,
  normalize: true,
  stream: false,
};

export interface RefClip {
  name: string;
  wav: Blob;
  url: string;
  duration: number;
  peaks: Float32Array;
}

export interface HistoryItem {
  id: number;
  text: string;
  voice: string;
  language: Language;
  duration: number;
  audio: ArrayBuffer;
  metrics: Metrics;
  createdAt: number;
}

export type RunState = "idle" | "busy" | "streaming" | "ready" | "error";
