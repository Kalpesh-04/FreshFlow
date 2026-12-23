import React from 'react';

/**
 * Reusable GPU-accelerated animated background layer tailored to FreshFlow's
 * cold-chain emerald/teal visual identity. Respects prefers-reduced-motion.
 *
 * Variants:
 *  - "dark":  Deep forest/slate hero & scanner backdrop (aurora orbs + grid + particles)
 *  - "hero":  Subtle drifting grid + glowing particles designed to layer over hero photos
 *  - "light": Crisp white/gray section backdrop (soft pastel blobs + faint dot grid)
 *  - "soft":  Tinted section backdrop (gentle animated gradient sweep + floating glow rings)
 */
export default function AnimatedBackdrop({ variant = 'light', className = '' }) {
  if (variant === 'dark') {
    return (
      <div className={`ff-bg-layer ff-bg-dark ${className}`} aria-hidden="true">
        <div className="ff-bg-grid-dark" />
        <div className="ff-bg-orb ff-bg-orb-emerald" />
        <div className="ff-bg-orb ff-bg-orb-cyan" />
        <div className="ff-bg-orb ff-bg-orb-lime" />
        <div className="ff-bg-particles">
          <span /><span /><span /><span /><span /><span /><span /><span /><span /><span />
        </div>
      </div>
    );
  }

  if (variant === 'hero') {
    return (
      <div className={`ff-bg-layer ${className}`} aria-hidden="true">
        <div className="ff-bg-grid-hero" />
        <div className="ff-bg-particles">
          <span /><span /><span /><span /><span /><span /><span /><span />
        </div>
      </div>
    );
  }

  if (variant === 'soft') {
    return (
      <div className={`ff-bg-layer ff-bg-soft ${className}`} aria-hidden="true">
        <div className="ff-bg-mesh-sweep" />
        <div className="ff-bg-blob ff-bg-blob-1" />
        <div className="ff-bg-blob ff-bg-blob-2" />
        <div className="ff-bg-ring ff-bg-ring-1" />
        <div className="ff-bg-ring ff-bg-ring-2" />
      </div>
    );
  }

  // Default: "light"
  return (
    <div className={`ff-bg-layer ff-bg-light ${className}`} aria-hidden="true">
      <div className="ff-bg-dots-light" />
      <div className="ff-bg-blob ff-bg-blob-light-1" />
      <div className="ff-bg-blob ff-bg-blob-light-2" />
      <div className="ff-bg-blob ff-bg-blob-light-3" />
    </div>
  );
}
