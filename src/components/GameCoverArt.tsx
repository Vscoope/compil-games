import { useId } from 'react';
import type { GameId } from '../lib/types';

export const GAME_IMAGE_COVERS: Partial<Record<GameId, { src: string; scaleClass?: string }>> = {
  alleyloot: { src: '/src/assets/images/sym_bandit_badge_1798443673803.jpg' },
  ashfall: { src: '/src/assets/images/ashfall_backdrop_1798442819537.jpg' },
  mines: { src: '/src/assets/images/cover_mines_1798444684554.jpg', scaleClass: 'scale-[1.12]' },
  plinko: { src: '/src/assets/images/cover_plinko_1798444685002.jpg' },
  dice: { src: '/src/assets/images/cover_dice_1798444687159.jpg', scaleClass: 'scale-[1.12]' },
  limbo: { src: '/src/assets/images/cover_limbo_1798444686196.jpg' },
  towers: { src: '/src/assets/images/cover_towers_1798444687223.jpg', scaleClass: 'scale-[1.12]' },
  crash: { src: '/src/assets/images/cover_crash_1798444687483.jpg', scaleClass: 'scale-[1.12]' },
};

const GAME_ALT_LABELS: Partial<Record<GameId, string>> = {
  alleyloot: 'Alley Loot cover art',
  ashfall: 'Ashfall cover art',
  mines: 'Mines cover art',
  plinko: 'Plinko cover art',
  dice: 'Dice cover art',
  limbo: 'Limbo cover art',
  towers: 'Towers cover art',
  crash: 'Crash cover art',
};

/**
 * Rich, bespoke SVG poster art for every remaining game so ALL 23 games have
 * distinct, vibrant illustrated cover cards instead of bare wireframe icons.
 */
