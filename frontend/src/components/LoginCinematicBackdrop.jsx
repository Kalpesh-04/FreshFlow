import React, { useEffect, useRef, useState } from 'react';

const assets = `${import.meta.env.BASE_URL}images/`;

export const LOGIN_SCENES = [
  { id: 'iot', label: 'Connected IoT', image: `${assets}login-iot-poster.jpg`, video: `${assets}login-coldchain-bg-moving.mp4` },
  { id: 'storage', label: 'Cold storage', image: `${assets}cold-storage.jpg` },
  { id: 'transport', label: 'Reefer transport', image: `${assets}reefer-truck.jpg` },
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

// The IoT video already includes animated signals; the two photo scenes add a
// lightweight CSS/SVG network instead, so there is no second canvas render loop.
const SIGNALS = [
  { d: 'M 390 250 H 580 V 400 H 760', phase: '-2s' },
  { d: 'M 580 400 H 900 V 220 H 1160', phase: '-5s' },
  { d: 'M 760 400 V 580 H 1100', phase: '-8s' },
  { d: 'M 390 250 V 575 H 760', phase: '-3s' },
];
const NODES = [[390,250],[580,400],[760,400],[900,220],[1160,220],[1100,580],[390,575],[760,580]];

export default function LoginCinematicBackdrop({ activeScene, motionEnabled, reducedMotion }) {
  const videoRef = useRef(null);
  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;
    if (activeScene === 0 && motionEnabled) {
      // Muted autoplay is generally permitted; if blocked, the poster stays visible.
      video.muted = true;
      video.play().catch(() => {});
    } else {
      video.pause();
    }
    return () => video.pause();
  }, [activeScene, motionEnabled, reducedMotion]);

  return (
    <div className="ff-auth-backdrop" aria-hidden="true">
      {LOGIN_SCENES.map((scene, index) => (
        <div
          key={scene.id}
          className={`ff-auth-scene ff-auth-scene-${scene.id}${activeScene === index ? ' is-current' : ''}`}
        >
          <div className="ff-auth-scene-photo" style={{ backgroundImage: `url("${scene.image}")` }} />
          {scene.video && !reducedMotion && (
            <video
              ref={videoRef}
              muted loop playsInline preload="metadata"
              poster={scene.image}
              className="ff-auth-video"
              aria-hidden="true"
            >
              <source src={scene.video} type="video/mp4" />
            </video>
          )}
          {!scene.video && (
            <svg className="ff-auth-network" viewBox="0 0 1440 810" preserveAspectRatio="xMidYMid slice" fill="none">
              {SIGNALS.map(({ d, phase }) => (
                <g key={d}>
                  <path d={d} className="ff-auth-network-wire" />
                  <path d={d} className="ff-auth-network-signal" pathLength="100" style={{ animationDelay: phase }} />
                </g>
              ))}
              {NODES.map(([x,y], index) => (
                <g key={`${x}-${y}`}>
                  <circle cx={x} cy={y} r="4" className="ff-auth-network-point" />
                  <circle cx={x} cy={y} r="10" className="ff-auth-network-ring" style={{ animationDelay: `${-index * .46}s` }} />
                </g>
              ))}
            </svg>
          )}
        </div>
      ))}
      <div className="ff-auth-scrim" />
      <div className="ff-auth-spotlight" />
      <div className="ff-auth-grid" />
      <div className="ff-auth-aurora" />
      <div className="ff-auth-mist" />
      <div className="ff-auth-sweep" />
      <div className="ff-auth-pointer-light" />
      <div className="ff-auth-particles">
        {Array.from({ length: 18 }, (_, i) => (
          <span key={i} style={{
            '--x': `${5 + ((i * 17) % 90)}%`,
            '--y': `${12 + ((i * 11) % 78)}%`,
            '--delay': `${-i * 0.95}s`,
            '--duration': `${8 + (i % 5) * 2}s`,
            '--size': `${i % 3 === 0 ? 4 : i % 2 === 0 ? 3 : 2}px`,
          }} />
        ))}
      </div>
    </div>
  );
}
