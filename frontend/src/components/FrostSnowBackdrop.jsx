import React from 'react';

/**
 * Pure-CSS + crisp SVG + blended globe cold-chain animated background
 * for the FreshFlow Login page:
 *  - Glowing emerald-cyan wireframe globe horizon peeking from top-left
 *  - Upper-right sweeping emerald aurora glow
 *  - Bottom-left modern cold-storage hub silhouette & glowing logistics lanes
 *  - 3-depth Frost & Snow particles + rotating geometric ice crystals
 *
 * Zero JS animation loops, GPU-composited transforms, responsive,
 * pointer-events: none, respects prefers-reduced-motion.
 */

const SNOW_PARTICLES = [
  // Far layer (tiny, slow, subtle)
  { left: '4%', size: 2.2, dur: 19, delay: -3, drift: 26, op: 0.42, layer: 'far' },
  { left: '11%', size: 2, dur: 22, delay: -9, drift: -20, op: 0.34, layer: 'far' },
  { left: '20%', size: 2.4, dur: 18, delay: -14, drift: 18, op: 0.38, layer: 'far' },
  { left: '29%', size: 2, dur: 23, delay: -5, drift: -22, op: 0.32, layer: 'far' },
  { left: '38%', size: 2.2, dur: 20, delay: -11, drift: 24, op: 0.4, layer: 'far' },
  { left: '46%', size: 2, dur: 24, delay: -2, drift: -18, op: 0.32, layer: 'far' },
  { left: '55%', size: 2.4, dur: 18, delay: -16, drift: 22, op: 0.36, layer: 'far' },
  { left: '64%', size: 2, dur: 21, delay: -7, drift: -24, op: 0.28, layer: 'far' },
  { left: '72%', size: 2.2, dur: 19, delay: -12, drift: 20, op: 0.34, layer: 'far' },
  { left: '81%', size: 2, dur: 22, delay: -4, drift: -16, op: 0.3, layer: 'far' },
  { left: '89%', size: 2.4, dur: 17, delay: -15, drift: 28, op: 0.4, layer: 'far' },
  { left: '96%', size: 2, dur: 21, delay: -8, drift: -20, op: 0.34, layer: 'far' },

  // Mid layer (crisp luminous frost specks)
  { left: '7%', size: 3.8, dur: 13.5, delay: -2, drift: 34, op: 0.68, layer: 'mid' },
  { left: '16%', size: 3.4, dur: 15.5, delay: -8, drift: -26, op: 0.6, layer: 'mid' },
  { left: '25%', size: 4.2, dur: 12.5, delay: -11, drift: 30, op: 0.7, layer: 'mid' },
  { left: '34%', size: 3.2, dur: 14.5, delay: -4, drift: -24, op: 0.56, layer: 'mid' },
  { left: '43%', size: 3.8, dur: 16, delay: -13, drift: 28, op: 0.54, layer: 'mid' },
  { left: '51%', size: 3.4, dur: 13, delay: -6, drift: -30, op: 0.58, layer: 'mid' },
  { left: '61%', size: 3.8, dur: 15, delay: -10, drift: 24, op: 0.5, layer: 'mid' },
  { left: '76%', size: 4, dur: 14.5, delay: -9, drift: 32, op: 0.58, layer: 'mid' },
  { left: '85%', size: 3.4, dur: 13.5, delay: -12, drift: -28, op: 0.55, layer: 'mid' },
  { left: '93%', size: 4, dur: 15, delay: -5, drift: 22, op: 0.65, layer: 'mid' },

  // Near bokeh layer (subtle icy halos)
  { left: '10%', size: 10, dur: 11.5, delay: -4, drift: 44, op: 0.24, layer: 'near' },
  { left: '31%', size: 11, dur: 13.5, delay: -9, drift: -38, op: 0.2, layer: 'near' },
  { left: '50%', size: 9, dur: 12, delay: -2, drift: 36, op: 0.18, layer: 'near' },
  { left: '88%', size: 12, dur: 12, delay: -10, drift: 36, op: 0.22, layer: 'near' },
];

