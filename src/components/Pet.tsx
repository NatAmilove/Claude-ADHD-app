import type { ReactNode } from 'react';
import type { Pet, PetSpecies } from '../data/types';

// Własne, proste rysunki w SVG (200×200). Gadżety mają wspólne punkty zaczepienia dla każdego gatunku.

interface Anchors {
  hatY: number;
  neckY: number;
  eyes: [number, number, number]; // x lewego, x prawego, y
}

const ANCHORS: Record<PetSpecies, Anchors> = {
  cat: { hatY: 52, neckY: 128, eyes: [86, 114, 90] },
  fox: { hatY: 52, neckY: 128, eyes: [86, 114, 90] },
  frog: { hatY: 46, neckY: 130, eyes: [76, 124, 62] },
  owl: { hatY: 58, neckY: 126, eyes: [82, 118, 96] },
};

const INK = '#3a332d';

function Eyes({ species, happy }: { species: PetSpecies; happy: boolean }) {
  const [lx, rx, y] = ANCHORS[species].eyes;
  const big = species === 'owl' || species === 'frog';
  if (happy) {
    const w = big ? 8 : 6;
    return (
      <g stroke={INK} strokeWidth="3" fill="none" strokeLinecap="round">
        <path d={`M${lx - w} ${y + 2} Q${lx} ${y - 6} ${lx + w} ${y + 2}`} />
        <path d={`M${rx - w} ${y + 2} Q${rx} ${y - 6} ${rx + w} ${y + 2}`} />
      </g>
    );
  }
  return (
    <g fill={INK} className="pet-eyes">
      <circle cx={lx} cy={y} r={big ? 5.5 : 4.5} />
      <circle cx={rx} cy={y} r={big ? 5.5 : 4.5} />
      <circle cx={lx + 1.5} cy={y - 1.5} r="1.4" fill="#fff" />
      <circle cx={rx + 1.5} cy={y - 1.5} r="1.4" fill="#fff" />
    </g>
  );
}

