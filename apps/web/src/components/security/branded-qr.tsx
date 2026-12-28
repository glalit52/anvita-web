"use client";
import { useMemo } from "react";
import QRCode from "qrcode";
import { cn } from "@/lib/utils";

/**
 * A QR code in Medha's style: rounded modules, blue finder "eyes" and the Medha mark in the
 * centre. It uses the highest error correction (H, ~30% recoverable) and clears only ~5% of the
 * code for the logo, so every authenticator app still reads it. Always dark-on-white, which
 * scanners need, in light and dark mode alike.
 */
export function BrandedQr({ value, size = 208, className, label = "QR code" }: { value: string; size?: number; className?: string; label?: string }) {
  const qr = useMemo(() => {
    try {
      const q = QRCode.create(value, { errorCorrectionLevel: "H" });
      return { n: q.modules.size, data: q.modules.data as Uint8Array | boolean[] };
    } catch {
      return null;
    }
  }, [value]);

  if (!qr) return <div className={cn("animate-pulse rounded-2xl bg-muted", className)} style={{ width: size, height: size }} />;

  const { n, data } = qr;
  const quiet = 2;
  const box = n + quiet * 2;
  // Logo zone: an odd number of modules wide, about 22% of the code, centred.
  let logo = Math.round(n * 0.22);
  if (logo % 2 === 0) logo += 1;
  // Cleared modules: the logo plus a one-module margin on every side.
  const a0 = (n - logo) / 2 - 1;
  const a1 = a0 + logo + 2;
  const inFinder = (x: number, y: number) => (x < 8 && y < 8) || (x >= n - 8 && y < 8) || (x < 8 && y >= n - 8);
  const inLogo = (x: number, y: number) => x >= a0 && x < a1 && y >= a0 && y < a1;

  const S = 0.96; // module size, leaving a hairline between modules
  const R = 0.3; // corner radius
  const e = (S - 2 * R).toFixed(2);
  const tail = `h${e}a${R},${R} 0 0 1 ${R},${R}v${e}a${R},${R} 0 0 1 -${R},${R}h-${e}a${R},${R} 0 0 1 -${R},-${R}v-${e}a${R},${R} 0 0 1 ${R},-${R}z`;
  const cells: string[] = [];
  for (let y = 0; y < n; y++) {
    for (let x = 0; x < n; x++) {
      if (!data[y * n + x] || inFinder(x, y) || inLogo(x, y)) continue;
      const px = x + quiet;
      const py = y + quiet;
      // A rounded square (as one path for the whole code, so it stays a single element).
      cells.push(`M${(px + 0.02 + R).toFixed(2)},${(py + 0.02).toFixed(2)}${tail}`);
    }
  }
  const eyes = [
    [quiet, quiet],
    [quiet + n - 7, quiet],
    [quiet, quiet + n - 7],
  ];
  const lx = quiet + a0;
  const ls = a1 - a0;

  return (
    <svg
      role="img"
      aria-label={label}
      viewBox={`0 0 ${box} ${box}`}
      width={size}
      height={size}
      shapeRendering="geometricPrecision"
      className={cn("rounded-2xl bg-white", className)}
      data-testid="branded-qr"
    >
      <defs>
        <linearGradient id="medha-qr-eye" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#1f6fff" />
          <stop offset="1" stopColor="#0b3fb8" />
        </linearGradient>
        <linearGradient id="medha-qr-mark" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#3d9bff" />
          <stop offset="0.55" stopColor="#0066ff" />
          <stop offset="1" stopColor="#0b3fb8" />
        </linearGradient>
      </defs>
      <rect width={box} height={box} fill="#ffffff" />
      <path d={cells.join("")} fill="#0b1220" />
      {eyes.map(([x, y]) => (
        <g key={`${x}-${y}`}>
          <rect x={x + 0.5} y={y + 0.5} width={6} height={6} rx={1.9} fill="none" stroke="url(#medha-qr-eye)" strokeWidth={1} />
          <rect x={x + 2} y={y + 2} width={3} height={3} rx={0.95} fill="url(#medha-qr-eye)" />
        </g>
      ))}
      {/* White pad, then the Medha mark (the same drawing as /medha.svg, scaled to the zone). */}
      <rect x={lx} y={lx} width={ls} height={ls} rx={ls * 0.26} fill="#ffffff" />
      <g transform={`translate(${lx + ls * 0.12} ${lx + ls * 0.12}) scale(${(ls * 0.76) / 48})`}>
        <rect width={48} height={48} rx={13} fill="url(#medha-qr-mark)" />
        <path d="M12.5 35V16.5L24 28" fill="none" stroke="#ffffff" strokeWidth={5.5} strokeLinecap="round" strokeLinejoin="round" />
        <path d="M24 28l11.5-11.5V35" fill="none" stroke="#d6e8ff" strokeWidth={5.5} strokeLinecap="round" strokeLinejoin="round" />
        <circle cx={24} cy={12.5} r={3.1} fill="#7dd3fc" />
      </g>
    </svg>
  );
}
