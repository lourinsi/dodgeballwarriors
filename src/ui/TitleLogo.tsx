import { useSyncExternalStore } from 'react';
import { gameSettings } from '../game/settings';

/** Concave four-point sparkle centred on (cx, cy) */
function sparklePath(cx: number, cy: number, r: number) {
  return `M${cx},${cy - r} Q${cx},${cy} ${cx + r},${cy} Q${cx},${cy} ${cx},${cy + r} Q${cx},${cy} ${cx - r},${cy} Q${cx},${cy} ${cx},${cy - r}Z`;
}

const SPARKLES: readonly { x: number; y: number; r: number; fill: string; delay: number }[] = [
  { x: 930, y: 192, r: 38, fill: 'url(#tl-spark-gold)', delay: 0 },
  { x: 972, y: 252, r: 22, fill: 'url(#tl-spark-blue)', delay: 0.9 },
  { x: 515, y: 268, r: 22, fill: 'url(#tl-spark-pink)', delay: 0.4 },
  { x: 312, y: 386, r: 28, fill: 'url(#tl-spark-blue)', delay: 1.3 },
  { x: 290, y: 446, r: 13, fill: 'url(#tl-spark-gold)', delay: 0.6 },
];

/** One logo word: dark 3D lip, outline, then the gradient face */
function LogoWord({
  text,
  x,
  y,
  size,
  length,
  face,
  outline,
  lip,
  stroke,
  depth,
}: {
  text: string;
  x: number;
  y: number;
  size: number;
  length: number;
  face: string;
  outline: string;
  lip: string;
  stroke: number;
  depth: number;
}) {
  const common = {
    x,
    fontSize: size,
    textLength: length,
    lengthAdjust: 'spacingAndGlyphs' as const,
    strokeLinejoin: 'round' as const,
  };
  return (
    <g>
      <text {...common} y={y + depth} fill={lip} stroke={lip} strokeWidth={stroke}>
        {text}
      </text>
      <text {...common} y={y} fill={outline} stroke={outline} strokeWidth={stroke}>
        {text}
      </text>
      <text {...common} y={y} fill={face}>
        {text}
      </text>
    </g>
  );
}

/**
 * Main-menu title: winged dodgeball mascot, sparkles and the three-tone
 * "DODGE BALL / WARRIORS" wordmark. Drawn in one SVG so the layering stays
 * identical at every screen size.
 */