function Body({ species }: { species: PetSpecies }): ReactNode {
  switch (species) {
    case 'cat':
      return (
        <g>
          <path d="M138 160 C170 158 172 120 158 112" stroke="#d98f57" strokeWidth="10" fill="none" strokeLinecap="round" />
          <ellipse cx="100" cy="152" rx="40" ry="30" fill="#e9a56f" />
          <path d="M62 70 L64 34 L90 56 Z M138 70 L136 34 L110 56 Z" fill="#e9a56f" />
          <path d="M68 62 L69 44 L82 56 Z M132 62 L131 44 L118 56 Z" fill="#f2b8b0" />
          <circle cx="100" cy="92" r="40" fill="#e9a56f" />
          <ellipse cx="100" cy="106" rx="16" ry="11" fill="#f7d9bd" />
          <path d="M96 101 L104 101 L100 106 Z" fill="#d97b7b" />
          <path d="M100 106 Q96 112 92 109 M100 106 Q104 112 108 109" stroke={INK} strokeWidth="2" fill="none" strokeLinecap="round" />
          <path d="M80 104 L62 101 M80 108 L62 110 M120 104 L138 101 M120 108 L138 110" stroke="#b5835e" strokeWidth="1.5" strokeLinecap="round" />
          <ellipse cx="78" cy="160" rx="10" ry="7" fill="#f7d9bd" />
          <ellipse cx="122" cy="160" rx="10" ry="7" fill="#f7d9bd" />
        </g>
      );
    case 'fox':
      return (
        <g>
          <path d="M132 158 C178 166 182 116 160 104 C166 128 150 140 132 142 Z" fill="#d9733f" />
          <path d="M160 104 C168 112 170 124 166 132 C160 124 158 114 160 104 Z" fill="#fbf3ea" />
          <ellipse cx="100" cy="152" rx="38" ry="30" fill="#d9733f" />
          <ellipse cx="100" cy="158" rx="20" ry="20" fill="#fbf3ea" />
          <path d="M62 74 L60 28 L92 58 Z M138 74 L140 28 L108 58 Z" fill="#d9733f" />
          <path d="M61 40 L60 28 L70 37 Z M139 40 L140 28 L130 37 Z" fill="#4a3428" />
          <circle cx="100" cy="92" r="40" fill="#d9733f" />
          <path d="M62 96 Q80 128 100 120 Q120 128 138 96 Q120 112 100 108 Q80 112 62 96 Z" fill="#fbf3ea" />
          <ellipse cx="100" cy="106" rx="5" ry="4" fill={INK} />
          <path d="M100 110 Q96 115 92 112 M100 110 Q104 115 108 112" stroke={INK} strokeWidth="2" fill="none" strokeLinecap="round" />
          <ellipse cx="80" cy="172" rx="9" ry="6" fill="#4a3428" />
          <ellipse cx="120" cy="172" rx="9" ry="6" fill="#4a3428" />
        </g>
      );
    case 'frog':
      return (
        <g>
          <ellipse cx="100" cy="150" rx="44" ry="32" fill="#8dbe6e" />
          <ellipse cx="100" cy="156" rx="28" ry="20" fill="#d8ebc4" />
          <ellipse cx="100" cy="96" rx="52" ry="36" fill="#8dbe6e" />
          <circle cx="76" cy="62" r="18" fill="#8dbe6e" />
          <circle cx="124" cy="62" r="18" fill="#8dbe6e" />
          <circle cx="76" cy="62" r="11" fill="#fffdf6" />
          <circle cx="124" cy="62" r="11" fill="#fffdf6" />
          <path d="M76 104 Q100 122 124 104" stroke={INK} strokeWidth="3" fill="none" strokeLinecap="round" />
          <ellipse cx="66" cy="100" rx="8" ry="5" fill="#f2a7a0" opacity="0.7" />
          <ellipse cx="134" cy="100" rx="8" ry="5" fill="#f2a7a0" opacity="0.7" />
          <ellipse cx="66" cy="178" rx="16" ry="6" fill="#7aab5c" />
          <ellipse cx="134" cy="178" rx="16" ry="6" fill="#7aab5c" />
        </g>
      );
    case 'owl':
      return (
        <g>
          <path d="M62 66 L56 40 L80 58 Z M138 66 L144 40 L120 58 Z" fill="#a57f62" />
          <ellipse cx="100" cy="120" rx="52" ry="62" fill="#a57f62" />
          <ellipse cx="100" cy="142" rx="32" ry="34" fill="#e8d5bf" />
          <path d="M84 132 l4 4 4 -4 M100 138 l4 4 4 -4 M92 150 l4 4 4 -4 M108 150 l4 4 4 -4" stroke="#c4a586" strokeWidth="2" fill="none" />
          <path d="M50 110 Q40 140 58 160 Q60 130 50 110 Z M150 110 Q160 140 142 160 Q140 130 150 110 Z" fill="#8c6a50" />
          <circle cx="82" cy="96" r="15" fill="#fffdf6" />
          <circle cx="118" cy="96" r="15" fill="#fffdf6" />
          <path d="M94 108 L106 108 L100 118 Z" fill="#e6a23c" />
          <path d="M86 182 l-4 -6 M92 182 l0 -6 M108 182 l0 -6 M114 182 l4 -6" stroke="#e6a23c" strokeWidth="3" strokeLinecap="round" />
        </g>
      );
  }
}

