import React from 'react';

/**
 * Lightweight 60fps CSS + SVG 3D metallic-glass FreshFlow security shield
 * with concentric rotating rings, orbiting cyan nodes, soft edge lighting,
 * and a centered padlock + leaf emblem adapted for FreshFlow branding.
 */
export default function FreshFlowShield3D({ className = '' }) {
  return (
    <div className={`ff-shield-stage ${className}`} aria-hidden="true">
      {/* Soft ambient radial halo behind the shield */}
      <div className="ff-shield-halo" />

      {/* Slowly rotating concentric glowing tech rings */}
      <svg className="ff-shield-rings" viewBox="0 0 420 420" fill="none">
        <defs>
          <linearGradient id="ffRingGradA" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#67e8f9" stopOpacity="0.65" />
            <stop offset="50%" stopColor="#22d3ee" stopOpacity="0.10" />
            <stop offset="100%" stopColor="#38bdf8" stopOpacity="0.55" />
          </linearGradient>
          <linearGradient id="ffRingGradB" x1="1" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#34d399" stopOpacity="0.48" />
            <stop offset="55%" stopColor="#06b6d4" stopOpacity="0.06" />
            <stop offset="100%" stopColor="#67e8f9" stopOpacity="0.42" />
          </linearGradient>
        </defs>

        {/* Outer segmented orbit ring */}
        <g className="ff-shield-ring-outer">
          <circle cx="210" cy="210" r="186" stroke="url(#ffRingGradA)" strokeWidth="1.2" strokeDasharray="18 14 4 14" />
          <circle cx="210" cy="24" r="3.5" fill="#67e8f9" />
          <circle cx="396" cy="210" r="2.6" fill="#34d399" opacity="0.85" />
          <circle cx="210" cy="396" r="3" fill="#38bdf8" opacity="0.85" />
        </g>

        {/* Middle counter-rotating dashed ring */}
        <g className="ff-shield-ring-mid">
          <circle cx="210" cy="210" r="150" stroke="url(#ffRingGradB)" strokeWidth="1.4" strokeDasharray="64 26" />
          <circle cx="60" cy="210" r="3" fill="#67e8f9" opacity="0.9" />
          <circle cx="316" cy="104" r="2.5" fill="#a5f3fc" opacity="0.85" />
        </g>

        {/* Inner subtle luminous ring */}
        <g className="ff-shield-ring-inner">
          <circle cx="210" cy="210" r="118" stroke="rgba(103, 232, 249, 0.24)" strokeWidth="1" />
          <circle cx="210" cy="210" r="118" stroke="#67e8f9" strokeWidth="2.2" strokeDasharray="24 720" strokeLinecap="round" opacity="0.7" />
        </g>
      </svg>

      {/* Floating 3D Metallic Glass Shield + Padlock + FreshFlow Leaf */}
      <div className="ff-shield-float">
        <svg className="ff-shield-svg" viewBox="0 0 220 260" fill="none">
          <defs>
            <linearGradient id="ffShieldOuter" x1="25" y1="14" x2="195" y2="246" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#a5f3fc" stopOpacity="0.9" />
              <stop offset="28%" stopColor="#22d3ee" stopOpacity="0.45" />
              <stop offset="68%" stopColor="#0284c7" stopOpacity="0.30" />
              <stop offset="100%" stopColor="#34d399" stopOpacity="0.75" />
            </linearGradient>
            <linearGradient id="ffShieldBody" x1="30" y1="20" x2="190" y2="240" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#164e63" stopOpacity="0.82" />
              <stop offset="48%" stopColor="#082f49" stopOpacity="0.88" />
              <stop offset="100%" stopColor="#041524" stopOpacity="0.94" />
            </linearGradient>
            <linearGradient id="ffShieldSheen" x1="40" y1="16" x2="145" y2="175" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#e0f2fe" stopOpacity="0.30" />
              <stop offset="45%" stopColor="#67e8f9" stopOpacity="0.08" />
              <stop offset="100%" stopColor="#67e8f9" stopOpacity="0" />
            </linearGradient>
            <linearGradient id="ffLockMetal" x1="80" y1="84" x2="140" y2="168" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#e0f2fe" />
              <stop offset="48%" stopColor="#67e8f9" />
              <stop offset="100%" stopColor="#2dd4bf" />
            </linearGradient>
            <linearGradient id="ffLeafTint" x1="100" y1="126" x2="120" y2="152" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#042f2e" />
              <stop offset="100%" stopColor="#065f46" />
            </linearGradient>
          </defs>

          {/* Back metallic depth edge for subtle 3D thickness */}
          <path
            d="M110 18 L194 50 V120 C194 176 158 218 110 246 C62 218 26 176 26 120 V50 L110 18 Z"
            fill="rgba(6, 182, 212, 0.16)"
            transform="translate(0, 5)"
          />

          {/* Main frosted metallic glass shield */}
          <path
            d="M110 14 L192 46 V118 C192 174 156 216 110 244 C64 216 28 174 28 118 V46 L110 14 Z"
            fill="url(#ffShieldBody)"
            stroke="url(#ffShieldOuter)"
            strokeWidth="2.2"
          />

          {/* Inner beveled facet line */}
          <path
            d="M110 26 L180 54 V118 C180 166 149 204 110 229 C71 204 40 166 40 118 V54 L110 26 Z"
            fill="url(#ffShieldSheen)"
            stroke="rgba(165, 243, 252, 0.24)"
            strokeWidth="1"
          />

          {/* Subtle center vertical metallic ridge */}
          <path
            d="M110 26 V229"
            stroke="rgba(165, 243, 252, 0.10)"
            strokeWidth="1"
          />

          {/* Futuristic metallic padlock */}
          <g className="ff-shield-lock">
            {/* Shackle */}
            <path
              d="M88 116 V97 C88 83.7 97.8 74 110 74 C122.2 74 132 83.7 132 97 V116"
              stroke="url(#ffLockMetal)"
              strokeWidth="8"
              strokeLinecap="round"
            />
            {/* Padlock body */}
            <rect
              x="76"
              y="112"
              width="68"
              height="56"
              rx="13"
              fill="url(#ffLockMetal)"
            />
            {/* Inner subtle bevel highlight on lock */}
            <rect
              x="81"
              y="117"
              width="58"
              height="46"
              rx="10"
              stroke="rgba(255,255,255,0.45)"
              strokeWidth="1"
            />
            {/* FreshFlow leaf-keyhole emblem */}
            <path
              d="M110 128 C117 128 122 133 121 140 C120 146 115 151 108 152 C106 152 104 152 103 151 C103 144 105 137 112 134 C107 136 103 140 101 146 C99 143 99 138 102 134 C104 130 107 128 110 128 Z"
              fill="url(#ffLeafTint)"
            />
          </g>
        </svg>

        {/* Soft glowing ground shadow synced with shield float */}
        <div className="ff-shield-shadow" />
      </div>
    </div>
  );
}
