import React, { useState } from 'react';
import type { CardRarity, EdukardCard } from '../types/edukard';

interface CardArtworkProps {
  card: EdukardCard;
  accent: string;
  isLocked?: boolean;
  compact?: boolean;
  hovering?: boolean;
}

function hashSeed(input: string): number {
  let h = 2166136261;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h);
}

const PALETTES: Record<
  CardRarity,
  { skyTop: string; skyBot: string; hillBack: string; hillFront: string; ray: string; ring: string }
> = {
  common: {
    skyTop: '#EAD7B7',
    skyBot: '#B8956A',
    hillBack: '#8D6E63',
    hillFront: '#5D4037',
    ray: 'rgba(255, 248, 225, 0.45)',
    ring: '#6D4C41',
  },
  rare: {
    skyTop: '#0B2340',
    skyBot: '#1E4E79',
    hillBack: '#153A5E',
    hillFront: '#091B2E',
    ray: 'rgba(100, 181, 246, 0.32)',
    ring: '#64B5F6',
  },
  epic: {
    skyTop: '#1A042B',
    skyBot: '#4A126B',
    hillBack: '#2D0947',
    hillFront: '#12021F',
    ray: 'rgba(206, 147, 216, 0.35)',
    ring: '#CE93D8',
  },
  legendary: {
    skyTop: '#2B1600',
    skyBot: '#7A4900',
    hillBack: '#4D2B00',
    hillFront: '#1E1000',
    ray: 'rgba(255, 215, 0, 0.38)',
    ring: '#FFD700',
  },
};