function Hat({ id, y, bowX }: { id: string; y: number; bowX: number }): ReactNode {
  switch (id) {
    case 'bow':
      return (
        <g transform={`translate(${bowX} ${y + 2})`}>
          <path d="M0 0 L-14 -9 L-14 9 Z M0 0 L14 -9 L14 9 Z" fill="#e88aa8" />
          <circle r="4.5" fill="#d46a8c" />
        </g>
      );
    case 'wreath':
      return (
        <g>
          <path d={`M66 ${y + 8} Q100 ${y - 14} 134 ${y + 8}`} stroke="#6f9a52" strokeWidth="6" fill="none" strokeLinecap="round" />
          {[72, 86, 100, 114, 128].map((x, i) => (
            <circle key={x} cx={x} cy={y + (i === 2 ? -3 : i % 2 ? 0 : 5)} r="5" fill={['#f4c95d', '#f2a7c3', '#fff', '#f2a7c3', '#f4c95d'][i]} />
          ))}
        </g>
      );
    case 'beanie':
      return (
        <g>
          <path d={`M70 ${y + 10} Q100 ${y - 34} 130 ${y + 10} Z`} fill="#c95b5b" />
          <rect x="66" y={y + 4} width="68" height="11" rx="5" fill="#e9e1d6" />
          <circle cx="100" cy={y - 22} r="8" fill="#e9e1d6" />
        </g>
      );
    case 'crown':
      return <path d={`M76 ${y + 8} L78 ${y - 16} L90 ${y - 4} L100 ${y - 20} L110 ${y - 4} L122 ${y - 16} L124 ${y + 8} Z`} fill="#f2c14e" stroke="#d9a42e" strokeWidth="2" strokeLinejoin="round" />;
    default:
      return null;
  }
}

function Neck({ id, y }: { id: string; y: number }): ReactNode {
  switch (id) {
    case 'scarf':
      return (
        <g>
          <rect x="70" y={y - 6} width="60" height="13" rx="6" fill="#5f9aa0" />
          <rect x="108" y={y} width="12" height="26" rx="4" fill="#4f878d" />
        </g>
      );
    case 'bowtie':
      return (
        <g transform={`translate(100 ${y})`}>
          <path d="M0 0 L-15 -9 L-15 9 Z M0 0 L15 -9 L15 9 Z" fill="#7c6bb0" />
          <circle r="4" fill="#65579a" />
        </g>
      );
    default:
      return null;
  }
}

function Place({ id }: { id: string }): ReactNode {
  switch (id) {
    case 'pillow':
      return <ellipse cx="100" cy="184" rx="66" ry="12" fill="#e7b9a5" />;
    case 'plant':
      return (
        <g>
          <path d="M28 150 Q14 126 26 112 Q34 132 32 150 M34 150 Q42 120 58 116 Q50 138 38 150" fill="#78a85c" />
          <path d="M18 150 L48 150 L44 186 L22 186 Z" fill="#c98a5e" />
        </g>
      );
    case 'lamp':
      return (
        <g>
          <circle cx="176" cy="96" r="26" fill="#f6d77a" opacity="0.35" />
          <path d="M162 84 L190 84 L184 104 L168 104 Z" fill="#f2c14e" />
          <rect x="174" y="104" width="4" height="78" fill="#8c7a68" />
          <rect x="164" y="180" width="24" height="6" rx="3" fill="#8c7a68" />
        </g>
      );
    case 'books':
      return (
        <g>
          <rect x="152" y="174" width="40" height="11" rx="2" fill="#7c9cc4" />
          <rect x="156" y="163" width="34" height="11" rx="2" fill="#d98f8f" />
          <rect x="154" y="152" width="36" height="11" rx="2" fill="#a5c48c" />
        </g>
      );
    default:
      return null;
  }
}

export function PetArt({ pet, happy = false, size = 200, species }: { pet?: Pet; happy?: boolean; size?: number; species?: PetSpecies }) {
  const sp = species ?? pet?.species ?? 'cat';
  const a = ANCHORS[sp];
  const w = pet?.wearing ?? {};
  return (
    <svg viewBox="0 0 200 200" width={size} height={size} role="img" aria-label={pet ? pet.name : 'towarzysz'} className="pet-art">
      <ellipse cx="100" cy="186" rx="52" ry="7" fill="#000" opacity="0.07" />
      {w.place && w.place !== 'pillow' && <Place id={w.place} />}
      {w.place === 'pillow' && <Place id="pillow" />}
      <g className={happy ? 'pet-body happy' : 'pet-body'}>
        <Body species={sp} />
        <Eyes species={sp} happy={happy} />
        {w.neck && <Neck id={w.neck} y={a.neckY} />}
        {w.hat && <Hat id={w.hat} y={a.hatY} bowX={sp === 'frog' ? 100 : 122} />}
      </g>
    </svg>
  );
}
