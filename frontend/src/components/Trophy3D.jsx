import { useId, useState } from "react";

const PALETTES = {
  gold: {
    cupLight: "#fff6bd",
    cupMid: "#f5c438",
    cupDark: "#b5760c",
    rimTop: "#ffe985",
    rimDeep: "#9b5e06",
    handleLight: "#ffe37a",
    handleDark: "#a86908",
    baseTop: "#392f5a",
    baseMid: "#231d3d",
    baseDark: "#161229",
    plateTop: "#ffeb94",
    plateBottom: "#d69316",
    plateText: "#633d00",
    glow: "rgba(245, 189, 43, 0.45)",
    badgeText: "#1"
  },
  silver: {
    cupLight: "#ffffff",
    cupMid: "#cfd7e6",
    cupDark: "#7e8ba3",
    rimTop: "#f1f5fb",
    rimDeep: "#69758d",
    handleLight: "#edf2fa",
    handleDark: "#727f97",
    baseTop: "#363c52",
    baseMid: "#222638",
    baseDark: "#151824",
    plateTop: "#f3f6fb",
    plateBottom: "#9ba7bc",
    plateText: "#334155",
    glow: "rgba(176, 190, 214, 0.42)",
    badgeText: "#2"
  },
  bronze: {
    cupLight: "#ffd9be",
    cupMid: "#df915d",
    cupDark: "#8f4920",
    rimTop: "#ffc69e",
    rimDeep: "#7a3b18",
    handleLight: "#ffc199",
    handleDark: "#84411b",
    baseTop: "#442c28",
    baseMid: "#2b1b18",
    baseDark: "#1b100e",
    plateTop: "#ffd3b2",
    plateBottom: "#ba6a38",
    plateText: "#4f2108",
    glow: "rgba(217, 130, 74, 0.4)",
    badgeText: "#3"
  }
};

