import React, { useEffect, useState } from 'react';

export const LOGIN_SCENES = [
  { id: 'design', label: 'FreshFlow Grid' },
];

/** Respect reduced motion, pause when the tab is hidden, and clean up on unmount. */
export function useLoginMotion() {
  const [reduced, setReduced] = useState(() => window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  const [visible, setVisible] = useState(() => !document.hidden);
  useEffect(() => {
    const query = window.matchMedia('(prefers-reduced-motion: reduce)');
    const syncPreference = () => setReduced(query.matches);
    const syncVisibility = () => setVisible(!document.hidden);
    query.addEventListener('change', syncPreference);
    document.addEventListener('visibilitychange', syncVisibility);
    syncPreference();
    syncVisibility();
    return () => {
      query.removeEventListener('change', syncPreference);
      document.removeEventListener('visibilitychange', syncVisibility);
    };
  }, []);
  return { reduced, visible };
}

const SIGNALS = [
  { d: 'M 80 610 Q 320 430 560 460 T 1040 240 T 1420 180', phase: '-1.5s' },
  { d: 'M 140 220 H 430 V 380 H 710 V 290 H 980', phase: '-4s' },
  { d: 'M 240 720 Q 520 560 760 610 T 1260 430', phase: '-6.5s' },
  { d: 'M 430 380 V 640 H 860', phase: '-2.8s' },
];

const NODES = [
  [140, 220], [430, 220], [430, 380], [710, 380],
  [710, 290], [980, 290], [560, 460], [1040, 240],
  [430, 640], [860, 640], [760, 610], [1260, 430],
];

export default function LoginCinematicBackdrop() {
  return (
    <div className="ff-auth-backdrop ff-auth-design-bg" aria-hidden="true">
      {/* Layered deep obsidian, forest-teal & navy atmospheric gradient base */}
      <div className="ff-design-base" />

      {/* Flowing soft CSS ribbon waves (zero images!) */}
      <div className="ff-design-wave ff-design-wave-a" />
      <div className="ff-design-wave ff-design-wave-b" />
      <div className="ff-design-wave ff-design-wave-c" />

      {/* Subtle architectural perspective grid */}
      <div className="ff-auth-grid" />

      {/* Animated SVG cold-chain telemetry paths & pulsing hub nodes */}
      <svg className="ff-auth-network ff-design-network" viewBox="0 0 1440 810" preserveAspectRatio="xMidYMid slice" fill="none">
        {SIGNALS.map(({ d, phase }) => (
          <g key={d}>
            <path d={d} className="ff-auth-network-wire" />
            <path d={d} className="ff-auth-network-signal" pathLength="100" style={{ animationDelay: phase }} />
          </g>
        ))}
        {NODES.map(([x, y], index) => (
          <g key={`${x}-${y}`}>
            <circle cx={x} cy={y} r="3.5" className="ff-auth-network-point" />
            <circle cx={x} cy={y} r="10" className="ff-auth-network-ring" style={{ animationDelay: `${-index * 0.45}s` }} />
          </g>
        ))}
      </svg>

      {/* Soft ambient aurora, lower mist, diagonal sweep & mouse glow */}
      <div className="ff-auth-aurora" />
      <div className="ff-auth-mist" />
      <div className="ff-auth-sweep" />
      <div className="ff-auth-pointer-light" />

      {/* Floating micro particles */}
      <div className="ff-auth-particles">
        {Array.from({ length: 16 }, (_, i) => (
          <span key={i} style={{
            '--x': `${6 + ((i * 19) % 88)}%`,
            '--y': `${14 + ((i * 13) % 74)}%`,
            '--delay': `${-i * 1.1}s`,
            '--duration': `${9 + (i % 5) * 2}s`,
          }} />
        ))}
      </div>
    </div>
  );
}