export function GameCoverArt({ id, className = 'h-full w-full' }: { id: GameId; className?: string }) {
  const uid = useId().replace(/:/g, '');
  const img = GAME_IMAGE_COVERS[id];
  if (img) {
    return (
      <img
        src={img.src}
        alt={GAME_ALT_LABELS[id] ?? id}
        loading="lazy"
        decoding="async"
        referrerPolicy="no-referrer"
        className={`${className} object-cover ${img.scaleClass || ''}`}
      />
    );
  }

  switch (id) {
    case 'slots':
      return (
        <svg viewBox="0 0 160 120" className={className} preserveAspectRatio="xMidYMid slice">
          <defs>
            <linearGradient id={`bg-slots-${uid}`} x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#3c1b29" />
              <stop offset="100%" stopColor="#140c18" />
            </linearGradient>
          </defs>
          <rect width="160" height="120" fill={`url(#bg-slots-${uid})`} />
          <rect x="16" y="24" width="128" height="72" rx="10" fill="#0f1b26" stroke="#f5b800" strokeWidth="3" />
          <rect x="24" y="32" width="34" height="56" rx="5" fill="#182b3a" />
          <rect x="63" y="32" width="34" height="56" rx="5" fill="#182b3a" />
          <rect x="102" y="32" width="34" height="56" rx="5" fill="#182b3a" />
          <text x="41" y="71" textAnchor="middle" fill="#ff4d6d" fontSize="34" fontWeight="900" fontFamily="system-ui">7</text>
          <text x="80" y="71" textAnchor="middle" fill="#f5c400" fontSize="34" fontWeight="900" fontFamily="system-ui">7</text>
          <text x="119" y="71" textAnchor="middle" fill="#00e701" fontSize="34" fontWeight="900" fontFamily="system-ui">7</text>
        </svg>
      );

    case 'slots5':
      return (
        <svg viewBox="0 0 160 120" className={className} preserveAspectRatio="xMidYMid slice">
          <defs>
            <linearGradient id={`bg-d5-${uid}`} x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#0f3454" />
              <stop offset="100%" stopColor="#091827" />
            </linearGradient>
            <linearGradient id={`gem-blue-${uid}`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#9ce7ff" />
              <stop offset="55%" stopColor="#26a0f5" />
              <stop offset="100%" stopColor="#1255b8" />
            </linearGradient>
          </defs>
          <rect width="160" height="120" fill={`url(#bg-d5-${uid})`} />
          <polygon points="80,18 118,46 80,104 42,46" fill={`url(#gem-blue-${uid})`} stroke="#d9f5ff" strokeWidth="2.5" />
          <polygon points="80,18 98,46 80,104 62,46" fill="#6fd4ff" opacity="0.55" />
          <line x1="42" y1="46" x2="118" y2="46" stroke="#e8fbff" strokeWidth="2" />
          <circle cx="32" cy="30" r="3" fill="#fff" opacity="0.85" />
          <circle cx="128" cy="78" r="2.5" fill="#7ce2ff" />
          <path d="M126 24 l2 6 6 2 -6 2 -2 6 -2 -6 -6 -2 6 -2z" fill="#fff" />
        </svg>
      );

    case 'fruitcascade':
      return (
        <svg viewBox="0 0 160 120" className={className} preserveAspectRatio="xMidYMid slice">
          <defs>
            <linearGradient id={`bg-fc-${uid}`} x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#351b54" />
              <stop offset="100%" stopColor="#12142b" />
            </linearGradient>
          </defs>
          <rect width="160" height="120" fill={`url(#bg-fc-${uid})`} />
          <circle cx="48" cy="44" r="18" fill="#ff3b6b" />
          <circle cx="42" cy="38" r="5" fill="#ff9fb6" />
          <circle cx="104" cy="42" r="17" fill="#a855f7" />
          <circle cx="96" cy="36" r="5" fill="#e9d5ff" />
          <circle cx="76" cy="74" r="20" fill="#facc15" />
          <circle cx="69" cy="67" r="5" fill="#fef9c3" />
          <circle cx="122" cy="82" r="15" fill="#00e701" />
          <circle cx="117" cy="77" r="4" fill="#bbf7d0" />
          <circle cx="38" cy="86" r="13" fill="#38bdf8" />
          <path d="M74 16 l2 6 6 2 -6 2 -2 6 -2 -6 -6 -2 6 -2z" fill="#fff" />
        </svg>
      );

    case 'blackjack':
      return (
        <svg viewBox="0 0 160 120" className={className} preserveAspectRatio="xMidYMid slice">
          <defs>
            <linearGradient id={`bg-bj-${uid}`} x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#0e4a38" />
              <stop offset="100%" stopColor="#071f1b" />
            </linearGradient>
          </defs>
          <rect width="160" height="120" fill={`url(#bg-bj-${uid})`} />
          <g transform="rotate(-14 66 64)">
            <rect x="40" y="24" width="52" height="74" rx="7" fill="#f8fafc" stroke="#cbd5e1" strokeWidth="2" />
            <text x="52" y="45" fill="#0f172a" fontSize="18" fontWeight="800" fontFamily="system-ui">A</text>
            <text x="66" y="76" textAnchor="middle" fill="#0f172a" fontSize="30">♠</text>
          </g>
          <g transform="rotate(11 98 62)">
            <rect x="72" y="24" width="52" height="74" rx="7" fill="#f8fafc" stroke="#cbd5e1" strokeWidth="2" />
            <text x="84" y="45" fill="#e11d48" fontSize="18" fontWeight="800" fontFamily="system-ui">K</text>
            <text x="98" y="76" textAnchor="middle" fill="#e11d48" fontSize="28">♥</text>
          </g>
        </svg>
      );

    case 'roulette':
      return (
        <svg viewBox="0 0 160 120" className={className} preserveAspectRatio="xMidYMid slice">
          <defs>
            <linearGradient id={`bg-rl-${uid}`} x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#4a1626" />
              <stop offset="100%" stopColor="#140b14" />
            </linearGradient>
          </defs>
          <rect width="160" height="120" fill={`url(#bg-rl-${uid})`} />
          <circle cx="80" cy="60" r="46" fill="#2c1d13" stroke="#f5b800" strokeWidth="4" />
          <circle cx="80" cy="60" r="36" fill="#0f172a" />
          {Array.from({ length: 12 }).map((_, i) => {
            const a1 = (i * Math.PI) / 6;
            const a2 = ((i + 1) * Math.PI) / 6;
            const x1 = 80 + 36 * Math.cos(a1);
            const y1 = 60 + 36 * Math.sin(a1);
            const x2 = 80 + 36 * Math.cos(a2);
            const y2 = 60 + 36 * Math.sin(a2);
            const fill = i === 0 ? '#00c853' : i % 2 === 0 ? '#e11d48' : '#1e293b';
            return <path key={i} d={`M80,60 L${x1},${y1} A36,36 0 0,1 ${x2},${y2} Z`} fill={fill} />;
          })}
          <circle cx="80" cy="60" r="14" fill="#d9a126" stroke="#fff3c4" strokeWidth="2" />
          <circle cx="80" cy="30" r="4.5" fill="#fff" />
        </svg>
      );

    case 'videopoker':
      return (
        <svg viewBox="0 0 160 120" className={className} preserveAspectRatio="xMidYMid slice">
          <defs>
            <linearGradient id={`bg-vp-${uid}`} x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#1b3a66" />
              <stop offset="100%" stopColor="#0a1628" />
            </linearGradient>
          </defs>
          <rect width="160" height="120" fill={`url(#bg-vp-${uid})`} />
          {[-18, -6, 6, 18].map((rot, idx) => (
            <g key={rot} transform={`rotate(${rot} 80 82)`}>
              <rect x="61" y="24" width="38" height="58" rx="5" fill="#f8fafc" stroke="#94a3b8" strokeWidth="1.5" />
              <text
                x="80"
                y="56"
                textAnchor="middle"
                fill={idx % 2 === 0 ? '#0f172a' : '#e11d48'}
                fontSize="18"
                fontWeight="800"
              >
                {['10', 'J', 'Q', 'A'][idx]}
              </text>
            </g>
          ))}
        </svg>
      );

    case 'hilo':
      return (
        <svg viewBox="0 0 160 120" className={className} preserveAspectRatio="xMidYMid slice">
          <defs>
            <linearGradient id={`bg-hl-${uid}`} x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#1f344d" />
              <stop offset="100%" stopColor="#0c1524" />
            </linearGradient>
          </defs>
          <rect width="160" height="120" fill={`url(#bg-hl-${uid})`} />
          <polygon points="36,42 54,66 18,66" fill="#00e701" />
          <polygon points="124,78 142,54 106,54" fill="#ff4d6d" />
          <rect x="57" y="22" width="46" height="76" rx="7" fill="#f8fafc" stroke="#cbd5e1" strokeWidth="2" />
          <text x="80" y="68" textAnchor="middle" fill="#0f172a" fontSize="28" fontWeight="900" fontFamily="system-ui">7</text>
        </svg>
      );

    case 'minesweeper':
      return (
        <svg viewBox="0 0 160 120" className={className} preserveAspectRatio="xMidYMid slice">
          <rect width="160" height="120" fill="#182b3a" />
          {[0, 1, 2].map((r) =>
            [0, 1, 2, 3].map((c) => {
              const x = 22 + c * 30;
              const y = 16 + r * 30;
              const isNum = (r === 0 && c === 0) || (r === 1 && c === 1) || (r === 2 && c === 2);
              return (
                <g key={`${r}-${c}`}>
                  <rect
                    x={x}
                    y={y}
                    width="25"
                    height="25"
                    rx="4"
                    fill={isNum ? '#0f212e' : '#2f4553'}
                    stroke={isNum ? '#213743' : '#405969'}
                    strokeWidth="1.5"
                  />
                  {r === 0 && c === 2 && <path d={`M${x + 8} ${y + 20} V${y + 6} L${x + 20} ${y + 10} L${x + 8} ${y + 14}`} fill="#ff4d6d" />}
                  {r === 1 && c === 1 && <text x={x + 12.5} y={y + 17.5} textAnchor="middle" fill="#38bdf8" fontSize="14" fontWeight="900">2</text>}
                  {r === 2 && c === 2 && <text x={x + 12.5} y={y + 17.5} textAnchor="middle" fill="#00e701" fontSize="14" fontWeight="900">1</text>}
                  {r === 1 && c === 3 && <circle cx={x + 12.5} cy={y + 12.5} r="6.5" fill="#e9113c" />}
                </g>
              );
            }),
          )}
        </svg>
      );

    case '2048':
      return (
        <svg viewBox="0 0 160 120" className={className} preserveAspectRatio="xMidYMid slice">
          <rect width="160" height="120" fill="#252019" />
          <rect x="26" y="16" width="48" height="40" rx="6" fill="#3f362c" />
          <rect x="86" y="16" width="48" height="40" rx="6" fill="#f59e0b" />
          <rect x="26" y="64" width="48" height="40" rx="6" fill="#ef4444" />
          <rect x="86" y="64" width="48" height="40" rx="6" fill="#facc15" />
          <text x="50" y="42" textAnchor="middle" fill="#e2e8f0" fontSize="18" fontWeight="800">8</text>
          <text x="110" y="42" textAnchor="middle" fill="#0f172a" fontSize="16" fontWeight="900">64</text>
          <text x="50" y="90" textAnchor="middle" fill="#fff" fontSize="16" fontWeight="900">512</text>
          <text x="110" y="90" textAnchor="middle" fill="#0f172a" fontSize="15" fontWeight="900">2048</text>
        </svg>
      );

    case 'snake':
      return (
        <svg viewBox="0 0 160 120" className={className} preserveAspectRatio="xMidYMid slice">
          <rect width="160" height="120" fill="#0d261d" />
          <path d="M24 88 H74 V50 H112" stroke="#00e701" strokeWidth="14" strokeLinecap="round" strokeLinejoin="round" fill="none" />
          <circle cx="112" cy="50" r="8" fill="#00e701" />
          <circle cx="115" cy="48" r="2" fill="#062111" />
          <circle cx="134" cy="84" r="9" fill="#ff3b5c" />
          <path d="M134 75 q4 -7 8 -4" stroke="#00e701" strokeWidth="2.5" fill="none" strokeLinecap="round" />
        </svg>
      );

    case 'connectfour':
      return (
        <svg viewBox="0 0 160 120" className={className} preserveAspectRatio="xMidYMid slice">
          <rect width="160" height="120" fill="#102542" />
          <rect x="20" y="16" width="120" height="88" rx="8" fill="#1d4ed8" />
          {[0, 1, 2].map((r) =>
            [0, 1, 2, 3].map((c) => {
              const cx = 38 + c * 28;
              const cy = 34 + r * 26;
              const fill =
                (r === 2 && c === 0) || (r === 1 && c === 1) || (r === 2 && c === 2)
                  ? '#f43f5e'
                  : (r === 2 && c === 1) || (r === 1 && c === 2) || (r === 0 && c === 2)
                    ? '#facc15'
                    : '#0c1c36';
              return <circle key={`${r}-${c}`} cx={cx} cy={cy} r="9.5" fill={fill} />;
            }),
          )}
        </svg>
      );

    case 'tictactoe':
      return (
        <svg viewBox="0 0 160 120" className={className} preserveAspectRatio="xMidYMid slice">
          <rect width="160" height="120" fill="#172736" />
          <line x1="62" y1="18" x2="62" y2="102" stroke="#365066" strokeWidth="4" strokeLinecap="round" />
          <line x1="98" y1="18" x2="98" y2="102" stroke="#365066" strokeWidth="4" strokeLinecap="round" />
          <line x1="28" y1="46" x2="132" y2="46" stroke="#365066" strokeWidth="4" strokeLinecap="round" />
          <line x1="28" y1="74" x2="132" y2="74" stroke="#365066" strokeWidth="4" strokeLinecap="round" />
          <path d="M38 24 L52 38 M52 24 L38 38" stroke="#00e701" strokeWidth="4.5" strokeLinecap="round" />
          <path d="M73 53 L87 67 M87 53 L73 67" stroke="#00e701" strokeWidth="4.5" strokeLinecap="round" />
          <circle cx="115" cy="88" r="8" stroke="#38bdf8" strokeWidth="4.5" fill="none" />
          <circle cx="80" cy="31" r="8" stroke="#38bdf8" strokeWidth="4.5" fill="none" />
        </svg>
      );

    case 'memory':
      return (
        <svg viewBox="0 0 160 120" className={className} preserveAspectRatio="xMidYMid slice">
          <rect width="160" height="120" fill="#1f1e3a" />
          <rect x="28" y="20" width="44" height="80" rx="7" fill="#312e81" stroke="#818cf8" strokeWidth="2.5" />
          <text x="50" y="69" textAnchor="middle" fill="#c7d2fe" fontSize="30" fontWeight="900">?</text>
          <rect x="88" y="20" width="44" height="80" rx="7" fill="#0f212e" stroke="#facc15" strokeWidth="2.5" />
          <path d="M110 42 l5 12 13 1 -10 8 3 13 -11 -7 -11 7 3 -13 -10 -8 13 -1z" fill="#facc15" />
        </svg>
      );

    case 'simon':
      return (
        <svg viewBox="0 0 160 120" className={className} preserveAspectRatio="xMidYMid slice">
          <rect width="160" height="120" fill="#111d29" />
          <circle cx="80" cy="60" r="46" fill="#0a121a" />
          <path d="M80 60 L80 18 A42 42 0 0 0 38 60 Z" fill="#00e701" />
          <path d="M80 60 L122 60 A42 42 0 0 0 80 18 Z" fill="#ef4444" />
          <path d="M80 60 L38 60 A42 42 0 0 0 80 102 Z" fill="#facc15" />
          <path d="M80 60 L80 102 A42 42 0 0 0 122 60 Z" fill="#3b82f6" />
          <circle cx="80" cy="60" r="14" fill="#1a2c38" stroke="#0a121a" strokeWidth="4" />
        </svg>
      );

    case 'reaction':
    default:
      return (
        <svg viewBox="0 0 160 120" className={className} preserveAspectRatio="xMidYMid slice">
          <rect width="160" height="120" fill="#0e2c26" />
          <polygon points="88,12 46,66 78,66 70,108 116,52 84,52" fill="#00e701" stroke="#c8ffd4" strokeWidth="2.5" strokeLinejoin="round" />
        </svg>
      );
  }
}

/**
 * Compact square thumbnail icon used in Sidebar & More Games cards.
 */
export function GameThumbIcon({ id, className = 'h-6 w-6' }: { id: GameId; className?: string }) {
  return (
    <div className={`${className} shrink-0 overflow-hidden rounded border border-[#2f4553]/80 bg-[#0f212e]`}>
      <GameCoverArt id={id} className="h-full w-full" />
    </div>
  );
}
