/**
 * Ornate SVG shield crest buttons for the main menu:
 * - SoloCrest: indigo/purple shield with robot mascot, "VS AI" ribbon & "PLAY SOLO"
 * - PvpCrest: crimson/gold shield with winged dodgeball mascot, "PVP" ribbon, "PLAY PVP" & LIVE badge
 */

function starPath(cx: number, cy: number, outer: number, inner: number): string {
  const pts: string[] = [];
  for (let i = 0; i < 10; i++) {
    const r = i % 2 === 0 ? outer : inner;
    const a = -Math.PI / 2 + (i * Math.PI) / 5;
    pts.push(`${(cx + Math.cos(a) * r).toFixed(1)},${(cy + Math.sin(a) * r).toFixed(1)}`);
  }
  return `M${pts.join('L')}Z`;
}

function sparkle(cx: number, cy: number, r: number): string {
  return `M${cx},${cy - r} Q${cx},${cy} ${cx + r},${cy} Q${cx},${cy} ${cx},${cy + r} Q${cx},${cy} ${cx - r},${cy} Q${cx},${cy} ${cx},${cy - r}Z`;
}

const SHIELD_OUTER =
  'M 36,34 L 224,34 Q 238,34 238,48 L 238,162 Q 238,204 130,236 Q 22,204 22,162 L 22,48 Q 22,34 36,34 Z';
const SHIELD_INNER =
  'M 44,44 L 216,44 Q 226,44 226,54 L 226,158 Q 226,193 130,222 Q 34,193 34,158 L 34,54 Q 34,44 44,44 Z';

