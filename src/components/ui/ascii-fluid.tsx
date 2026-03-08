"use client";

import { useEffect, useRef } from "react";

/* ─────────────────────────────────────────────────────────────────
   ASCII FLUID DYNAMICS
   Flow-field driven by fBm noise → direction chars per cell
   Matches the schemasofuncertainty.com aesthetic:
   · Dark bg + subtly glowing ASCII chars
   · Organic fluid motion via layered noise octaves
   · No external libraries — pure Canvas 2D + rAF
───────────────────────────────────────────────────────────────── */

/* Direction chars mapped to 8 compass sectors (0–7) */
const DIR = ["─", "╲", "│", "╱", "─", "╲", "│", "╱"] as const;

/* Secondary sparse chars for low-velocity zones */
const SPARSE = ["·", "∘", "·", "◦", "·", "∙", "·", "○"] as const;

/* ── Noise helpers ────────────────────────────────────────────── */
function hash(x: number, y: number): number {
  const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453123;
  return s - Math.floor(s);
}

function smoothstep(t: number): number {
  return t * t * (3 - 2 * t);
}

/** Bilinear value noise */
function vnoise(x: number, y: number): number {
  const ix = Math.floor(x), iy = Math.floor(y);
  const fx = smoothstep(x - ix), fy = smoothstep(y - iy);
  const a = hash(ix,     iy),     b = hash(ix + 1, iy);
  const c = hash(ix,     iy + 1), d = hash(ix + 1, iy + 1);
  return a + (b - a) * fx + (c - a) * fy + (a - b - c + d) * fx * fy;
}

/** Fractional Brownian Motion — 4 octaves */
function fbm(x: number, y: number): number {
  let v = 0, amp = 0.5, freq = 1;
  for (let i = 0; i < 4; i++) {
    v    += vnoise(x * freq, y * freq) * amp;
    freq *= 2.1;
    amp  *= 0.48;
  }
  return v; // ~[0, 1]
}

/** Curl-like angle from two perpendicular noise samples */
function flowAngle(x: number, y: number, t: number): number {
  const eps = 0.01;
  const n   = fbm(x + t * 0.04, y + t * 0.025);
  const nx  = fbm(x + eps + t * 0.04, y + t * 0.025);
  const ny  = fbm(x + t * 0.04, y + eps + t * 0.025);
  const dx  = (nx - n) / eps;
  const dy  = (ny - n) / eps;
  // curl: rotate gradient 90°
  return Math.atan2(dx, -dy);
}

/* ── Component ────────────────────────────────────────────────── */
export function AsciiFluid() {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    /* Cell size — wider on small screens for perf */
    const CELL_W = 16;
    const CELL_H = 26;
    const SCALE  = 3.5;   /* noise frequency */

    let rafId = 0;
    let t     = 0;

    function resize() {
      canvas!.width  = window.innerWidth;
      canvas!.height = window.innerHeight;
    }
    resize();
    window.addEventListener("resize", resize);

    function draw() {
      ctx!.clearRect(0, 0, canvas!.width, canvas!.height);
      ctx!.textBaseline = "top";

      const cols = Math.ceil(canvas!.width  / CELL_W) + 1;
      const rows = Math.ceil(canvas!.height / CELL_H) + 1;

      for (let row = 0; row < rows; row++) {
        for (let col = 0; col < cols; col++) {
          const px = col * CELL_W;
          const py = row * CELL_H;

          /* Normalised grid coords */
          const nx = (col / cols) * SCALE;
          const ny = (row / rows) * SCALE;

          /* Noise magnitude for opacity */
          const mag = fbm(nx + t * 0.03, ny + t * 0.02);

          /* Skip very low-magnitude cells for sparsity */
          if (mag < 0.28) continue;

          const angle  = flowAngle(nx, ny, t);
          const sector = Math.floor(((angle + Math.PI) / (Math.PI * 2)) * 8) % 8;

          /* Pick char: direction char for high-mag, sparse for low */
          const isHighMag = mag > 0.52;
          const char = isHighMag ? DIR[sector] : SPARSE[sector];

          /* Opacity: remap mag to [0.04, 0.38] */
          const opacity = isHighMag
            ? 0.1  + (mag - 0.52) * 0.65
            : 0.04 + (mag - 0.28) * 0.22;

          /* Colour: blue-400 for high-mag, slate-500 for sparse */
          if (isHighMag) {
            ctx!.fillStyle = `rgba(96, 165, 250, ${opacity.toFixed(3)})`;
            ctx!.font = `${Math.round(CELL_H * 0.72)}px 'Fira Code', ui-monospace, monospace`;
          } else {
            ctx!.fillStyle = `rgba(148, 163, 184, ${opacity.toFixed(3)})`;
            ctx!.font = `${Math.round(CELL_H * 0.62)}px 'Fira Code', ui-monospace, monospace`;
          }

          ctx!.fillText(char, px, py);
        }
      }

      t += 0.5;
      rafId = requestAnimationFrame(draw);
    }

    draw();

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener("resize", resize);
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden
      className="pointer-events-none fixed inset-0 z-0"
    />
  );
}

export default AsciiFluid;
