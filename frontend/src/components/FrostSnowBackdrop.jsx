import React from 'react';

/**
 * Pure-CSS + minimal SVG Frost & Snow animated background for FreshFlow Login.
 * Zero JavaScript animation loops, GPU-composited transforms only,
 * responsive particle density, and respects prefers-reduced-motion.
 */

// Deterministic depth-layered particles so rendering is crisp and flicker-free
const SNOW_PARTICLES = [
  // Far layer (tiny, slow, subtle)
  { left: '4%', size: 2.5, dur: 18, delay: -3, drift: 26, op: 0.45, layer: 'far' },
  { left: '11%', size: 2, dur: 21, delay: -9, drift: -20, op: 0.35, layer: 'far' },
  { left: '19%', size: 2.5, dur: 17, delay: -14, drift: 18, op: 0.4, layer: 'far' },
  { left: '28%', size: 2, dur: 22, delay: -5, drift: -22, op: 0.32, layer: 'far' },
  { left: '35%', size: 2.5, dur: 19, delay: -11, drift: 24, op: 0.42, layer: 'far' },
  { left: '43%', size: 2, dur: 23, delay: -2, drift: -18, op: 0.34, layer: 'far' },
  { left: '52%', size: 2.5, dur: 18, delay: -16, drift: 22, op: 0.38, layer: 'far' },
  { left: '61%', size: 2, dur: 20, delay: -7, drift: -24, op: 0.3, layer: 'far' },
  { left: '69%', size: 2.5, dur: 19, delay: -12, drift: 20, op: 0.36, layer: 'far' },
  { left: '77%', size: 2, dur: 22, delay: -4, drift: -16, op: 0.32, layer: 'far' },
  { left: '86%', size: 2.5, dur: 17, delay: -15, drift: 28, op: 0.42, layer: 'far' },
  { left: '94%', size: 2, dur: 21, delay: -8, drift: -20, op: 0.35, layer: 'far' },

  // Mid layer (crisp luminous frost specks)
  { left: '7%', size: 4, dur: 13, delay: -2, drift: 36, op: 0.72, layer: 'mid' },
  { left: '15%', size: 3.5, dur: 15, delay: -8, drift: -28, op: 0.65, layer: 'mid' },
  { left: '24%', size: 4.5, dur: 12, delay: -11, drift: 32, op: 0.75, layer: 'mid' },
  { left: '33%', size: 3.5, dur: 14, delay: -4, drift: -26, op: 0.6, layer: 'mid' },
  { left: '41%', size: 4, dur: 16, delay: -13, drift: 30, op: 0.58, layer: 'mid' },
  { left: '49%', size: 3.5, dur: 13, delay: -6, drift: -32, op: 0.62, layer: 'mid' },
  { left: '58%', size: 4, dur: 15, delay: -10, drift: 26, op: 0.55, layer: 'mid' },
  { left: '66%', size: 3.5, dur: 12.5, delay: -3, drift: -28, op: 0.52, layer: 'mid' },
  { left: '74%', size: 4.5, dur: 14.5, delay: -9, drift: 34, op: 0.64, layer: 'mid' },
  { left: '82%', size: 3.5, dur: 13.5, delay: -12, drift: -30, op: 0.58, layer: 'mid' },
  { left: '90%', size: 4, dur: 15, delay: -5, drift: 24, op: 0.7, layer: 'mid' },
  { left: '97%', size: 3.5, dur: 12, delay: -1, drift: -22, op: 0.62, layer: 'mid' },

  // Near bokeh layer (soft out-of-focus icy halos for depth)
  { left: '9%', size: 10, dur: 11, delay: -4, drift: 48, op: 0.28, layer: 'near' },
  { left: '29%', size: 12, dur: 13, delay: -9, drift: -42, op: 0.24, layer: 'near' },
  { left: '47%', size: 9, dur: 12, delay: -2, drift: 40, op: 0.22, layer: 'near' },
  { left: '71%', size: 11, dur: 14, delay: -7, drift: -44, op: 0.2, layer: 'near' },
  { left: '89%', size: 13, dur: 11.5, delay: -10, drift: 38, op: 0.26, layer: 'near' },
];

// Minimal geometric ice crystals positioned gently around edges
const CRYSTALS = [
  { left: '6%', size: 22, dur: 22, delay: -4, drift: 40, op: 0.36 },
  { left: '18%', size: 16, dur: 26, delay: -15, drift: -32, op: 0.28 },
  { left: '37%', size: 18, dur: 24, delay: -9, drift: 36, op: 0.24 },
  { left: '54%', size: 15, dur: 27, delay: -19, drift: -30, op: 0.2 },
  { left: '84%', size: 19, dur: 23, delay: -7, drift: 32, op: 0.26 },
  { left: '93%', size: 24, dur: 25, delay: -13, drift: -36, op: 0.34 },
];

function IceCrystal({ size }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.2"
      strokeLinecap="round"
    >
      <path d="M12 2v20M2 12h20M4.9 4.9l14.2 14.2M19.1 4.9L4.9 19.1" />
      <path d="M12 5l-2 2m2-2l2 2M12 19l-2-2m2 2l2-2M5 12l2-2m-2 2l2 2M19 12l-2-2m2 2l-2 2" />
    </svg>
  );
}

export default function FrostSnowBackdrop() {
  return (
    <div className="ff-frost-stage" aria-hidden="true">
      {/* Ambient cold atmospheric glow */}
      <div className="ff-frost-glow ff-frost-glow-top" />
      <div className="ff-frost-glow ff-frost-glow-left" />
      <div className="ff-frost-glow ff-frost-glow-right" />

      {/* 3-depth snow & frost particles */}
      <div className="ff-frost-particles">
        {SNOW_PARTICLES.map((p, i) => (
          <span
            key={i}
            className={`ff-flake ff-flake-${p.layer}`}
            style={{
              left: p.left,
              width: `${p.size}px`,
              height: `${p.size}px`,
              opacity: p.op,
              animationDuration: `${p.dur}s`,
              animationDelay: `${p.delay}s`,
              '--drift': `${p.drift}px`,
            }}
          />
        ))}
      </div>

      {/* Delicate rotating geometric ice crystals */}
      <div className="ff-frost-crystals">
        {CRYSTALS.map((c, i) => (
          <span
            key={i}
            className="ff-crystal"
            style={{
              left: c.left,
              opacity: c.op,
              animationDuration: `${c.dur}s`,
              animationDelay: `${c.delay}s`,
              '--drift': `${c.drift}px`,
            }}
          >
            <IceCrystal size={c.size} />
          </span>
        ))}
      </div>

      {/* Layered drifting cryo-mist along bottom horizon */}
      <div className="ff-cryo-mist ff-cryo-mist-back" />
      <div className="ff-cryo-mist ff-cryo-mist-front" />

      {/* Soft dark vignette preserving crystal-clear login card contrast */}
      <div className="ff-frost-vignette" />
    </div>
  );
}