export function SoloCrest({ onClick }: { onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label="VS AI — Play Solo"
      className="group relative flex-1 cursor-pointer select-none transition-transform duration-150 hover:-translate-y-1 hover:brightness-105 active:translate-y-1 active:scale-[0.97]"
    >
      <svg viewBox="0 0 260 250" className="block h-auto w-full overflow-visible drop-shadow-[0_10px_14px_rgba(0,0,0,0.55)]">
        <defs>
          <linearGradient id="solo-rim" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#818cf8" />
            <stop offset="0.55" stopColor="#4f57a8" />
            <stop offset="0.82" stopColor="#c97a4b" />
            <stop offset="1" stopColor="#ea7f3b" />
          </linearGradient>
          <linearGradient id="solo-fill" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#4c569d" />
            <stop offset="0.55" stopColor="#353d7a" />
            <stop offset="1" stopColor="#262c5c" />
          </linearGradient>
          <linearGradient id="solo-ribbon" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#727de0" />
            <stop offset="0.5" stopColor="#525cc4" />
            <stop offset="1" stopColor="#38409b" />
          </linearGradient>
          <linearGradient id="solo-tail" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#4850ad" />
            <stop offset="1" stopColor="#2b3178" />
          </linearGradient>
          <linearGradient id="solo-bot" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#f1f5f9" />
            <stop offset="1" stopColor="#94a3b8" />
          </linearGradient>
        </defs>

        {/* Outer sparkles */}
        <path d={sparkle(182, 18, 9)} fill="#fde047" />
        <path d={sparkle(16, 108, 7)} fill="#fde047" />
        <circle cx="242" cy="96" r="3" fill="#a5b4fc" />

        {/* Shield base + inner panel */}
        <path d={SHIELD_OUTER} fill="url(#solo-rim)" stroke="#1e2246" strokeWidth="6" strokeLinejoin="round" />
        <path d={SHIELD_INNER} fill="url(#solo-fill)" stroke="#93a3f8" strokeOpacity="0.45" strokeWidth="3" />
        {/* Top subtle gloss */}
        <path d="M 46,48 L 214,48 Q 220,48 220,56 L 220,96 Q 130,82 40,96 L 40,56 Q 40,48 46,48 Z" fill="#ffffff" opacity="0.09" />

        {/* Left star & right target icon */}
        <path d={starPath(62, 74, 14, 6.5)} fill="#fbbf24" stroke="#78350f" strokeWidth="2.5" strokeLinejoin="round" />
        <g transform="translate(196, 74)" stroke="#f87171" strokeWidth="3" fill="none">
          <circle r="12" />
          <circle r="5" />
          <line x1="0" y1="-17" x2="0" y2="-9" strokeLinecap="round" />
          <line x1="0" y1="9" x2="0" y2="17" strokeLinecap="round" />
          <line x1="-17" y1="0" x2="-9" y2="0" strokeLinecap="round" />
          <line x1="9" y1="0" x2="17" y2="0" strokeLinecap="round" />
        </g>

        {/* Cute Robot Mascot */}
        <g transform="translate(130, 62)">
          {/* Antenna */}
          <line x1="0" y1="-26" x2="0" y2="-40" stroke="#94a3b8" strokeWidth="4" strokeLinecap="round" />
          <circle cx="0" cy="-44" r="6" fill="#ef4444" stroke="#7f1d1d" strokeWidth="2" />
          <circle cx="-1.5" cy="-46" r="2" fill="#fecaca" />
          {/* Ears */}
          <rect x="-40" y="-12" width="9" height="22" rx="4" fill="#94a3b8" stroke="#1e293b" strokeWidth="3" />
          <rect x="31" y="-12" width="9" height="22" rx="4" fill="#94a3b8" stroke="#1e293b" strokeWidth="3" />
          {/* Head */}
          <rect x="-33" y="-26" width="66" height="54" rx="14" fill="url(#solo-bot)" stroke="#1e293b" strokeWidth="4" />
          {/* Face visor */}
          <rect x="-24" y="-17" width="48" height="24" rx="8" fill="#1e293b" />
          {/* Eyes */}
          <circle cx="-11" cy="-5" r="5" fill="#e0f2fe" />
          <circle cx="11" cy="-5" r="5" fill="#e0f2fe" />
          <circle cx="-9.5" cy="-6.5" r="1.8" fill="#ffffff" />
          <circle cx="12.5" cy="-6.5" r="1.8" fill="#ffffff" />
          {/* Mouth grill */}
          <rect x="-15" y="13" width="30" height="8" rx="4" fill="#cbd5e1" stroke="#334155" strokeWidth="2" />
          <line x1="-6" y1="13" x2="-6" y2="21" stroke="#475569" strokeWidth="2" />
          <line x1="0" y1="13" x2="0" y2="21" stroke="#475569" strokeWidth="2" />
          <line x1="6" y1="13" x2="6" y2="21" stroke="#475569" strokeWidth="2" />
        </g>

        {/* Ribbon tails */}
        <path d="M 4,116 L 34,110 L 34,158 L 6,162 L 18,139 Z" fill="url(#solo-tail)" stroke="#1e2246" strokeWidth="4" strokeLinejoin="round" />
        <path d="M 256,116 L 226,110 L 226,158 L 254,162 L 242,139 Z" fill="url(#solo-tail)" stroke="#1e2246" strokeWidth="4" strokeLinejoin="round" />

        {/* Main Ribbon */}
        <path
          d="M 20,104 Q 130,90 240,104 L 236,154 Q 130,140 24,154 Z"
          fill="url(#solo-ribbon)"
          stroke="#1e2246"
          strokeWidth="5"
          strokeLinejoin="round"
        />
        <path
          d="M 26,109 Q 130,96 234,109"
          fill="none"
          stroke="#c7d2fe"
          strokeOpacity="0.65"
          strokeWidth="3"
          strokeLinecap="round"
        />

        {/* Ribbon Text: VS AI */}
        <text
          x="130"
          y="138"
          textAnchor="middle"
          fontFamily="Fredoka, 'Arial Rounded MT Bold', system-ui, sans-serif"
          fontWeight={700}
          fontSize="40"
          letterSpacing="1.5"
          fill="#ffffff"
          stroke="#1e2246"
          strokeWidth="8"
          strokeLinejoin="round"
          paintOrder="stroke"
        >
          VS AI
        </text>

        {/* Subtitle: PLAY SOLO */}
        <text
          x="130"
          y="181"
          textAnchor="middle"
          fontFamily="Fredoka, 'Arial Rounded MT Bold', system-ui, sans-serif"
          fontWeight={700}
          fontSize="21"
          letterSpacing="1"
          fill="#f8fafc"
          stroke="#1e2246"
          strokeWidth="5"
          strokeLinejoin="round"
          paintOrder="stroke"
        >
          PLAY SOLO
        </text>

        {/* Bottom gold star */}
        <path d={starPath(130, 204, 12, 5.5)} fill="#fbbf24" stroke="#78350f" strokeWidth="2.5" strokeLinejoin="round" />
      </svg>
    </button>
  );
}