export default function CardArtwork({
  card,
  accent,
  isLocked = false,
  compact = false,
  hovering = false,
}: CardArtworkProps) {
  const [imgFailed, setImgFailed] = useState(false);

  if (isLocked) {
    return (
      <div className="relative w-full h-full flex items-center justify-center bg-slate-900/90 overflow-hidden">
        <svg viewBox="0 0 200 130" className="absolute inset-0 w-full h-full opacity-35" preserveAspectRatio="xMidYMid slice">
          <circle cx="100" cy="65" r="46" fill="none" stroke="#64748B" strokeWidth="1.5" strokeDasharray="4 4" />
          <circle cx="100" cy="65" r="32" fill="none" stroke="#475569" strokeWidth="1" />
        </svg>
        <span className={`relative z-10 font-black text-slate-500 ${compact ? 'text-3xl' : 'text-4xl'}`}>?</span>
      </div>
    );
  }

  // Si el docente ha puesto una URL de imagen real, mostrarla a sangre dentro del marco
  if (card.image_url && !imgFailed) {
    return (
      <div className="relative w-full h-full overflow-hidden bg-slate-950">
        <img
          src={card.image_url}
          alt={card.title}
          onError={() => setImgFailed(true)}
          className={`w-full h-full object-cover transition-transform duration-300 ${
            hovering ? 'scale-105' : 'scale-100'
          }`}
        />
        <div
          className="pointer-events-none absolute inset-0"
          style={{
            background: 'linear-gradient(180deg, rgba(0,0,0,0.08) 0%, rgba(0,0,0,0) 45%, rgba(0,0,0,0.35) 100%)',
          }}
        />
      </div>
    );
  }

  // Escena TCG ilustrada procedural (SVG por rareza + semilla única por carta)
  const pal = PALETTES[card.rarity] || PALETTES.common;
  const seed = hashSeed(`${card.id || ''}-${card.title || ''}`);
  const sunX = 70 + (seed % 60);
  const sunY = 34 + ((seed >> 3) % 24);
  const motif = seed % 3; // 0: montañas + arco, 1: templos/pilares, 2: cosmos/astrolabio
  const uid = `art-${seed}`;

  const stars = Array.from({ length: card.rarity === 'legendary' ? 14 : 9 }, (_, i) => ({
    cx: ((seed * (i + 3) * 37) % 184) + 8,
    cy: ((seed * (i + 7) * 23) % 72) + 8,
    r: i % 3 === 0 ? 1.5 : 0.9,
  }));

  return (
    <div className="relative w-full h-full overflow-hidden flex items-center justify-center">
      <svg
        viewBox="0 0 200 130"
        className="absolute inset-0 w-full h-full"
        preserveAspectRatio="xMidYMid slice"
      >
        <defs>
          <linearGradient id={`${uid}-sky`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={pal.skyTop} />
            <stop offset="100%" stopColor={pal.skyBot} />
          </linearGradient>
          <radialGradient id={`${uid}-aura`} cx="50%" cy="45%" r="55%">
            <stop offset="0%" stopColor={card.color || accent} stopOpacity="0.55" />
            <stop offset="100%" stopColor={card.color || accent} stopOpacity="0" />
          </radialGradient>
        </defs>

        {/* Cielo + aura de color propio de la carta */}
        <rect width="200" height="130" fill={`url(#${uid}-sky)`} />
        <rect width="200" height="130" fill={`url(#${uid}-aura)`} />

        {/* Rayos celestiales */}
        <g opacity="0.55">
          <polygon points={`${sunX},${sunY} 10,130 55,130`} fill={pal.ray} />
          <polygon points={`${sunX},${sunY} 85,130 130,130`} fill={pal.ray} />
          <polygon points={`${sunX},${sunY} 150,130 195,130`} fill={pal.ray} />
        </g>

        {/* Estrellas / motas de energía */}
        {stars.map((s, idx) => (
          <circle key={idx} cx={s.cx} cy={s.cy} r={s.r} fill={pal.ring} opacity="0.7" />
        ))}

        {/* Sol / Luna / Orbe detrás del medallón */}
        <circle cx={sunX} cy={sunY} r="22" fill={pal.ring} opacity="0.18" />
        <circle cx={sunX} cy={sunY} r="13" fill={pal.ring} opacity="0.28" />

        {/* Arquitectura o paisaje según semilla */}
        {motif === 0 && (
          <>
            <path d="M0,105 L38,68 L74,95 L118,58 L162,92 L200,72 L200,130 L0,130 Z" fill={pal.hillBack} opacity="0.85" />
            <path d="M0,115 L52,85 L98,108 L146,82 L200,112 L200,130 L0,130 Z" fill={pal.hillFront} />
          </>
        )}
        {motif === 1 && (
          <>
            <path d="M0,110 Q100,78 200,110 L200,130 L0,130 Z" fill={pal.hillBack} opacity="0.85" />
            <rect x="26" y="72" width="12" height="58" fill={pal.hillFront} opacity="0.8" />
            <rect x="162" y="72" width="12" height="58" fill={pal.hillFront} opacity="0.8" />
            <path d="M0,118 L200,118 L200,130 L0,130 Z" fill={pal.hillFront} />
          </>
        )}
        {motif === 2 && (
          <>
            <ellipse cx="100" cy="65" rx="76" ry="30" fill="none" stroke={pal.ring} strokeWidth="0.9" opacity="0.35" transform="rotate(-12 100 65)" />
            <ellipse cx="100" cy="65" rx="76" ry="30" fill="none" stroke={pal.ring} strokeWidth="0.9" opacity="0.25" transform="rotate(14 100 65)" />
            <path d="M0,112 Q100,92 200,112 L200,130 L0,130 Z" fill={pal.hillFront} opacity="0.9" />
          </>
        )}

        {/* Círculo arcano central enmarcando el emblema */}
        <circle
          cx="100"
          cy="65"
          r="34"
          fill="none"
          stroke={pal.ring}
          strokeWidth="1.2"
          strokeDasharray="5 3"
          opacity="0.65"
        />
        <circle
          cx="100"
          cy="65"
          r="27"
          fill={card.rarity === 'common' ? 'rgba(255,248,235,0.65)' : 'rgba(8,12,24,0.55)'}
          stroke={pal.ring}
          strokeWidth="1.5"
          opacity="0.9"
        />
      </svg>

      {/* Emblema central con relieve */}
      <span
        className={`relative z-10 drop-shadow-[0_4px_10px_rgba(0,0,0,0.45)] transition-transform duration-200 ${
          compact ? 'text-3xl sm:text-4xl' : 'text-4xl sm:text-5xl'
        } ${hovering ? 'scale-110' : 'scale-100'}`}
      >
        {card.icon || '🃏'}
      </span>
    </div>
  );
}