export default function Trophy3D({
  variant = "gold",
  size = "lg",
  interactive = true,
  label = "Cúp Quán quân Sử học",
  plateText
}) {
  const uid = useId().replace(/:/g, "");
  const [tilt, setTilt] = useState({ rx: 0, ry: 0 });
  const palette = PALETTES[variant] || PALETTES.gold;
  const engravedText = plateText || (size === "lg" ? "SỬ KÝ" : palette.badgeText);

  function handleMouseMove(event) {
    if (!interactive) return;
    const rect = event.currentTarget.getBoundingClientRect();
    const x = (event.clientX - rect.left) / rect.width - 0.5;
    const y = (event.clientY - rect.top) / rect.height - 0.5;
    setTilt({
      rx: Number((-y * 22).toFixed(2)),
      ry: Number((x * 34).toFixed(2))
    });
  }

  function handleMouseLeave() {
    if (interactive) setTilt({ rx: 0, ry: 0 });
  }

  return (
    <div
      className={`trophy3d-stage trophy3d-${size} trophy3d-${variant}${interactive ? " is-interactive" : ""}`}
      onMouseMove={handleMouseMove}
      onMouseLeave={handleMouseLeave}
      role="img"
      aria-label={label}
      style={{ "--tilt-x": `${tilt.rx}deg`, "--tilt-y": `${tilt.ry}deg` }}
    >
      <span className="trophy3d-aura" style={{ "--trophy-glow": palette.glow }} aria-hidden="true" />
      <span className="trophy3d-sparkle s1" aria-hidden="true">✦</span>
      <span className="trophy3d-sparkle s2" aria-hidden="true">✦</span>
      <span className="trophy3d-sparkle s3" aria-hidden="true">✦</span>

      <div className="trophy3d-rig">
        <svg
          className="trophy3d-svg"
          viewBox="0 0 180 200"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
        >
          <defs>
            <linearGradient id={`cup-${uid}`} x1="34" y1="22" x2="146" y2="124" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor={palette.cupLight} />
              <stop offset="32%" stopColor={palette.cupMid} />
              <stop offset="72%" stopColor={palette.cupDark} />
              <stop offset="100%" stopColor={palette.cupMid} />
            </linearGradient>
            <linearGradient id={`rim-${uid}`} x1="45" y1="18" x2="135" y2="34" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor={palette.rimTop} />
              <stop offset="55%" stopColor={palette.rimDeep} />
              <stop offset="100%" stopColor={palette.cupLight} />
            </linearGradient>
            <linearGradient id={`handle-${uid}`} x1="20" y1="30" x2="160" y2="95" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor={palette.handleLight} />
              <stop offset="50%" stopColor={palette.cupMid} />
              <stop offset="100%" stopColor={palette.handleDark} />
            </linearGradient>
            <linearGradient id={`base-${uid}`} x1="44" y1="138" x2="136" y2="188" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor={palette.baseTop} />
              <stop offset="50%" stopColor={palette.baseMid} />
              <stop offset="100%" stopColor={palette.baseDark} />
            </linearGradient>
            <linearGradient id={`plate-${uid}`} x1="60" y1="154" x2="120" y2="174" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor={palette.plateTop} />
              <stop offset="100%" stopColor={palette.plateBottom} />
            </linearGradient>
            <linearGradient id={`shine-${uid}`} x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#ffffff" stopOpacity="0" />
              <stop offset="45%" stopColor="#ffffff" stopOpacity="0.6" />
              <stop offset="55%" stopColor="#ffffff" stopOpacity="0" />
            </linearGradient>
            <clipPath id={`cup-clip-${uid}`}>
              <path d="M48 26H132L126 78C123 102 108 117 90 119C72 117 57 102 54 78L48 26Z" />
            </clipPath>
          </defs>

          {/* Left & Right 3D Handles */}
          <path
            d="M49 34C30 34 22 47 24 65C26 81 39 91 57 91"
            stroke={`url(#handle-${uid})`}
            strokeWidth="9"
            strokeLinecap="round"
          />
          <path
            d="M49 36C33 36 27 48 29 63C30 76 41 85 55 86"
            stroke="#ffffff"
            strokeOpacity="0.4"
            strokeWidth="2.2"
            strokeLinecap="round"
          />
          <path
            d="M131 34C150 34 158 47 156 65C154 81 141 91 123 91"
            stroke={`url(#handle-${uid})`}
            strokeWidth="9"
            strokeLinecap="round"
          />
          <path
            d="M131 36C147 36 153 48 151 63C150 76 139 85 125 86"
            stroke="#ffffff"
            strokeOpacity="0.32"
            strokeWidth="2.2"
            strokeLinecap="round"
          />

          {/* Cup Body */}
          <path
            d="M48 26H132L126 78C123 102 108 117 90 119C72 117 57 102 54 78L48 26Z"
            fill={`url(#cup-${uid})`}
          />
          {/* Specular Side Highlight */}
          <path
            d="M55 30H69L65 78C64 95 71 108 81 114C69 109 60 95 58 78L55 30Z"
            fill="#ffffff"
            fillOpacity="0.38"
          />
          {/* Animated Shimmer Sweep */}
          <g clipPath={`url(#cup-clip-${uid})`}>
            <rect
              className="trophy3d-shimmer"
              x="-40"
              y="10"
              width="52"
              height="130"
              transform="rotate(20 90 70)"
              fill={`url(#shine-${uid})`}
            />
          </g>

          {/* Rim Lip */}
          <ellipse cx="90" cy="26" rx="44" ry="8" fill={`url(#rim-${uid})`} />
          <ellipse cx="90" cy="25" rx="38" ry="4.5" fill={palette.rimDeep} fillOpacity="0.55" />

          {/* Center Engraved Star Emblem */}
          <circle cx="90" cy="64" r="17" fill="#ffffff" fillOpacity="0.16" />
          <path
            d="M90 50L93.8 58.1L102.7 59.3L96.2 65.5L97.8 74.3L90 70L82.2 74.3L83.8 65.5L77.3 59.3L86.2 58.1L90 50Z"
            fill="#ffffff"
            fillOpacity="0.92"
          />

          {/* Sculpted Stem */}
          <path
            d="M80 117H100L97 137H83L80 117Z"
            fill={`url(#cup-${uid})`}
          />
          <ellipse cx="90" cy="126" rx="14" ry="4.5" fill={palette.cupLight} />
          <ellipse cx="90" cy="138" rx="22" ry="5.5" fill={`url(#cup-${uid})`} />

          {/* Pedestal */}
          <path d="M56 142H124L130 152H50L56 142Z" fill={palette.baseTop} />
          <rect x="44" y="151" width="92" height="29" rx="5" fill={`url(#base-${uid})`} />
          <rect x="38" y="179" width="104" height="10" rx="4" fill={palette.baseDark} />

          {/* Metallic Engraved Plate */}
          <rect x="61" y="157" width="58" height="16" rx="3.5" fill={`url(#plate-${uid})`} />
          <text
            x="90"
            y="168.5"
            textAnchor="middle"
            fill={palette.plateText}
            fontSize="9.5"
            fontWeight="800"
            fontFamily="Be Vietnam Pro, system-ui, sans-serif"
            letterSpacing="0.6"
          >
            {engravedText}
          </text>
        </svg>
      </div>

      <span className="trophy3d-shadow" aria-hidden="true" />
    </div>
  );
}