const CRYSTALS = [
  { left: '42%', size: 28, dur: 25, delay: -5, drift: 26, op: 0.36 },
  { left: '12%', size: 18, dur: 24, delay: -13, drift: -30, op: 0.28 },
  { left: '28%', size: 16, dur: 26, delay: -19, drift: 32, op: 0.22 },
  { left: '62%', size: 15, dur: 27, delay: -9, drift: -26, op: 0.18 },
  { left: '91%', size: 20, dur: 23, delay: -16, drift: -32, op: 0.26 },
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
      {/* 1. Top-left glowing wireframe Earth globe */}
      <img
        src="/images/login-globe-bg.jpg"
        alt=""
        className="ff-login-globe"
        decoding="async"
      />

      {/* 2. Atmospheric emerald aurora ribbon (upper right) + ambient cold glows */}
      <div className="ff-aurora-sweep" />
      <div className="ff-frost-glow ff-frost-glow-top" />
      <div className="ff-frost-glow ff-frost-glow-left" />
      <div className="ff-frost-glow ff-frost-glow-right" />

      {/* 3. Crisp SVG cold-storage facility silhouette & perspective logistics lanes */}
      <div className="ff-horizon-scene">
        <svg
          viewBox="0 0 1440 300"
          className="ff-horizon-svg"
          preserveAspectRatio="xMidYMax slice"
        >
          <defs>
            <linearGradient id="ffHubWall" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#073d47" stopOpacity="0.82" />
              <stop offset="100%" stopColor="#021926" stopOpacity="0.95" />
            </linearGradient>
            <linearGradient id="ffBayGlow" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#6ee7b7" stopOpacity="0.85" />
              <stop offset="65%" stopColor="#10b981" stopOpacity="0.52" />
              <stop offset="100%" stopColor="#059669" stopOpacity="0.18" />
            </linearGradient>
            <linearGradient id="ffGroundGlow" x1="0" y1="0" x2="1" y2="0">
              <stop offset="0%" stopColor="#10b981" stopOpacity="0.55" />
              <stop offset="35%" stopColor="#34d399" stopOpacity="0.32" />
              <stop offset="75%" stopColor="#22d3ee" stopOpacity="0.16" />
              <stop offset="100%" stopColor="#021826" stopOpacity="0" />
            </linearGradient>
            <linearGradient id="ffRoadLine" x1="0" y1="0" x2="1" y2="0">
              <stop offset="0%" stopColor="#6ee7b7" stopOpacity="0" />
              <stop offset="30%" stopColor="#34d399" stopOpacity="0.72" />
              <stop offset="72%" stopColor="#22d3ee" stopOpacity="0.38" />
              <stop offset="100%" stopColor="#22d3ee" stopOpacity="0" />
            </linearGradient>
            <filter id="ffSoftGlow" x="-30%" y="-30%" width="160%" height="160%">
              <feGaussianBlur stdDeviation="8" />
            </filter>
          </defs>

          {/* Ground reflection plane */}
          <rect x="0" y="218" width="1440" height="82" fill="url(#ffGroundGlow)" opacity="0.38" />
          <ellipse cx="220" cy="236" rx="340" ry="38" fill="#10b981" opacity="0.24" filter="url(#ffSoftGlow)" />

          {/* Modern cold-storage warehouse silhouette (bottom left) */}
          <g className="ff-warehouse-hub">
            {/* Roof fascia & angled awning */}
            <polygon points="-10,126 300,158 300,224 -10,224" fill="url(#ffHubWall)" />
            <polygon points="-10,120 310,152 304,162 -10,130" fill="#2dd4bf" fillOpacity="0.52" />
            <line x1="-10" y1="126" x2="306" y2="158" stroke="#99f6e4" strokeOpacity="0.6" strokeWidth="1.5" />

            {/* Side annex */}
            <polygon points="300,172 415,186 415,224 300,224" fill="#042c36" fillOpacity="0.82" />
            <line x1="300" y1="172" x2="415" y2="186" stroke="#5eead4" strokeOpacity="0.35" strokeWidth="1" />

            {/* Glowing cold-bay loading doors */}
            <rect x="28" y="168" width="54" height="56" rx="2" fill="url(#ffBayGlow)" opacity="0.72" />
            <rect x="96" y="172" width="52" height="52" rx="2" fill="url(#ffBayGlow)" opacity="0.9" />
            <rect x="162" y="176" width="50" height="48" rx="2" fill="url(#ffBayGlow)" opacity="0.85" />
            <rect x="226" y="180" width="44" height="44" rx="2" fill="url(#ffBayGlow)" opacity="0.68" />

            {/* Subtle internal bay shelving mullions */}
            <line x1="55" y1="168" x2="55" y2="224" stroke="#022c22" strokeOpacity="0.45" strokeWidth="1.5" />
            <line x1="122" y1="172" x2="122" y2="224" stroke="#022c22" strokeOpacity="0.45" strokeWidth="1.5" />
            <line x1="187" y1="176" x2="187" y2="224" stroke="#022c22" strokeOpacity="0.45" strokeWidth="1.5" />
            <line x1="248" y1="180" x2="248" y2="224" stroke="#022c22" strokeOpacity="0.45" strokeWidth="1.5" />

            {/* Glowing reflections on wet icy apron */}
            <rect x="24" y="226" width="58" height="36" fill="#34d399" opacity="0.16" filter="url(#ffSoftGlow)" />
            <rect x="92" y="226" width="58" height="42" fill="#6ee7b7" opacity="0.22" filter="url(#ffSoftGlow)" />
            <rect x="160" y="226" width="54" height="38" fill="#34d399" opacity="0.18" filter="url(#ffSoftGlow)" />
          </g>

          {/* Perspective cold-chain highway lanes stretching right */}
          <line x1="0" y1="224" x2="1440" y2="224" stroke="#5eead4" strokeOpacity="0.35" strokeWidth="1.2" />
          <line x1="0" y1="244" x2="1440" y2="262" stroke="url(#ffRoadLine)" strokeWidth="2.2" />
          <line x1="0" y1="268" x2="1440" y2="294" stroke="url(#ffRoadLine)" strokeWidth="1.5" opacity="0.65" />
          <line x1="180" y1="224" x2="1080" y2="300" stroke="#6ee7b7" strokeOpacity="0.2" strokeWidth="1.2" />

          {/* Moving luminous transit streaks */}
          <line className="ff-lane-streak ff-lane-streak-1" x1="-180" y1="243" x2="80" y2="247" stroke="#a7f3d0" strokeWidth="2.4" strokeLinecap="round" />
          <line className="ff-lane-streak ff-lane-streak-2" x1="-140" y1="270" x2="60" y2="274" stroke="#67e8f9" strokeWidth="1.6" strokeLinecap="round" />
        </svg>
      </div>

      {/* 4. 3-depth snow & frost particles */}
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

      {/* 5. Delicate rotating geometric ice crystals */}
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

      {/* 6. Soft drifting cryo-mist + vignette */}
      <div className="ff-cryo-mist ff-cryo-mist-back" />
      <div className="ff-cryo-mist ff-cryo-mist-front" />
      <div className="ff-frost-vignette" />
    </div>
  );
}
