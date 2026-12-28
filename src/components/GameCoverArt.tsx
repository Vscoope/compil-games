import type { GameId } from '../lib/types';

/**
 * Clean editorial vector cover system across all 23 games.
 * Each card uses a muted matte surface, subtle architectural linework,
 * and a single crisp flat-vector emblem — zero AI renders or neon glow.
 */
export function GameCoverArt({ id, className = 'h-full w-full' }: { id: GameId; className?: string }) {
  switch (id) {
    case 'alleyloot':
      return (
        <svg viewBox="0 0 120 160" className={className} preserveAspectRatio="xMidYMid slice" aria-hidden="true">
          <rect width="120" height="160" fill="#171b24" />
          <g stroke="#262d3b" strokeWidth="1">
            <rect x="18" y="34" width="24" height="24" rx="4" fill="#1f2533" />
            <rect x="48" y="34" width="24" height="24" rx="4" fill="#2563eb" fillOpacity="0.22" stroke="#3b82f6" />
            <rect x="78" y="34" width="24" height="24" rx="4" fill="#1f2533" />
            <rect x="18" y="64" width="24" height="24" rx="4" fill="#2563eb" fillOpacity="0.22" stroke="#3b82f6" />
            <rect x="48" y="64" width="24" height="24" rx="4" fill="#f59e0b" fillOpacity="0.22" stroke="#f59e0b" />
            <rect x="78" y="64" width="24" height="24" rx="4" fill="#1f2533" />
            <rect x="18" y="94" width="24" height="24" rx="4" fill="#1f2533" />
            <rect x="48" y="94" width="24" height="24" rx="4" fill="#2563eb" fillOpacity="0.22" stroke="#3b82f6" />
            <rect x="78" y="94" width="24" height="24" rx="4" fill="#1f2533" />
          </g>
          <circle cx="60" cy="76" r="6" fill="#f59e0b" />
          <circle cx="30" cy="76" r="4" fill="#60a5fa" />
          <circle cx="60" cy="46" r="4" fill="#60a5fa" />
          <circle cx="60" cy="106" r="4" fill="#60a5fa" />
        </svg>
      );

    case 'ashfall':
      return (
        <svg viewBox="0 0 120 160" className={className} preserveAspectRatio="xMidYMid slice" aria-hidden="true">
          <rect width="120" height="160" fill="#1f1916" />
          <g stroke="#342822" strokeWidth="1" fill="none">
            <line x1="16" y1="80" x2="104" y2="80" />
            <line x1="60" y1="28" x2="60" y2="132" />
            <circle cx="60" cy="80" r="34" />
          </g>
          <polygon
            points="60,34 69,62 98,62 74,79 83,108 60,91 37,108 46,79 22,62 51,62"
            fill="none"
            stroke="#e59d5c"
            strokeWidth="2.5"
            strokeLinejoin="round"
          />
          <circle cx="60" cy="74" r="6" fill="#e59d5c" />
        </svg>
      );

    case 'mines':
      return (
        <svg viewBox="0 0 120 160" className={className} preserveAspectRatio="xMidYMid slice" aria-hidden="true">
          <rect width="120" height="160" fill="#131c26" />
          {/* Clean 3x3 recessed grid */}
          {[0, 1, 2].map((r) =>
            [0, 1, 2].map((c) => {
              const x = 18 + c * 30;
              const y = 38 + r * 30;
              const isGem = (r === 0 && c === 1) || (r === 1 && c === 0) || (r === 2 && c === 2);
              const isMine = r === 1 && c === 2;
              return (
                <g key={`${r}-${c}`}>
                  <rect
                    x={x}
                    y={y}
                    width="24"
                    height="24"
                    rx="5"
                    fill={isGem ? '#17333e' : isMine ? '#311a22' : '#1b2633'}
                    stroke={isGem ? '#38bdf8' : isMine ? '#f43f5e' : '#283647'}
                    strokeWidth="1.2"
                  />
                  {isGem && (
                    <polygon
                      points={`${x + 12},${y + 5} ${x + 19},${y + 12} ${x + 12},${y + 19} ${x + 5},${y + 12}`}
                      fill="#38bdf8"
                    />
                  )}
                  {isMine && <circle cx={x + 12} cy={y + 12} r="5.5" fill="#f43f5e" />}
                </g>
              );
            }),
          )}
        </svg>
      );

    case 'plinko':
      return (
        <svg viewBox="0 0 120 160" className={className} preserveAspectRatio="xMidYMid slice" aria-hidden="true">
          <rect width="120" height="160" fill="#151822" />
          {[0, 1, 2, 3, 4].map((row) =>
            Array.from({ length: row + 2 }).map((_, col) => {
              const count = row + 2;
              const x = 60 + (col - (count - 1) / 2) * 16;
              const y = 40 + row * 17;
              return <circle key={`${row}-${col}`} cx={x} cy={y} r="2.6" fill="#cbd5e1" />;
            }),
          )}
          <circle cx="60" cy="64" r="5" fill="#3b82f6" />
          <path d="M60 64 Q52 79 44 92 Q50 105 52 118" fill="none" stroke="#3b82f6" strokeWidth="1.5" strokeDasharray="3 3" opacity="0.7" />
          {[
            { x: 18, c: '#f43f5e' },
            { x: 36, c: '#60a5fa' },
            { x: 54, c: '#334155' },
            { x: 72, c: '#60a5fa' },
            { x: 90, c: '#f43f5e' },
          ].map((bin) => (
            <rect key={bin.x} x={bin.x} y="122" width="14" height="9" rx="2" fill={bin.c} />
          ))}
        </svg>
      );

    case 'dice':
      return (
        <svg viewBox="0 0 120 160" className={className} preserveAspectRatio="xMidYMid slice" aria-hidden="true">
          <rect width="120" height="160" fill="#161b21" />
          <g transform="rotate(-12 46 72)">
            <rect x="26" y="52" width="40" height="40" rx="8" fill="#f4f5f7" />
            <circle cx="37" cy="63" r="3.2" fill="#0f172a" />
            <circle cx="55" cy="81" r="3.2" fill="#0f172a" />
            <circle cx="46" cy="72" r="3.2" fill="#2563eb" />
          </g>
          <g transform="rotate(10 74 92)">
            <rect x="54" y="72" width="40" height="40" rx="8" fill="#2563eb" />
            <circle cx="65" cy="83" r="3.2" fill="#ffffff" />
            <circle cx="83" cy="83" r="3.2" fill="#ffffff" />
            <circle cx="65" cy="101" r="3.2" fill="#ffffff" />
            <circle cx="83" cy="101" r="3.2" fill="#ffffff" />
          </g>
        </svg>
      );

    case 'limbo':
      return (
        <svg viewBox="0 0 120 160" className={className} preserveAspectRatio="xMidYMid slice" aria-hidden="true">
          <rect width="120" height="160" fill="#121e21" />
          <g stroke="#1f3136" strokeWidth="1">
            <line x1="20" y1="45" x2="100" y2="45" />
            <line x1="20" y1="80" x2="100" y2="80" />
            <line x1="20" y1="115" x2="100" y2="115" />
          </g>
          <line x1="26" y1="118" x2="90" y2="42" stroke="#10b981" strokeWidth="3.2" strokeLinecap="round" />
          <polygon points="94,37 78,42 88,54" fill="#10b981" />
          <circle cx="26" cy="118" r="4" fill="#f4f5f7" />
        </svg>
      );

    case 'towers':
      return (
        <svg viewBox="0 0 120 160" className={className} preserveAspectRatio="xMidYMid slice" aria-hidden="true">
          <rect width="120" height="160" fill="#1a1822" />
          {[0, 1, 2, 3, 4].map((r) =>
            [0, 1, 2].map((c) => {
              const x = 26 + c * 24;
              const y = 34 + r * 20;
              const active =
                (r === 4 && c === 1) || (r === 3 && c === 0) || (r === 2 && c === 2) || (r === 1 && c === 1);
              const top = r === 0 && c === 1;
              return (
                <rect
                  key={`${r}-${c}`}
                  x={x}
                  y={y}
                  width="20"
                  height="15"
                  rx="3"
                  fill={top ? '#f4f5f7' : active ? '#3b82f6' : '#262332'}
                  stroke={active ? '#60a5fa' : '#353145'}
                  strokeWidth="1"
                />
              );
            }),
          )}
        </svg>
      );

    case 'crash':
      return (
        <svg viewBox="0 0 120 160" className={className} preserveAspectRatio="xMidYMid slice" aria-hidden="true">
          <rect width="120" height="160" fill="#141821" />
          <g stroke="#222938" strokeWidth="1">
            <line x1="20" y1="36" x2="20" y2="122" />
            <line x1="20" y1="122" x2="102" y2="122" />
            <line x1="20" y1="92" x2="102" y2="92" strokeDasharray="2 3" />
            <line x1="20" y1="62" x2="102" y2="62" strokeDasharray="2 3" />
          </g>
          <path d="M20 122 Q60 116 94 42 L94 122 Z" fill="#3b82f6" fillOpacity="0.14" />
          <path d="M20 122 Q60 116 94 42" fill="none" stroke="#60a5fa" strokeWidth="3" strokeLinecap="round" />
          <circle cx="94" cy="42" r="4.5" fill="#f4f5f7" stroke="#3b82f6" strokeWidth="2" />
        </svg>
      );

    case 'slots':
      return (
        <svg viewBox="0 0 120 160" className={className} preserveAspectRatio="xMidYMid slice" aria-hidden="true">
          <rect width="120" height="160" fill="#1d1820" />
          <rect x="16" y="48" width="88" height="64" rx="8" fill="#120f14" stroke="#392f3d" strokeWidth="1.5" />
          <rect x="22" y="54" width="22" height="52" rx="4" fill="#1c171f" />
          <rect x="49" y="54" width="22" height="52" rx="4" fill="#271f2b" />
          <rect x="76" y="54" width="22" height="52" rx="4" fill="#1c171f" />
          <text x="33" y="89" textAnchor="middle" fill="#e5e7eb" fontSize="24" fontWeight="700" fontFamily="system-ui">7</text>
          <text x="60" y="89" textAnchor="middle" fill="#f43f5e" fontSize="24" fontWeight="800" fontFamily="system-ui">7</text>
          <text x="87" y="89" textAnchor="middle" fill="#e5e7eb" fontSize="24" fontWeight="700" fontFamily="system-ui">7</text>
        </svg>
      );

    case 'slots5':
      return (
        <svg viewBox="0 0 120 160" className={className} preserveAspectRatio="xMidYMid slice" aria-hidden="true">
          <rect width="120" height="160" fill="#121a28" />
          <circle cx="60" cy="80" r="42" fill="none" stroke="#1f2d45" strokeWidth="1" />
          <polygon points="60,40 92,68 60,120 28,68" fill="#3b82f6" />
          <polygon points="60,40 76,68 60,120 44,68" fill="#60a5fa" />
          <polygon points="44,68 60,40 76,68" fill="#bfdbfe" />
          <line x1="28" y1="68" x2="92" y2="68" stroke="#e0f2fe" strokeWidth="1.2" opacity="0.6" />
        </svg>
      );

    case 'fruitcascade':
      return (
        <svg viewBox="0 0 120 160" className={className} preserveAspectRatio="xMidYMid slice" aria-hidden="true">
          <rect width="120" height="160" fill="#1b1724" />
          {[
            { x: 22, y: 38, c: '#292336' },
            { x: 49, y: 38, c: '#a78bfa' },
            { x: 76, y: 38, c: '#292336' },
            { x: 22, y: 65, c: '#f43f5e' },
            { x: 49, y: 65, c: '#a78bfa' },
            { x: 76, y: 65, c: '#292336' },
            { x: 22, y: 92, c: '#a78bfa' },
            { x: 49, y: 92, c: '#a78bfa' },
            { x: 76, y: 92, c: '#38bdf8' },
          ].map((t, i) => (
            <rect key={i} x={t.x} y={t.y} width="22" height="22" rx="5" fill={t.c} />
          ))}
        </svg>
      );

    case 'blackjack':
      return (
        <svg viewBox="0 0 120 160" className={className} preserveAspectRatio="xMidYMid slice" aria-hidden="true">
          <rect width="120" height="160" fill="#111e1a" />
          <g transform="rotate(-11 46 82)">
            <rect x="22" y="46" width="48" height="70" rx="6" fill="#182722" stroke="#2c443c" strokeWidth="1.5" />
            <text x="31" y="64" fill="#e5e7eb" fontSize="14" fontWeight="700" fontFamily="system-ui">A</text>
            <text x="46" y="92" textAnchor="middle" fill="#e5e7eb" fontSize="26">♠</text>
          </g>
          <g transform="rotate(9 74 78)">
            <rect x="50" y="44" width="48" height="70" rx="6" fill="#f4f5f7" />
            <text x="59" y="62" fill="#e11d48" fontSize="14" fontWeight="700" fontFamily="system-ui">K</text>
            <text x="74" y="90" textAnchor="middle" fill="#e11d48" fontSize="25">♥</text>
          </g>
        </svg>
      );

    case 'roulette':
      return (
        <svg viewBox="0 0 120 160" className={className} preserveAspectRatio="xMidYMid slice" aria-hidden="true">
          <rect width="120" height="160" fill="#1e1518" />
          <circle cx="60" cy="80" r="44" fill="#140f11" stroke="#3c2b31" strokeWidth="2.5" />
          {Array.from({ length: 12 }).map((_, i) => {
            const a1 = (i * Math.PI) / 6;
            const a2 = ((i + 1) * Math.PI) / 6;
            const x1 = 60 + 36 * Math.cos(a1);
            const y1 = 80 + 36 * Math.sin(a1);
            const x2 = 60 + 36 * Math.cos(a2);
            const y2 = 80 + 36 * Math.sin(a2);
            const fill = i === 0 ? '#10b981' : i % 2 === 0 ? '#be123c' : '#1f232c';
            return <path key={i} d={`M60,80 L${x1},${y1} A36,36 0 0,1 ${x2},${y2} Z`} fill={fill} />;
          })}
          <circle cx="60" cy="80" r="14" fill="#181416" stroke="#9ca3af" strokeWidth="1.8" />
          <circle cx="60" cy="50" r="3.6" fill="#ffffff" />
        </svg>
      );

    case 'videopoker':
      return (
        <svg viewBox="0 0 120 160" className={className} preserveAspectRatio="xMidYMid slice" aria-hidden="true">
          <rect width="120" height="160" fill="#161b26" />
          {[-14, 0, 14].map((rot, idx) => (
            <g key={rot} transform={`rotate(${rot} 60 100)`}>
              <rect
                x="41"
                y="42"
                width="38"
                height="58"
                rx="5"
                fill={idx === 2 ? '#f4f5f7' : '#21293a'}
                stroke={idx === 2 ? '#f4f5f7' : '#334155'}
                strokeWidth="1.2"
              />
              <text
                x="60"
                y="75"
                textAnchor="middle"
                fill={idx === 2 ? '#111827' : '#cbd5e1'}
                fontSize="18"
                fontWeight="800"
                fontFamily="system-ui"
              >
                {['Q', 'K', 'A'][idx]}
              </text>
            </g>
          ))}
        </svg>
      );

    case 'hilo':
      return (
        <svg viewBox="0 0 120 160" className={className} preserveAspectRatio="xMidYMid slice" aria-hidden="true">
          <rect width="120" height="160" fill="#161922" />
          <polygon points="60,24 72,39 48,39" fill="#10b981" />
          <polygon points="60,136 72,121 48,121" fill="#f43f5e" />
          <rect x="36" y="48" width="48" height="64" rx="7" fill="#f4f5f7" />
          <text x="60" y="90" textAnchor="middle" fill="#111827" fontSize="30" fontWeight="800" fontFamily="system-ui">7</text>
        </svg>
      );

    case 'minesweeper':
      return (
        <svg viewBox="0 0 120 120" className={className} preserveAspectRatio="xMidYMid slice" aria-hidden="true">
          <rect width="120" height="120" fill="#161b24" />
          {[0, 1, 2].map((r) =>
            [0, 1, 2].map((c) => {
              const x = 18 + c * 30;
              const y = 18 + r * 30;
              const open = (r === 0 && c === 0) || (r === 1 && c === 1) || (r === 2 && c === 2);
              return (
                <g key={`${r}-${c}`}>
                  <rect
                    x={x}
                    y={y}
                    width="24"
                    height="24"
                    rx="4"
                    fill={open ? '#0d1016' : '#252c38'}
                  />
                  {r === 0 && c === 2 && (
                    <path d={`M${x + 8} ${y + 18} V${y + 6} L${x + 19} ${y + 10} L${x + 8} ${y + 14}`} fill="#f43f5e" />
                  )}
                  {r === 1 && c === 1 && (
                    <text x={x + 12} y={y + 16.5} textAnchor="middle" fill="#60a5fa" fontSize="13" fontWeight="800">2</text>
                  )}
                  {r === 2 && c === 2 && (
                    <text x={x + 12} y={y + 16.5} textAnchor="middle" fill="#10b981" fontSize="13" fontWeight="800">1</text>
                  )}
                </g>
              );
            }),
          )}
        </svg>
      );

    case '2048':
      return (
        <svg viewBox="0 0 120 120" className={className} preserveAspectRatio="xMidYMid slice" aria-hidden="true">
          <rect width="120" height="120" fill="#1b1b22" />
          <rect x="16" y="16" width="40" height="40" rx="6" fill="#2a2b36" />
          <rect x="64" y="16" width="40" height="40" rx="6" fill="#374151" />
          <rect x="16" y="64" width="40" height="40" rx="6" fill="#1d4ed8" />
          <rect x="64" y="64" width="40" height="40" rx="6" fill="#f4f5f7" />
          <text x="36" y="42" textAnchor="middle" fill="#d1d5db" fontSize="16" fontWeight="700">4</text>
          <text x="84" y="42" textAnchor="middle" fill="#f4f5f7" fontSize="16" fontWeight="700">16</text>
          <text x="36" y="90" textAnchor="middle" fill="#ffffff" fontSize="15" fontWeight="800">64</text>
          <text x="84" y="89" textAnchor="middle" fill="#111827" fontSize="12" fontWeight="900">2048</text>
        </svg>
      );

    case 'snake':
      return (
        <svg viewBox="0 0 120 120" className={className} preserveAspectRatio="xMidYMid slice" aria-hidden="true">
          <rect width="120" height="120" fill="#121e1a" />
          <path d="M24 84 H62 V46 H86" stroke="#10b981" strokeWidth="12" strokeLinecap="round" strokeLinejoin="round" fill="none" />
          <circle cx="88" cy="82" r="7.5" fill="#f43f5e" />
        </svg>
      );

    case 'connectfour':
      return (
        <svg viewBox="0 0 120 120" className={className} preserveAspectRatio="xMidYMid slice" aria-hidden="true">
          <rect width="120" height="120" fill="#151b28" />
          <rect x="16" y="22" width="88" height="76" rx="8" fill="#1e293b" />
          {[0, 1, 2].map((r) =>
            [0, 1, 2, 3].map((c) => {
              const cx = 30 + c * 20;
              const cy = 38 + r * 22;
              const fill =
                (r === 2 && c === 0) || (r === 1 && c === 1) || (r === 2 && c === 2)
                  ? '#f43f5e'
                  : (r === 2 && c === 1) || (r === 1 && c === 2) || (r === 0 && c === 2)
                    ? '#3b82f6'
                    : '#0f172a';
              return <circle key={`${r}-${c}`} cx={cx} cy={cy} r="7" fill={fill} />;
            }),
          )}
        </svg>
      );

    case 'tictactoe':
      return (
        <svg viewBox="0 0 120 120" className={className} preserveAspectRatio="xMidYMid slice" aria-hidden="true">
          <rect width="120" height="120" fill="#161920" />
          <line x1="46" y1="20" x2="46" y2="100" stroke="#313745" strokeWidth="3" strokeLinecap="round" />
          <line x1="74" y1="20" x2="74" y2="100" stroke="#313745" strokeWidth="3" strokeLinecap="round" />
          <line x1="20" y1="46" x2="100" y2="46" stroke="#313745" strokeWidth="3" strokeLinecap="round" />
          <line x1="20" y1="74" x2="100" y2="74" stroke="#313745" strokeWidth="3" strokeLinecap="round" />
          <path d="M26 26 L38 38 M38 26 L26 38" stroke="#3b82f6" strokeWidth="3.8" strokeLinecap="round" />
          <path d="M54 54 L66 66 M66 54 L54 66" stroke="#3b82f6" strokeWidth="3.8" strokeLinecap="round" />
          <circle cx="88" cy="88" r="6.5" stroke="#f4f5f7" strokeWidth="3.4" fill="none" />
          <circle cx="60" cy="32" r="6.5" stroke="#f4f5f7" strokeWidth="3.4" fill="none" />
        </svg>
      );

    case 'memory':
      return (
        <svg viewBox="0 0 120 120" className={className} preserveAspectRatio="xMidYMid slice" aria-hidden="true">
          <rect width="120" height="120" fill="#181926" />
          <rect x="20" y="24" width="36" height="72" rx="6" fill="#232638" />
          <text x="38" y="68" textAnchor="middle" fill="#9ca3af" fontSize="22" fontWeight="800">?</text>
          <rect x="64" y="24" width="36" height="72" rx="6" fill="#f4f5f7" />
          <polygon points="82,46 92,60 82,74 72,60" fill="#2563eb" />
        </svg>
      );

    case 'simon':
      return (
        <svg viewBox="0 0 120 120" className={className} preserveAspectRatio="xMidYMid slice" aria-hidden="true">
          <rect width="120" height="120" fill="#14161d" />
          <path d="M60 60 L60 22 A38 38 0 0 0 22 60 Z" fill="#10b981" />
          <path d="M60 60 L98 60 A38 38 0 0 0 60 22 Z" fill="#f43f5e" />
          <path d="M60 60 L22 60 A38 38 0 0 0 60 98 Z" fill="#f59e0b" />
          <path d="M60 60 L60 98 A38 38 0 0 0 98 60 Z" fill="#3b82f6" />
          <circle cx="60" cy="60" r="14" fill="#14161d" />
        </svg>
      );

    case 'reaction':
    default:
      return (
        <svg viewBox="0 0 120 120" className={className} preserveAspectRatio="xMidYMid slice" aria-hidden="true">
          <rect width="120" height="120" fill="#141b26" />
          <polygon points="66,22 34,66 58,66 52,98 86,54 62,54" fill="#3b82f6" />
        </svg>
      );
  }
}

/**
 * Compact square thumbnail icon used in Sidebar & More Games cards.
 */
export function GameThumbIcon({ id, className = 'h-6 w-6' }: { id: GameId; className?: string }) {
  return (
    <div className={`${className} shrink-0 overflow-hidden rounded border border-[#262b36] bg-[#0e1014]`}>
      <GameCoverArt id={id} className="h-full w-full" />
    </div>
  );
}