export function PvpCrest({ onClick }: { onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label="PVP — Play PVP"
      className="group relative flex-1 cursor-pointer select-none transition-transform duration-150 hover:-translate-y-1 hover:brightness-105 active:translate-y-1 active:scale-[0.97]"
    >
      <svg viewBox="0 0 260 250" className="block h-auto w-full overflow-visible drop-shadow-[0_10px_14px_rgba(0,0,0,0.55)]">
        <defs>
          <linearGradient id="pvp-rim" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#fef08a" />
            <stop offset="0.45" stopColor="#f59e0b" />
            <stop offset="1" stopColor="#b45309" />
          </linearGradient>
          <linearGradient id="pvp-fill" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#dc2626" />
            <stop offset="0.55" stopColor="#b91c1c" />
            <stop offset="1" stopColor="#7f1d1d" />
          </linearGradient>
          <linearGradient id="pvp-ribbon" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#fb923c" />
            <stop offset="0.55" stopColor="#ea580c" />
            <stop offset="1" stopColor="#b91c1c" />
          </linearGradient>
          <linearGradient id="pvp-tail" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#c2410c" />
            <stop offset="1" stopColor="#7c2d12" />
          </linearGradient>
          <radialGradient id="pvp-ball" cx="0.36" cy="0.3" r="0.75">
            <stop offset="0" stopColor="#ff9a94" />
            <stop offset="0.48" stopColor="#f6504f" />
            <stop offset="1" stopColor="#be123c" />
          </radialGradient>
          <linearGradient id="pvp-text" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#fef9c3" />
            <stop offset="0.55" stopColor="#fde047" />
            <stop offset="1" stopColor="#f59e0b" />
          </linearGradient>
        </defs>

        {/* Confetti specks */}
        <rect x="46" y="14" width="10" height="5" rx="2" fill="#38bdf8" transform="rotate(-24 51 16)" />
        <rect x="196" y="12" width="10" height="5" rx="2" fill="#f472b6" transform="rotate(22 201 14)" />
        <rect x="26" y="216" width="10" height="5" rx="2" fill="#38bdf8" transform="rotate(-30 31 218)" />
        <rect x="220" y="218" width="10" height="5" rx="2" fill="#fb7185" transform="rotate(28 225 220)" />
        <path d={sparkle(16, 86, 8)} fill="#fef08a" />
        <path d={sparkle(242, 186, 8)} fill="#fde047" />

        {/* Shield base + inner panel */}
        <path d={SHIELD_OUTER} fill="url(#pvp-rim)" stroke="#63260b" strokeWidth="6" strokeLinejoin="round" />
        <path d={SHIELD_INNER} fill="url(#pvp-fill)" stroke="#fde047" strokeOpacity="0.6" strokeWidth="3" />
        {/* Top subtle gloss */}
        <path d="M 46,48 L 214,48 Q 220,48 220,56 L 220,96 Q 130,82 40,96 L 40,56 Q 40,48 46,48 Z" fill="#ffffff" opacity="0.11" />

        {/* Top center crown star */}
        <path d={starPath(130, 24, 19, 8.5)} fill="#fde047" stroke="#92400e" strokeWidth="3.5" strokeLinejoin="round" />

        {/* Side mini stars */}
        <path d={starPath(54, 62, 7.5, 3.5)} fill="#fde047" />
        <path d={starPath(206, 82, 7.5, 3.5)} fill="#fde047" />

        {/* Winged Cute Red Dodgeball Mascot */}
        <g transform="translate(130, 74)">
          {/* Left & Right Wings */}
          <path
            d="M -26,-2 C -38,-14 -54,-16 -62,-10 C -62,-2 -56,3 -50,4 C -54,10 -48,16 -39,14 C -36,19 -28,18 -24,12 Z"
            fill="#f8fafc"
            stroke="#93c5fd"
            strokeWidth="2.5"
            strokeLinejoin="round"
          />
          <path
            d="M 26,-2 C 38,-14 54,-16 62,-10 C 62,-2 56,3 50,4 C 54,10 48,16 39,14 C 36,19 28,18 24,12 Z"
            fill="#f8fafc"
            stroke="#93c5fd"
            strokeWidth="2.5"
            strokeLinejoin="round"
          />
          {/* Ball */}
          <circle r="31" fill="url(#pvp-ball)" stroke="#881337" strokeWidth="3" />
          <ellipse cx="-12" cy="-16" rx="9" ry="5" fill="#ffffff" opacity="0.55" transform="rotate(-28 -12 -16)" />
          {/* Cheeks + eyes + smile */}
          <ellipse cx="-18" cy="7" rx="5" ry="3" fill="#fda4af" opacity="0.75" />
          <ellipse cx="18" cy="7" rx="5" ry="3" fill="#fda4af" opacity="0.75" />
          <ellipse cx="-11" cy="-1" rx="3.4" ry="4.8" fill="#2b1214" />
          <ellipse cx="11" cy="-1" rx="3.4" ry="4.8" fill="#2b1214" />
          <circle cx="-10" cy="-3" r="1.4" fill="#ffffff" />
          <circle cx="12" cy="-3" r="1.4" fill="#ffffff" />
          <path d="M -6,6 Q 0,8 6,6 Q 5,15 0,15 Q -5,15 -6,6 Z" fill="#6e1a26" />
          <path d="M -3,12 Q 0,9 3,12 Q 2,15 0,15 Q -2,15 -3,12 Z" fill="#fb7185" />
        </g>

        {/* Ribbon tails */}
        <path d="M 4,116 L 34,110 L 34,158 L 6,162 L 18,139 Z" fill="url(#pvp-tail)" stroke="#63260b" strokeWidth="4" strokeLinejoin="round" />
        <path d="M 256,116 L 226,110 L 226,158 L 254,162 L 242,139 Z" fill="url(#pvp-tail)" stroke="#63260b" strokeWidth="4" strokeLinejoin="round" />

        {/* Main Ribbon */}
        <path
          d="M 20,104 Q 130,90 240,104 L 236,154 Q 130,140 24,154 Z"
          fill="url(#pvp-ribbon)"
          stroke="#63260b"
          strokeWidth="5"
          strokeLinejoin="round"
        />
        <path
          d="M 26,109 Q 130,96 234,109"
          fill="none"
          stroke="#fed7aa"
          strokeOpacity="0.75"
          strokeWidth="3"
          strokeLinecap="round"
        />

        {/* Ribbon Text: PVP */}
        <text
          x="130"
          y="138"
          textAnchor="middle"
          fontFamily="Fredoka, 'Arial Rounded MT Bold', system-ui, sans-serif"
          fontWeight={700}
          fontSize="42"
          letterSpacing="2"
          fill="url(#pvp-text)"
          stroke="#63260b"
          strokeWidth="8"
          strokeLinejoin="round"
          paintOrder="stroke"
        >
          PVP
        </text>

        {/* Subtitle: PLAY PVP */}
        <text
          x="130"
          y="181"
          textAnchor="middle"
          fontFamily="Fredoka, 'Arial Rounded MT Bold', system-ui, sans-serif"
          fontWeight={700}
          fontSize="21"
          letterSpacing="1"
          fill="#fef08a"
          stroke="#63260b"
          strokeWidth="5"
          strokeLinejoin="round"
          paintOrder="stroke"
        >
          PLAY PVP
        </text>

        {/* Three bottom stars */}
        <path d={starPath(100, 203, 9.5, 4.5)} fill="#fbbf24" stroke="#78350f" strokeWidth="2.2" strokeLinejoin="round" />
        <path d={starPath(130, 206, 12.5, 5.8)} fill="#fde047" stroke="#78350f" strokeWidth="2.5" strokeLinejoin="round" />
        <path d={starPath(160, 203, 9.5, 4.5)} fill="#fbbf24" stroke="#78350f" strokeWidth="2.2" strokeLinejoin="round" />
      </svg>
    </button>
  );
}
