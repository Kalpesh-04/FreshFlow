import React from 'react';

/**
 * Live animated futuristic cold-chain warehouse backdrop for FreshFlow Login.
 * Layers cinematic GPU-composited motion directly over the uploaded scene:
 *  - Subtle Ken Burns slow camera zoom/pan
 *  - Animated cyan & amber curved telemetry data-stream pulses
 *  - Billowing cold-dock cryo mist along the floor & reefer truck bay
 *  - Shimmering holographic cyan glow beacons & drifting frost specks
 *  - Readable dark teal gradient veil keeping logo & login card crisp
 *
 * Zero JS animation loops, pointer-events: none, prefers-reduced-motion safe.
 */

const FROST_SPECKS = [
  { left: '6%', size: 2.5, dur: 18, delay: -3, drift: 28, op: 0.48 },
  { left: '14%', size: 3.5, dur: 14, delay: -9, drift: -22, op: 0.52 },
  { left: '23%', size: 2.2, dur: 21, delay: -5, drift: 24, op: 0.36 },
  { left: '34%', size: 3, dur: 16, delay: -12, drift: -20, op: 0.44 },
  { left: '46%', size: 2.5, dur: 19, delay: -7, drift: 26, op: 0.38 },
  { left: '57%', size: 3.5, dur: 15, delay: -2, drift: -28, op: 0.4 },
  { left: '68%', size: 2.4, dur: 20, delay: -11, drift: 22, op: 0.32 },
  { left: '79%', size: 3.2, dur: 16, delay: -14, drift: -24, op: 0.36 },
  { left: '88%', size: 2.8, dur: 17, delay: -6, drift: 30, op: 0.42 },
  { left: '95%', size: 2.2, dur: 22, delay: -10, drift: -18, op: 0.34 },
];

export default function FrostSnowBackdrop() {
  return (
    <div className="ff-frost-stage ff-coldchain-stage" aria-hidden="true">
      {/* 1. Uploaded cold-chain warehouse photo with slow Ken Burns motion */}
      <img
        src="/images/login-coldchain-bg.jpg"
        alt=""
        className="ff-cc-photo"
        decoding="async"
      />

      {/* 2. Atmospheric teal tint & contrast scrim (stronger on left/right text zones) */}
      <div className="ff-cc-scrim" />

      {/* 3. Animated curved cyan & golden telemetry data stream pulses */}
      <svg
        viewBox="0 0 1440 810"
        className="ff-cc-streams"
        preserveAspectRatio="xMidYMid slice"
      >
        <defs>
          <linearGradient id="ffCyanArc" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0%" stopColor="#22d3ee" stopOpacity="0" />
            <stop offset="35%" stopColor="#22d3ee" stopOpacity="0.95" />
            <stop offset="80%" stopColor="#6ee7b7" stopOpacity="0.9" />
            <stop offset="100%" stopColor="#fde68a" stopOpacity="0" />
          </linearGradient>
          <linearGradient id="ffGoldArc" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0%" stopColor="#fbbf24" stopOpacity="0" />
            <stop offset="40%" stopColor="#fde68a" stopOpacity="0.95" />
            <stop offset="85%" stopColor="#f59e0b" stopOpacity="0.8" />
            <stop offset="100%" stopColor="#fbbf24" stopOpacity="0" />
          </linearGradient>
          <filter id="ffStreamGlow" x="-20%" y="-20%" width="140%" height="140%">
            <feGaussianBlur stdDeviation="4" result="blur" />
            <feMerge>
              <feMergeNode in="blur" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
        </defs>

        {/* Flowing cyan IoT signal arcs */}
        <path
          className="ff-cc-pulse ff-cc-pulse-1"
          d="M 160 190 Q 470 300 885 258"
          fill="none"
          stroke="url(#ffCyanArc)"
          strokeWidth="2.4"
          filter="url(#ffStreamGlow)"
        />
        <path
          className="ff-cc-pulse ff-cc-pulse-2"
          d="M 180 232 Q 500 326 888 264"
          fill="none"
          stroke="url(#ffCyanArc)"
          strokeWidth="1.8"
          filter="url(#ffStreamGlow)"
        />

        {/* Flowing golden thermal-route arcs */}
        <path
          className="ff-cc-pulse ff-cc-pulse-3"
          d="M 270 155 Q 540 275 882 252"
          fill="none"
          stroke="url(#ffGoldArc)"
          strokeWidth="2.4"
          filter="url(#ffStreamGlow)"
        />
        <path
          className="ff-cc-pulse ff-cc-pulse-4"
          d="M 885 256 Q 1030 195 1170 218"
          fill="none"
          stroke="url(#ffGoldArc)"
          strokeWidth="2"
          filter="url(#ffStreamGlow)"
        />

        {/* Glowing node hub pings */}
        <circle className="ff-cc-ping" cx="885" cy="256" r="6" fill="#fef3c7" />
        <circle className="ff-cc-ping ff-cc-ping-delay-1" cx="1125" cy="212" r="5" fill="#67e8f9" />
        <circle className="ff-cc-ping ff-cc-ping-delay-2" cx="220" cy="518" r="5" fill="#22d3ee" />
        <circle className="ff-cc-ping ff-cc-ping-delay-3" cx="1145" cy="575" r="6" fill="#34d399" />
      </svg>

      {/* 4. Soft billowing cold-dock cryo mist */}
      <div className="ff-cc-mist ff-cc-mist-dock" />
      <div className="ff-cc-mist ff-cc-mist-floor" />

      {/* 5. Shimmering cold-air bokeh & frost specks */}
      <div className="ff-frost-particles">
        {FROST_SPECKS.map((p, i) => (
          <span
            key={i}
            className="ff-flake ff-flake-mid"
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

      {/* 6. Soft emerald holographic ambient glow on crate & truck sides */}
      <div className="ff-cc-glow ff-cc-glow-truck" />
      <div className="ff-cc-glow ff-cc-glow-crate" />
    </div>
  );
}
