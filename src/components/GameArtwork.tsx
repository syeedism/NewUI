import type { PlayableGameId } from '../types/game';
import {
  TrendingUp,
  Dices,
  Bomb,
  Triangle,
  Zap,
  Grid3x3,
  Castle,
  ArrowUpDown,
  Coins,
  CircleDot,
  Spade,
  Disc,
  Footprints,
  Wind,
  SlidersHorizontal,
  Target,
  Waypoints,
  Crosshair,
  Hammer,
  Search,
  PackageOpen,
  Feather,
  Orbit,
  AlignVerticalJustifyCenter,
  Flame,
  Scissors,
} from 'lucide-react';

export function GameIcon({ id, className = 'w-4 h-4' }: { id: PlayableGameId; className?: string }) {
  switch (id) {
    case 'crash': return <TrendingUp className={className} />;
    case 'dice': return <Dices className={className} />;
    case 'mines': return <Bomb className={className} />;
    case 'plinko': return <Triangle className={className} />;
    case 'limbo': return <Zap className={className} />;
    case 'keno': return <Grid3x3 className={className} />;
    case 'tower': return <Castle className={className} />;
    case 'hilo': return <ArrowUpDown className={className} />;
    case 'coinflip': return <Coins className={className} />;
    case 'wheel': return <CircleDot className={className} />;
    case 'blackjack': return <Spade className={className} />;
    case 'roulette': return <Disc className={className} />;
    case 'chicken': return <Footprints className={className} />;
    case 'pump': return <Wind className={className} />;
    case 'slide': return <SlidersHorizontal className={className} />;
    case 'darts': return <Target className={className} />;
    case 'snakes': return <Waypoints className={className} />;
    case 'russian': return <Crosshair className={className} />;
    case 'moles': return <Hammer className={className} />;
    case 'cashhunt': return <Search className={className} />;
    case 'packs': return <PackageOpen className={className} />;
    case 'flappy': return <Feather className={className} />;
    case 'marblerace': return <Orbit className={className} />;
    case 'lines': return <AlignVerticalJustifyCenter className={className} />;
    case 'blitz': return <Flame className={className} />;
    case 'slice': return <Scissors className={className} />;
  }
}

/**
 * Custom editorial inline SVG card art for every game without a raster generated image.
 * Built strictly in our smoked espresso, brushed brass/gold, bone ivory, jade & crimson palette.
 */
