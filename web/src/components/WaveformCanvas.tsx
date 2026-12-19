import { useRef } from "react";
import { engine } from "../audio";
import { useEngine, useFrame } from "../hooks";

export interface WaveformCanvasProps {
  busy: boolean;
}

function drawHatchPattern(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
  strokeColor: string,
  dpr: number,
) {
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
  ctx.clip();
  ctx.strokeStyle = strokeColor;
  ctx.lineWidth = 1.15 * dpr;
  const step = 6 * dpr;
  for (let d = -h; d < w + h; d += step) {
    ctx.beginPath();
    ctx.moveTo(x + d, y + h);
    ctx.lineTo(x + d + h, y);
    ctx.stroke();
  }
  ctx.restore();
}

export function WaveformCanvas({ busy }: WaveformCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const st = useEngine();

  useFrame((now) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const rect = canvas.getBoundingClientRect();
    const w = Math.max(1, Math.floor(rect.width * dpr));
    const h = Math.max(1, Math.floor(rect.height * dpr));
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
    }

    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.clearRect(0, 0, w, h);

    const padX = 10 * dpr;
    const topPad = 18 * dpr;
    const botPad = 6 * dpr;
    const maxBarH = Math.max(20, h - topPad - botPad);
    const usableW = Math.max(1, w - padX * 2);
    const bars = 26;
    const slotW = usableW / bars;
    const barW = Math.max(8 * dpr, slotW * 0.68);
    const radius = Math.min(barW * 0.32, 10 * dpr);

    const peaks = engine.peaks;
    const prog = engine.progress();
    const level = engine.level();
    const activeIdx =
      st.mode === "ready" || st.mode === "streaming"
        ? Math.min(bars - 1, Math.floor(prog * bars))
        : -1;

    for (let i = 0; i < bars; i++) {
      const x = padX + i * slotW + (slotW - barW) / 2;
      let amp = 0.22;

      if (busy && st.mode !== "streaming") {
        const t = now * 0.004;
        const env = 0.4 + 0.6 * Math.sin((i / (bars - 1)) * Math.PI);
        amp = (0.18 + 0.72 * (0.5 + 0.5 * Math.sin(t + i * 0.45))) * env;
      } else if (!peaks.length || st.mode === "empty") {
        // Decorative calm silhouette echoing reference frosted bars
        const seed = [
          0.32, 0.56, 0.38, 0.74, 0.62, 0.48, 0.26, 0.68, 0.85, 0.54, 0.42, 0.76,
          0.6, 0.35, 0.7, 0.82, 0.46, 0.58, 0.34, 0.64, 0.48, 0.3, 0.52, 0.38, 0.24, 0.18,
        ];
        amp = seed[i % seed.length] * 0.55;
      } else {
        const pIdx = Math.min(peaks.length - 1, Math.floor((i / bars) * peaks.length));
        const boost = i === activeIdx && st.playing ? 1 + level * 0.18 : 1;
        amp = Math.max(0.12, Math.min(1, peaks[pIdx] * boost));
      }

      const bh = amp * maxBarH;
      const y = h - botPad - bh;
      const isPeakHighlight = i === activeIdx;
      const isPlayed = activeIdx >= 0 && i < activeIdx;

      if (isPeakHighlight) {
        // Warm amber / orange highlighted bar (exact match to reference!)
        const grad = ctx.createLinearGradient(0, y, 0, y + bh);
        grad.addColorStop(0, "rgba(254, 240, 138, 0.96)");
        grad.addColorStop(0.55, "rgba(251, 146, 60, 0.9)");
        grad.addColorStop(1, "rgba(234, 88, 12, 0.45)");
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.roundRect(x, y, barW, bh, radius);
        ctx.fill();

        ctx.strokeStyle = "rgba(254, 240, 138, 0.75)";
        ctx.lineWidth = 1.2 * dpr;
        ctx.stroke();

        // Diagonal hatched inner core
        const hatchH = bh * 0.55;
        drawHatchPattern(
          ctx,
          x + 2 * dpr,
          y + bh - hatchH,
          barW - 4 * dpr,
          hatchH - 2 * dpr,
          radius * 0.75,
          "rgba(255, 255, 255, 0.42)",
          dpr,
        );

        // Glowing floating amber dot above bar
        const dotX = x + barW / 2;
        const dotY = Math.max(7 * dpr, y - 9 * dpr);
        const halo = ctx.createRadialGradient(dotX, dotY, 1 * dpr, dotX, dotY, 7 * dpr);
        halo.addColorStop(0, "rgba(255, 255, 255, 1)");
        halo.addColorStop(0.45, "rgba(251, 146, 60, 0.9)");
        halo.addColorStop(1, "rgba(251, 146, 60, 0)");
        ctx.fillStyle = halo;
        ctx.beginPath();
        ctx.arc(dotX, dotY, 7 * dpr, 0, Math.PI * 2);
        ctx.fill();
      } else {
        // Lime / mint-green frosted glass bars
        const alphaTop = isPlayed || busy ? 0.9 : st.mode === "empty" ? 0.28 : 0.42;
        const alphaBot = isPlayed || busy ? 0.25 : st.mode === "empty" ? 0.06 : 0.1;
        const grad = ctx.createLinearGradient(0, y, 0, y + bh);
        grad.addColorStop(0, `rgba(217, 249, 157, ${alphaTop})`);
        grad.addColorStop(0.5, `rgba(74, 222, 128, ${alphaTop * 0.85})`);
        grad.addColorStop(1, `rgba(21, 128, 61, ${alphaBot})`);
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.roundRect(x, y, barW, bh, radius);
        ctx.fill();

        ctx.strokeStyle = isPlayed || busy
          ? "rgba(190, 242, 100, 0.45)"
          : "rgba(134, 239, 172, 0.16)";
        ctx.lineWidth = 1 * dpr;
        ctx.stroke();

        // Diagonal hatched lower texture
        const hatchH = bh * 0.58;
        if (hatchH > 8 * dpr) {
          drawHatchPattern(
            ctx,
            x + 2 * dpr,
            y + bh - hatchH,
            barW - 4 * dpr,
            hatchH - 2 * dpr,
            radius * 0.75,
            isPlayed || busy
              ? "rgba(255, 255, 255, 0.3)"
              : "rgba(255, 255, 255, 0.1)",
            dpr,
          );
        }
      }
    }
  }, true);

  const handleSeek = (e: React.MouseEvent<HTMLCanvasElement>) => {
    if (st.mode !== "ready") return;
    const rect = e.currentTarget.getBoundingClientRect();
    const frac = (e.clientX - rect.left) / Math.max(1, rect.width);
    engine.seek(Math.max(0, Math.min(1, frac)));
  };

  return (
    <div className="waveform-well">
      <canvas
        ref={canvasRef}
        className="waveform-canvas"
        onClick={handleSeek}
        title={st.mode === "ready" ? "Click anywhere to seek" : undefined}
      />
      {st.mode === "empty" && !busy && (
        <div className="waveform-empty-label">
          Synthesize a script to inspect and play the waveform
        </div>
      )}
    </div>
  );
}
