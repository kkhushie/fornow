/**
 * Original, hand-built hero illustration — an abstract still life of
 * things people rent (camera, bicycle, tent), rendered as flat geometric
 * shapes in the brand palette. No photos, no third-party artwork.
 */
export default function HeroArt() {
  return (
    <svg viewBox="0 0 420 420" className="w-full max-w-md drop-shadow-2xl" aria-hidden="true">
      <defs>
        <radialGradient id="glow" cx="50%" cy="42%" r="60%">
          <stop offset="0%" stopColor="#fbd58b" stopOpacity="0.9" />
          <stop offset="100%" stopColor="#fbd58b" stopOpacity="0" />
        </radialGradient>
        <linearGradient id="gold" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#f6c35f" />
          <stop offset="100%" stopColor="#d98f22" />
        </linearGradient>
      </defs>

      <circle cx="210" cy="190" r="175" fill="url(#glow)" />
      <circle cx="210" cy="190" r="150" fill="#fff8e9" stroke="#f0dfb8" strokeWidth="2" />

      {/* bicycle wheel */}
      <g transform="translate(78,235)">
        <circle r="62" fill="none" stroke="#241a10" strokeWidth="6" />
        <circle r="62" fill="none" stroke="url(#gold)" strokeWidth="6" strokeDasharray="10 14" opacity="0.6" />
        <circle r="10" fill="#241a10" />
        {Array.from({ length: 8 }).map((_, i) => {
          const a = (i * Math.PI) / 4;
          return (
            <line key={i} x1="0" y1="0" x2={Math.cos(a) * 58} y2={Math.sin(a) * 58} stroke="#241a10" strokeWidth="2.5" />
          );
        })}
      </g>

      {/* camera */}
      <g transform="translate(205,110)">
        <rect x="-62" y="-6" width="124" height="80" rx="14" fill="#241a10" />
        <rect x="-30" y="-26" width="60" height="24" rx="8" fill="#241a10" />
        <circle cx="0" cy="34" r="30" fill="url(#gold)" />
        <circle cx="0" cy="34" r="19" fill="#241a10" />
        <circle cx="0" cy="34" r="11" fill="#3a2a17" />
        <circle cx="38" cy="10" r="5" fill="#f3a93b" />
      </g>

      {/* tent */}
      <g transform="translate(318,268)">
        <path d="M-46 36 L0 -40 L46 36 Z" fill="#241a10" />
        <path d="M-26 36 L0 -8 L26 36 Z" fill="#fff8e9" />
        <path d="M0 -8 L0 36" stroke="#241a10" strokeWidth="3" />
        <rect x="-52" y="33" width="104" height="7" rx="3.5" fill="#d98f22" />
      </g>

      {/* floating price / rating chips — the "premium SaaS" touch */}
      <g transform="translate(26,88)">
        <rect width="118" height="46" rx="23" fill="#ffffff" stroke="#ecdfc4" strokeWidth="1.5" />
        <circle cx="26" cy="23" r="12" fill="#e3f3e9" />
        <path d="M20 23 l4 4 8-8" fill="none" stroke="#1e7a4c" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
        <text x="48" y="19" fontSize="11" fontWeight="700" fill="#211609" fontFamily="Inter, sans-serif">
          DAIICT verified
        </text>
        <text x="48" y="33" fontSize="9.5" fill="#6f6253" fontFamily="Inter, sans-serif">
          Campus only
        </text>
      </g>

      <g transform="translate(252,330)">
        <rect width="132" height="50" rx="25" fill="#241a10" />
        <text x="18" y="22" fontSize="10.5" fill="#fbd58b" fontFamily="Inter, sans-serif">
          From
        </text>
        <text x="18" y="39" fontSize="16" fontWeight="800" fill="#fbf3e3" fontFamily="Bricolage Grotesque, sans-serif">
          ₹199/day
        </text>
        <circle cx="110" cy="25" r="16" fill="#f3a93b" />
        <polygon
          points="110,16 112.7,21.5 118.8,22.4 114.4,26.7 115.4,32.7 110,29.8 104.6,32.7 105.6,26.7 101.2,22.4 107.3,21.5"
          fill="#241a10"
        />
      </g>

      <circle cx="60" cy="330" r="5" fill="#f3a93b" />
      <circle cx="368" cy="96" r="4" fill="#d98f22" />
      <circle cx="30" cy="190" r="3.5" fill="#241a10" opacity="0.4" />
    </svg>
  );
}