export function GameArtworkSvg({ id }: { id: PlayableGameId }) {
  return (
    <svg viewBox="0 0 280 210" className="w-full h-full block" aria-hidden="true">
      <defs>
        <radialGradient id={`glow-${id}`} cx="62%" cy="44%" r="65%">
          <stop offset="0%" stopColor="#E5A93C" stopOpacity="0.22" />
          <stop offset="100%" stopColor="#171512" stopOpacity="0" />
        </radialGradient>
        <linearGradient id={`gold-${id}`} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#F5C970" />
          <stop offset="100%" stopColor="#A9741B" />
        </linearGradient>
      </defs>
      <rect width="280" height="210" fill="#171512" />
      <rect width="280" height="210" fill={`url(#glow-${id})`} />
      {/* Subtle architectural grid */}
      <path d="M0 52H280 M0 105H280 M0 158H280 M70 0V210 M140 0V210 M210 0V210" stroke="#26221D" strokeWidth="1" />

      {id === 'dice' && (
        <g transform="translate(88, 52)">
          <rect x="0" y="18" width="66" height="66" rx="12" fill="#23201C" stroke="#E5A93C" strokeWidth="2" transform="rotate(-12 33 51)" />
          <circle cx="20" cy="37" r="4" fill="#F4F0E8" transform="rotate(-12 33 51)" />
          <circle cx="46" cy="37" r="4" fill="#F4F0E8" transform="rotate(-12 33 51)" />
          <circle cx="33" cy="51" r="4" fill="#E5A93C" transform="rotate(-12 33 51)" />
          <circle cx="20" cy="65" r="4" fill="#F4F0E8" transform="rotate(-12 33 51)" />
          <circle cx="46" cy="65" r="4" fill="#F4F0E8" transform="rotate(-12 33 51)" />
          <rect x="44" y="34" width="60" height="60" rx="12" fill={`url(#gold-${id})`} transform="rotate(11 74 64)" />
          <circle cx="62" cy="52" r="4" fill="#11100E" transform="rotate(11 74 64)" />
          <circle cx="86" cy="76" r="4" fill="#11100E" transform="rotate(11 74 64)" />
          <circle cx="74" cy="64" r="4" fill="#11100E" transform="rotate(11 74 64)" />
        </g>
      )}

      {id === 'limbo' && (
        <g>
          <path d="M56 154 L126 118 L156 130 L226 52" fill="none" stroke={`url(#gold-${id})`} strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" />
          <polygon points="226,52 204,56 220,74" fill="#F5C970" />
          <line x1="48" y1="88" x2="232" y2="88" stroke="#2EC486" strokeWidth="1.5" strokeDasharray="5 5" />
          <text x="140" y="168" textAnchor="middle" fill="#F4F0E8" fontSize="30" fontFamily="Outfit" fontWeight="700">12.40×</text>
        </g>
      )}

      {id === 'keno' && (
        <g transform="translate(66, 36)">
          {Array.from({ length: 20 }, (_, i) => {
            const x = (i % 5) * 30;
            const y = Math.floor(i / 5) * 34;
            const hit = i === 2 || i === 6 || i === 13 || i === 17;
            const pick = i === 8 || i === 11;
            return (
              <rect
                key={i}
                x={x}
                y={y}
                width="24"
                height="26"
                rx="5"
                fill={hit ? '#E5A93C' : pick ? '#2EC486' : '#24211D'}
                stroke={hit ? '#F5C970' : '#332E27'}
                strokeWidth="1.5"
              />
            );
          })}
        </g>
      )}

      {id === 'tower' && (
        <g transform="translate(88, 28)">
          {[0, 1, 2, 3, 4].map((row) => (
            <g key={row} transform={`translate(0, ${row * 30})`}>
              {[0, 1, 2].map((col) => {
                const active = (row === 4 && col === 1) || (row === 3 && col === 2) || (row === 2 && col === 0);
                return (
                  <rect
                    key={col}
                    x={col * 36}
                    y={0}
                    width="30"
                    height="24"
                    rx="5"
                    fill={active ? '#E5A93C' : '#24211D'}
                    stroke={active ? '#F5C970' : '#353029'}
                    strokeWidth="1.5"
                  />
                );
              })}
            </g>
          ))}
        </g>
      )}

      {id === 'hilo' && (
        <g transform="translate(80, 38)">
          <rect x="0" y="14" width="68" height="96" rx="8" fill="#23201C" stroke="#433D34" strokeWidth="2" transform="rotate(-10 34 62)" />
          <text x="20" y="54" fill="#A39A8C" fontSize="22" fontFamily="Outfit" fontWeight="700" transform="rotate(-10 34 62)">7♠</text>
          <rect x="52" y="10" width="68" height="96" rx="8" fill="#F4F0E8" stroke="#E5A93C" strokeWidth="2" transform="rotate(8 86 58)" />
          <text x="72" y="56" fill="#11100E" fontSize="24" fontFamily="Outfit" fontWeight="700" transform="rotate(8 86 58)">A</text>
          <text x="88" y="88" fill="#E55B4D" fontSize="24" transform="rotate(8 86 58)">♦</text>
        </g>
      )}

      {id === 'coinflip' && (
        <g transform="translate(140, 105)">
          <ellipse cx="0" cy="48" rx="42" ry="8" fill="#0B0A08" opacity="0.65" />
          <circle r="48" fill={`url(#gold-${id})`} stroke="#F7D88A" strokeWidth="3" />
          <circle r="38" fill="none" stroke="#8C5F15" strokeWidth="1.5" strokeDasharray="4 3" />
          <polygon points="0,-20 6,-6 21,-6 9,3 14,17 0,9 -14,17 -9,3 -21,-6 -6,-6" fill="#11100E" />
        </g>
      )}

      {id === 'wheel' && (
        <g transform="translate(140, 108)">
          <circle r="62" fill="#23201C" stroke="#E5A93C" strokeWidth="3" />
          {[0, 1, 2, 3, 4, 5, 6, 7].map((i) => {
            const a1 = (i * Math.PI) / 4;
            const a2 = ((i + 1) * Math.PI) / 4;
            const x1 = Math.cos(a1) * 58;
            const y1 = Math.sin(a1) * 58;
            const x2 = Math.cos(a2) * 58;
            const y2 = Math.sin(a2) * 58;
            const fill = i === 0 ? '#E5A93C' : i % 3 === 0 ? '#2EC486' : i % 2 === 0 ? '#2E2A24' : '#3B342C';
            return <path key={i} d={`M0 0 L${x1} ${y1} A58 58 0 0 1 ${x2} ${y2} Z`} fill={fill} stroke="#151310" strokeWidth="1.5" />;
          })}
          <circle r="14" fill="#151310" stroke="#E5A93C" strokeWidth="2.5" />
          <polygon points="0,-54 -8,-72 8,-72" fill="#F4F0E8" />
        </g>
      )}

      {id === 'roulette' && (
        <g transform="translate(140, 105)">
          <circle r="66" fill="#3D2618" stroke="#E5A93C" strokeWidth="3" />
          <circle r="54" fill="#141210" stroke="#B88022" strokeWidth="1.5" />
          {Array.from({ length: 12 }, (_, i) => {
            const a1 = (i * Math.PI) / 6;
            const a2 = ((i + 1) * Math.PI) / 6;
            const fill = i === 0 ? '#2EC486' : i % 2 === 0 ? '#C84336' : '#24211D';
            return (
              <path
                key={i}
                d={`M0 0 L${Math.cos(a1) * 52} ${Math.sin(a1) * 52} A52 52 0 0 1 ${Math.cos(a2) * 52} ${Math.sin(a2) * 52} Z`}
                fill={fill}
                stroke="#11100E"
                strokeWidth="1"
              />
            );
          })}
          <circle r="24" fill="#1F1B17" stroke="#E5A93C" strokeWidth="2" />
          <circle cx="34" cy="-22" r="5" fill="#F4F0E8" />
        </g>
      )}

      {id === 'chicken' && (
        <g transform="translate(36, 36)">
          {[0, 1, 2, 3].map((lane) => (
            <g key={lane} transform={`translate(${lane * 54}, 0)`}>
              <rect x="0" y="0" width="44" height="138" rx="6" fill="#1E1C18" stroke="#2D2923" />
              <line x1="22" y1="8" x2="22" y2="130" stroke="#3B362D" strokeDasharray="8 8" strokeWidth="2" />
            </g>
          ))}
          <circle cx="22" cy="86" r="15" fill={`url(#gold-${id})`} />
          <circle cx="26" cy="82" r="2.5" fill="#11100E" />
          <polygon points="35,84 44,87 35,91" fill="#E55B4D" />
          <rect x="116" y="24" width="32" height="50" rx="6" fill="#E55B4D" />
          <rect x="121" y="32" width="22" height="10" rx="2" fill="#11100E" />
        </g>
      )}

      {id === 'pump' && (
        <g transform="translate(140, 100)">
          <line x1="0" y1="54" x2="0" y2="82" stroke="#A39A8C" strokeWidth="2" />
          <ellipse cx="0" cy="-6" rx="44" ry="54" fill={`url(#gold-${id})`} stroke="#F7D88A" strokeWidth="2" />
          <ellipse cx="-14" cy="-24" rx="10" ry="18" fill="#FFF8E6" opacity="0.3" transform="rotate(-18 -14 -24)" />
          <polygon points="-7,47 7,47 4,55 -4,55" fill="#B88022" />
        </g>
      )}

      {id === 'slide' && (
        <g transform="translate(0, 74)">
          {[1.4, 2.1, 8.5, 1.2, 4.0].map((v, i) => (
            <g key={i} transform={`translate(${12 + i * 54}, 0)`}>
              <rect
                width="46"
                height="62"
                rx="8"
                fill={i === 2 ? '#E5A93C' : '#23201C'}
                stroke={i === 2 ? '#F7D88A' : '#353029'}
                strokeWidth="2"
              />
              <text
                x="23"
                y="37"
                textAnchor="middle"
                fill={i === 2 ? '#11100E' : '#F4F0E8'}
                fontSize="13"
                fontFamily="JetBrains Mono"
                fontWeight="700"
              >
                {v}×
              </text>
            </g>
          ))}
          <polygon points="140,-14 132,-26 148,-26" fill="#F4F0E8" />
          <line x1="140" y1="-10" x2="140" y2="74" stroke="#E5A93C" strokeWidth="2" />
        </g>
      )}

      {id === 'darts' && (
        <g transform="translate(140, 105)">
          <circle r="62" fill="#2A251F" stroke="#433D34" strokeWidth="2" />
          <circle r="46" fill="#3D352B" />
          <circle r="31" fill="#B88022" />
          <circle r="17" fill="#2EC486" />
          <circle r="8" fill="#E5A93C" />
          <line x1="6" y1="-6" x2="54" y2="-48" stroke="#F4F0E8" strokeWidth="3" strokeLinecap="round" />
          <polygon points="54,-48 64,-42 52,-36" fill="#E55B4D" />
        </g>
      )}

      {id === 'snakes' && (
        <g transform="translate(68, 42)">
          <rect x="0" y="0" width="144" height="126" rx="14" fill="none" stroke="#3B352C" strokeWidth="14" />
          {[0, 1, 2, 3].map((i) => (
            <circle key={`t-${i}`} cx={18 + i * 36} cy={0} r="10" fill={i === 2 ? '#E55B4D' : '#23201C'} stroke="#E5A93C" strokeWidth="2" />
          ))}
          {[0, 1, 2, 3].map((i) => (
            <circle key={`b-${i}`} cx={18 + i * 36} cy={126} r="10" fill={i === 1 ? '#2EC486' : '#23201C'} stroke="#E5A93C" strokeWidth="2" />
          ))}
          <text x="72" y="70" textAnchor="middle" fill="#E5A93C" fontSize="22" fontFamily="Outfit" fontWeight="700">2D6</text>
        </g>
      )}

      {id === 'russian' && (
        <g transform="translate(140, 105)">
          <circle r="58" fill="#24211D" stroke="#E5A93C" strokeWidth="3" />
          {[0, 1, 2, 3, 4, 5].map((i) => {
            const a = (i * Math.PI) / 3 - Math.PI / 2;
            const cx = Math.cos(a) * 32;
            const cy = Math.sin(a) * 32;
            return (
              <circle
                key={i}
                cx={cx}
                cy={cy}
                r="14"
                fill={i === 0 ? '#E55B4D' : '#11100E'}
                stroke={i === 0 ? '#F29A90' : '#433D34'}
                strokeWidth="2"
              />
            );
          })}
          <circle r="9" fill="#E5A93C" />
        </g>
      )}

      {id === 'moles' && (
        <g transform="translate(68, 36)">
          {Array.from({ length: 9 }, (_, i) => {
            const x = (i % 3) * 52;
            const y = Math.floor(i / 3) * 48;
            const lit = i === 1 || i === 4;
            return (
              <g key={i} transform={`translate(${x}, ${y})`}>
                <ellipse cx="20" cy="28" rx="20" ry="11" fill="#0C0B09" stroke="#3B352C" strokeWidth="1.5" />
                {lit && <circle cx="20" cy="18" r="11" fill={`url(#gold-${id})`} stroke="#F7D88A" strokeWidth="1.5" />}
              </g>
            );
          })}
        </g>
      )}

      {id === 'cashhunt' && (
        <g transform="translate(74, 38)">
          {[0, 1, 2, 3].map((r) =>
            [0, 1, 2, 3].map((c) => (
              <circle
                key={`${r}-${c}`}
                cx={c * 44}
                cy={r * 42}
                r="14"
                fill={r === 1 && c === 2 ? '#E5A93C' : '#24211D'}
                stroke={r === 1 && c === 2 ? '#F7D88A' : '#3B352C'}
                strokeWidth="2"
              />
            ))
          )}
          <circle cx="88" cy="42" r="22" fill="none" stroke="#E55B4D" strokeWidth="2" />
          <line x1="60" y1="42" x2="116" y2="42" stroke="#E55B4D" strokeWidth="1.5" />
          <line x1="88" y1="14" x2="88" y2="70" stroke="#E55B4D" strokeWidth="1.5" />
        </g>
      )}

      {id === 'packs' && (
        <g transform="translate(96, 32)">
          <rect x="0" y="0" width="88" height="146" rx="10" fill="#23201C" stroke={`url(#gold-${id})`} strokeWidth="3" />
          <path d="M0 24 L88 24 M0 122 L88 122" stroke="#E5A93C" strokeWidth="1.5" strokeDasharray="4 4" />
          <polygon points="44,44 62,73 44,102 26,73" fill={`url(#gold-${id})`} />
        </g>
      )}

      {id === 'flappy' && (
        <g>
          <rect x="172" y="0" width="32" height="72" rx="4" fill="#3B3328" stroke="#E5A93C" strokeWidth="1.5" />
          <rect x="172" y="138" width="32" height="72" rx="4" fill="#3B3328" stroke="#E5A93C" strokeWidth="1.5" />
          <circle cx="104" cy="105" r="18" fill={`url(#gold-${id})`} />
          <path d="M90 105 Q100 94 110 105" fill="#11100E" opacity="0.25" />
          <polygon points="120,101 134,106 120,111" fill="#E55B4D" />
          <circle cx="112" cy="99" r="3" fill="#11100E" />
        </g>
      )}

      {id === 'marblerace' && (
        <g>
          <path d="M24 52 C110 52, 120 156, 256 156" fill="none" stroke="#2D2821" strokeWidth="34" strokeLinecap="round" />
          <path d="M24 52 C110 52, 120 156, 256 156" fill="none" stroke="#433B30" strokeWidth="2" strokeDasharray="8 8" />
          <circle cx="84" cy="60" r="11" fill="#2EC486" />
          <circle cx="128" cy="100" r="11" fill="#E55B4D" />
          <circle cx="176" cy="138" r="12" fill="#E5A93C" stroke="#F7D88A" strokeWidth="1.5" />
          <circle cx="216" cy="154" r="11" fill="#F4F0E8" />
        </g>
      )}

      {id === 'lines' && (
        <g transform="translate(82, 34)">
          {[42, 108, 72].map((y, i) => (
            <g key={i} transform={`translate(${i * 48}, 0)`}>
              <rect x="8" y="0" width="12" height="142" rx="6" fill="#26221D" stroke="#3B352C" />
              <rect x="8" y={y} width="12" height={142 - y} rx="6" fill={i === 1 ? '#2EC486' : '#E5A93C'} />
              <circle cx="14" cy={y} r="10" fill="#F4F0E8" stroke="#E5A93C" strokeWidth="2.5" />
            </g>
          ))}
        </g>
      )}

      {id === 'blitz' && (
        <g transform="translate(36, 62)">
          <rect x="0" y="28" width="208" height="24" rx="12" fill="#23201C" stroke="#3B352C" strokeWidth="1.5" />
          <rect x="0" y="28" width="146" height="24" rx="12" fill={`url(#gold-${id})`} />
          <line x1="128" y1="12" x2="128" y2="68" stroke="#2EC486" strokeWidth="3" />
          <text x="104" y="102" textAnchor="middle" fill="#F4F0E8" fontSize="22" fontFamily="JetBrains Mono" fontWeight="700">2.84×</text>
        </g>
      )}

      {id === 'slice' && (
        <g transform="translate(140, 105)">
          <path d="M-40 -10 A42 42 0 0 1 32 -28 Z" fill={`url(#gold-${id})`} transform="translate(-8, -8)" />
          <path d="M-32 28 A42 42 0 0 0 40 10 Z" fill="#B88022" transform="translate(8, 8)" />
          <line x1="-68" y1="38" x2="68" y2="-38" stroke="#F4F0E8" strokeWidth="4" strokeLinecap="round" />
        </g>
      )}
    </svg>
  );
}