export function TitleLogo({ className = '' }: { className?: string }) {
  const { lessAnimation } = useSyncExternalStore(gameSettings.subscribe, gameSettings.getSnapshot);

  return (
    <div className={`title-logo-wrap ${className}`} data-calm={lessAnimation ? '1' : '0'}>
      <svg
        viewBox="270 140 910 440"
        role="img"
        aria-label="Dodge Ball Warriors"
        className="title-logo-svg block h-auto w-full overflow-visible"
      >
        <defs>
          <radialGradient id="tl-glow" cx="0.5" cy="0.5" r="0.5">
            <stop offset="0" stopColor="#ffbe55" stopOpacity="0.22" />
            <stop offset="1" stopColor="#ffbe55" stopOpacity="0" />
          </radialGradient>
          <radialGradient id="tl-ball" cx="0.36" cy="0.3" r="0.75">
            <stop offset="0" stopColor="#ff9a94" />
            <stop offset="0.45" stopColor="#f6504f" />
            <stop offset="1" stopColor="#c8283a" />
          </radialGradient>
          <linearGradient id="tl-wing" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#ffffff" />
            <stop offset="1" stopColor="#c9e6fb" />
          </linearGradient>
          <linearGradient id="tl-dodge" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#fffdf7" />
            <stop offset="0.55" stopColor="#fff0da" />
            <stop offset="1" stopColor="#f1cfa6" />
          </linearGradient>
          <linearGradient id="tl-ballword" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#ecf9ff" />
            <stop offset="0.5" stopColor="#a5dcfb" />
            <stop offset="1" stopColor="#5fb4ea" />
          </linearGradient>
          <linearGradient id="tl-warriors" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#fff7b8" />
            <stop offset="0.32" stopColor="#ffdc4c" />
            <stop offset="0.7" stopColor="#ffb62b" />
            <stop offset="1" stopColor="#f88f17" />
          </linearGradient>
          <radialGradient id="tl-spark-gold" cx="0.5" cy="0.5" r="0.5">
            <stop offset="0" stopColor="#fffbe0" />
            <stop offset="0.45" stopColor="#ffe27a" />
            <stop offset="1" stopColor="#f7b928" />
          </radialGradient>
          <radialGradient id="tl-spark-blue" cx="0.5" cy="0.5" r="0.5">
            <stop offset="0" stopColor="#f2fbff" />
            <stop offset="0.45" stopColor="#a7e2ff" />
            <stop offset="1" stopColor="#4fb3ef" />
          </radialGradient>
          <radialGradient id="tl-spark-pink" cx="0.5" cy="0.5" r="0.5">
            <stop offset="0" stopColor="#fff1f6" />
            <stop offset="0.45" stopColor="#ffb0c9" />
            <stop offset="1" stopColor="#f2709a" />
          </radialGradient>
        </defs>

        <ellipse cx="728" cy="400" rx="470" ry="210" fill="url(#tl-glow)" />

        {/* Winged mascot ball */}
        <g className="tl-mascot">
          {(
            [
              { key: 'l', transform: 'translate(646 252) scale(-1 1)' },
              { key: 'r', transform: 'translate(810 252)' },
            ] as const
          ).map((w) => (
            <g key={w.key} transform={w.transform}>
              <g className="tl-wing">
                <path
                  d="M-2,-14 C18,-44 54,-58 76,-52 C78,-34 70,-22 60,-17 C66,-5 58,8 44,8 C46,21 33,31 19,27 C11,34 0,32 -6,24 Z"
                  fill="url(#tl-wing)"
                  stroke="#87b4dc"
                  strokeWidth="4"
                  strokeLinejoin="round"
                />
                <path
                  d="M14,-14 C30,-20 44,-22 56,-19 M12,2 C24,0 34,-1 42,2"
                  fill="none"
                  stroke="#a8d2f2"
                  strokeWidth="4"
                  strokeLinecap="round"
                />
              </g>
            </g>
          ))}

          <circle cx="728" cy="242" r="92" fill="url(#tl-ball)" stroke="#b42235" strokeWidth="4" />
          {/* dodgeball seams */}
          <path d="M648,200 C672,232 672,262 650,292" fill="none" stroke="#ff8a86" strokeOpacity="0.55" strokeWidth="5" strokeLinecap="round" />
          <path d="M808,200 C784,232 784,262 806,292" fill="none" stroke="#ff8a86" strokeOpacity="0.55" strokeWidth="5" strokeLinecap="round" />
          <ellipse cx="688" cy="186" rx="26" ry="14" fill="#ffffff" opacity="0.55" transform="rotate(-28 688 186)" />
          <circle cx="716" cy="172" r="5" fill="#ffffff" opacity="0.6" />

          {/* face */}
          <ellipse cx="664" cy="266" rx="15" ry="9" fill="#ff8fa6" opacity="0.75" />
          <ellipse cx="792" cy="266" rx="15" ry="9" fill="#ff8fa6" opacity="0.75" />
          <g className="tl-eyes">
            <ellipse cx="689" cy="238" rx="10" ry="14" fill="#2b1214" />
            <ellipse cx="764" cy="238" rx="10" ry="14" fill="#2b1214" />
            <circle cx="692" cy="232" r="4" fill="#ffffff" />
            <circle cx="767" cy="232" r="4" fill="#ffffff" />
          </g>
          <path d="M708,258 Q726,262 744,258 Q742,286 726,287 Q710,286 708,258 Z" fill="#6e1a26" stroke="#5a1220" strokeWidth="3" strokeLinejoin="round" />
          <path d="M716,278 Q726,270 737,278 Q732,286 726,286 Q720,286 716,278 Z" fill="#ff7b8c" />
        </g>

        {/* Sparkles, heart and plus */}
        {SPARKLES.map((s, i) => (
          <path
            key={i}
            d={sparklePath(s.x, s.y, s.r)}
            fill={s.fill}
            className="tl-twinkle"
            style={{ animationDelay: `${s.delay}s` }}
          />
        ))}
        <g className="tl-twinkle" style={{ animationDelay: '1.6s' }} fill="#ffb5c8">
          <rect x="1099" y="296" width="10" height="32" rx="5" />
          <rect x="1088" y="307" width="32" height="10" rx="5" />
        </g>
        <path
          className="tl-heart"
          d="M1140,392 C1124,380 1114,370 1114,358 C1114,348 1122,342 1130,342 C1135,342 1138,345 1140,349 C1142,345 1145,342 1150,342 C1158,342 1166,348 1166,358 C1166,370 1156,380 1140,392 Z"
          fill="#ff86a6"
          stroke="#f26a90"
          strokeWidth="2"
          transform="rotate(14 1140 366)"
        />

        {/* Wordmark */}
        <g fontFamily="Fredoka, 'Arial Rounded MT Bold', 'Arial Black', system-ui, sans-serif" fontWeight={700} paintOrder="stroke">
          <LogoWord text="DODGE" x={374} y={410} size={150} length={396} face="url(#tl-dodge)" outline="#a85f34" lip="#6a3118" stroke={16} depth={12} />
          <LogoWord text="BALL" x={801} y={410} size={150} length={286} face="url(#tl-ballword)" outline="#2c78c2" lip="#1a4b88" stroke={16} depth={12} />
          <LogoWord text="WARRIORS" x={338} y={548} size={205} length={786} face="url(#tl-warriors)" outline="#e2740f" lip="#a3430a" stroke={20} depth={15} />
        </g>
      </svg>
    </div>
  );
}
