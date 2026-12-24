import React, { useEffect, useRef, useState } from 'react';
import { Flame, Lock, Play } from 'lucide-react';
import { useMagranaI18n } from '@magrana/ui';
import { type CardRarity, type EdukardCard } from '../types/edukard';
import { getRarityLabelKey } from '../i18n/messages';
import CardArtwork from './CardArtwork';

// Proporción oficial de carta TCG (63×88 mm ≈ 5:7). Todo el interior se maqueta
// en un lienzo canónico de 250×350 px y se escala uniformemente al ancho real
// del contenedor (como en Pokémon TCG Pocket), evitando cualquier deformación en móvil.
const BASE_CARD_WIDTH = 250;
const BASE_CARD_HEIGHT = 350;

interface CardVisualProps {
  card: EdukardCard;
  quantity?: number;
  everOwned?: boolean;
  requirementLabel?: string | null;
  canPlay?: boolean;
  isNew?: boolean;
  onStudyClick?: () => void;
  onPlayClick?: () => void;
  compact?: boolean;
}

interface TcgTheme {
  frameGradient: string;
  bodyGradient: string;
  artBg: string;
  textBoxBg: string;
  accent: string;
  titleColor: string;
  textColor: string;
  subTextColor: string;
  gemColor: string;
  label: string;
  outerGlow: string;
  isDark: boolean;
  isEpic: boolean;
  isLegendary: boolean;
}

const TCG_THEMES: Record<CardRarity, TcgTheme> = {
  common: {
    frameGradient: 'linear-gradient(135deg, #8D6E63 0%, #D7CCC8 35%, #6D4C41 70%, #BCAAA4 100%)',
    bodyGradient: 'linear-gradient(180deg, #F5E6C8 0%, #FDF3E3 50%, #EFE0BE 100%)',
    artBg: 'radial-gradient(circle at 50% 45%, rgba(255,250,240,0.85) 0%, rgba(215,192,155,0.55) 100%)',
    textBoxBg: 'rgba(109, 76, 65, 0.08)',
    accent: '#6D4C41',
    titleColor: '#3E2723',
    textColor: '#4E342E',
    subTextColor: '#795548',
    gemColor: '#8D6E63',
    label: 'COMÚN',
    outerGlow: '0 8px 20px -6px rgba(62, 39, 35, 0.35)',
    isDark: false,
    isEpic: false,
    isLegendary: false,
  },
  rare: {
    frameGradient: 'linear-gradient(135deg, #1A3A5C 0%, #64B5F6 35%, #0D2137 70%, #4A90D9 100%)',
    bodyGradient: 'linear-gradient(180deg, #071320 0%, #0F2944 50%, #050D15 100%)',
    artBg: 'radial-gradient(circle at 50% 45%, rgba(74,144,217,0.32) 0%, rgba(5,13,21,0.88) 100%)',
    textBoxBg: 'rgba(74, 144, 217, 0.12)',
    accent: '#64B5F6',
    titleColor: '#E3F2FD',
    textColor: '#BBDEFB',
    subTextColor: '#78B0E0',
    gemColor: '#42A5F5',
    label: 'RARA',
    outerGlow: '0 10px 26px -6px rgba(74, 144, 217, 0.45)',
    isDark: true,
    isEpic: false,
    isLegendary: false,
  },
  epic: {
    frameGradient: 'linear-gradient(135deg, #9B59B6 0%, #E8DAEF 35%, #6C3483 70%, #BB8FCE 100%)',
    bodyGradient: 'linear-gradient(180deg, #11021B 0%, #26063D 50%, #0D0015 100%)',
    artBg: 'radial-gradient(circle at 50% 45%, rgba(206,147,216,0.32) 0%, rgba(13,0,21,0.9) 100%)',
    textBoxBg: 'rgba(206, 147, 216, 0.12)',
    accent: '#CE93D8',
    titleColor: '#F3E5F5',
    textColor: '#E1BEE7',
    subTextColor: '#B388C4',
    gemColor: '#AB47BC',
    label: 'ÉPICA',
    outerGlow: '0 12px 30px -6px rgba(155, 89, 182, 0.55)',
    isDark: true,
    isEpic: true,
    isLegendary: false,
  },
  legendary: {
    frameGradient: 'linear-gradient(135deg, #FFD700 0%, #FFF8DC 30%, #B8860B 65%, #FFD700 100%)',
    bodyGradient: 'linear-gradient(180deg, #1D1000 0%, #3F2400 50%, #160C00 100%)',
    artBg: 'radial-gradient(circle at 50% 45%, rgba(255,215,0,0.34) 0%, rgba(22,12,0,0.92) 100%)',
    textBoxBg: 'rgba(255, 215, 0, 0.11)',
    accent: '#FFD700',
    titleColor: '#FFF5B8',
    textColor: '#F5DFA0',
    subTextColor: '#C9A449',
    gemColor: '#FFD700',
    label: 'LEGENDARIA',
    outerGlow: '0 14px 34px -6px rgba(255, 215, 0, 0.5)',
    isDark: true,
    isEpic: false,
    isLegendary: true,
  },
};

export default function CardVisual({
  card,
  quantity,
  everOwned = true,
  requirementLabel,
  canPlay = false,
  isNew = false,
  onPlayClick,
  compact = false,
}: CardVisualProps) {
  const { t } = useMagranaI18n();
  const theme = TCG_THEMES[card.rarity] || TCG_THEMES.common;
  const rarityLabel = t(getRarityLabelKey(card.rarity), undefined, theme.label).toUpperCase();
  const isLockedInAlbum = quantity === 0 && !everOwned;
  const outerRef = useRef<HTMLDivElement | null>(null);
  const [scale, setScale] = useState(1);
  const [tilt, setTilt] = useState({ rx: 0, ry: 0, gx: 50, gy: 50, hovering: false });

  useEffect(() => {
    const el = outerRef.current;
    if (!el) return;
    const updateScale = () => {
      const w = el.clientWidth;
      if (w > 0) {
        setScale(w / BASE_CARD_WIDTH);
      }
    };
    updateScale();
    if (typeof ResizeObserver !== 'undefined') {
      const ro = new ResizeObserver(updateScale);
      ro.observe(el);
      return () => ro.disconnect();
    }
    window.addEventListener('resize', updateScale);
    return () => window.removeEventListener('resize', updateScale);
  }, []);

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    if (isLockedInAlbum) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const px = (e.clientX - rect.left) / rect.width;
    const py = (e.clientY - rect.top) / rect.height;
    setTilt({
      rx: -(py - 0.5) * 14,
      ry: (px - 0.5) * 16,
      gx: px * 100,
      gy: py * 100,
      hovering: true,
    });
  };

  const handleMouseLeave = () => {
    setTilt({ rx: 0, ry: 0, gx: 50, gy: 50, hovering: false });
  };

  const isCoinsPrivilege = card.kind === 'privilege' && card.effect_type === 'coins' && (card.effect_coins || 0) > 0;
  const hasFooterAction = Boolean(onPlayClick && !isLockedInAlbum);
  const hasRequirement = Boolean(requirementLabel && !isLockedInAlbum);

  return (
    <div
      ref={outerRef}
      onMouseMove={handleMouseMove}
      onMouseLeave={handleMouseLeave}
      style={{
        aspectRatio: `${BASE_CARD_WIDTH} / ${BASE_CARD_HEIGHT}`,
        transform: tilt.hovering
          ? `perspective(900px) rotateX(${tilt.rx}deg) rotateY(${tilt.ry}deg) scale(1.03)`
          : 'perspective(900px) rotateX(0deg) rotateY(0deg) scale(1)',
        transition: tilt.hovering ? 'transform 80ms ease-out' : 'transform 260ms ease-out',
      }}
      className="relative w-full select-none"
    >
      {/* Lienzo canónico 250×350 escalado proporcionalmente para no deformarse nunca */}
      <div
        style={{
          width: BASE_CARD_WIDTH,
          height: BASE_CARD_HEIGHT,
          transform: `scale(${scale})`,
          transformOrigin: 'top left',
          boxShadow: isLockedInAlbum ? 'none' : theme.outerGlow,
          background: theme.frameGradient,
        }}
        className={`absolute top-0 left-0 flex flex-col rounded-[18px] p-[5px] ${
          isLockedInAlbum ? 'opacity-45 grayscale' : ''
        }`}
      >
      {/* Cuerpo interior de la carta */}
      <div
        style={{ background: theme.bodyGradient }}
        className="relative w-full h-full flex-1 rounded-[13px] overflow-hidden flex flex-col justify-between p-2.5"
      >
        {/* Efecto Holográfico Arcoíris (Legendaria) */}
        {theme.isLegendary && !isLockedInAlbum && (
          <div
            className="pointer-events-none absolute inset-0 z-20 opacity-40 mix-blend-screen transition-opacity"
            style={{
              background: `linear-gradient(${115 + tilt.ry * 2}deg, transparent 15%, rgba(255,0,128,0.38) 32%, rgba(255,215,0,0.42) 48%, rgba(0,255,170,0.34) 64%, rgba(0,136,255,0.38) 78%, transparent 92%)`,
              backgroundPosition: `${tilt.gx}% ${tilt.gy}%`,
            }}
          />
        )}

        {/* Destello sutil en Épica */}
        {theme.isEpic && !isLockedInAlbum && (
          <div
            className="pointer-events-none absolute inset-0 z-20 opacity-35 mix-blend-screen"
            style={{
              background: `radial-gradient(circle at ${tilt.gx}% ${tilt.gy}%, rgba(232,218,239,0.45) 0%, transparent 60%)`,
            }}
          />
        )}

        {/* 1. BARRA DE TÍTULO + MEDALLÓN DE COPIAS / MONEDAS */}
        <div
          className="relative z-10 flex items-center justify-between gap-1.5 px-2 py-1 rounded-lg border"
          style={{
            backgroundColor: theme.isDark ? 'rgba(0,0,0,0.38)' : 'rgba(255,255,255,0.55)',
            borderColor: `${theme.accent}55`,
          }}
        >
          <h4
            style={{ color: theme.titleColor }}
            className="font-black text-[12px] leading-tight line-clamp-2 break-words min-w-0"
            title={isLockedInAlbum ? t('card.undiscoveredTitle') : card.title}
          >
            {isLockedInAlbum ? '???' : card.title}
          </h4>

          <div className="flex items-center gap-1 shrink-0">
            {quantity !== undefined && quantity > 0 && (
              <span
                className="min-w-[24px] h-5 px-1.5 rounded-full text-[10px] font-black flex items-center justify-center border shadow-xs"
                style={{
                  backgroundColor: theme.isDark ? `${theme.accent}30` : '#6D4C41',
                  borderColor: theme.accent,
                  color: theme.isDark ? theme.titleColor : '#FFF8E7',
                }}
              >
                x{quantity}
              </span>
            )}
            {quantity === undefined && isCoinsPrivilege && (
              <span
                className="px-1.5 h-5 rounded-full text-[10px] font-black flex items-center justify-center border"
                style={{
                  backgroundColor: 'rgba(255,215,0,0.2)',
                  borderColor: '#FFD700',
                  color: '#FFE87C',
                }}
              >
                +{card.effect_coins}🪙
              </span>
            )}
          </div>
        </div>

        {/* 2. VENTANA DE ARTE / ILUSTRACIÓN TCG */}
        <div
          className={`relative z-10 mt-1.5 shrink-0 w-full ${
            compact || (hasFooterAction && hasRequirement) ? 'aspect-[16/10]' : 'aspect-[4/3]'
          } rounded-xl border-2 flex items-center justify-center overflow-hidden`}
          style={{
            background: theme.artBg,
            borderColor: `${theme.accent}70`,
            boxShadow: 'inset 0 0 18px rgba(0,0,0,0.35)',
          }}
        >
          <CardArtwork
            card={card}
            accent={theme.accent}
            isLocked={isLockedInAlbum}
            compact={compact}
            hovering={tilt.hovering}
          />

          {/* Ornamentos de esquina */}
          <span
            className="absolute top-1 left-1.5 z-10 text-[9px] opacity-70 pointer-events-none"
            style={{ color: theme.accent }}
          >
            ✦
          </span>
          <span
            className="absolute top-1 right-1.5 z-10 text-[9px] opacity-70 pointer-events-none"
            style={{ color: theme.accent }}
          >
            ✦
          </span>

          {/* Etiqueta ¡NUEVA! */}
          {isNew && (
            <span className="absolute top-1.5 left-1/2 -translate-x-1/2 z-10 px-2 py-0.5 rounded-full bg-emerald-400 text-slate-950 text-[9px] font-black uppercase tracking-wider shadow animate-pulse">
              {t('card.newBadge')}
            </span>
          )}

          {/* Etiqueta de monedas auto en privilegio */}
          {isCoinsPrivilege && !isLockedInAlbum && (
            <span
              className="absolute bottom-1.5 right-1.5 z-10 px-1.5 py-0.5 rounded-md text-[9px] font-black border"
              style={{
                backgroundColor: 'rgba(0,0,0,0.6)',
                borderColor: '#FFD700',
                color: '#FFE87C',
              }}
            >
              ⚡ +{card.effect_coins} 🪙
            </span>
          )}
        </div>

        {/* 3. FILA DE TIPO + GEMA DE RAREZA */}
        <div
          className="relative z-10 mt-1.5 pb-1 flex items-center justify-between gap-1 border-b"
          style={{ borderColor: `${theme.accent}40` }}
        >
          <span
            style={{ color: theme.accent }}
            className="text-[9px] sm:text-[10px] font-extrabold uppercase tracking-wider truncate"
          >
            {card.kind === 'study'
              ? t('card.kindStudy')
              : card.scope_label
              ? `⭐ ${card.scope_label}`
              : t('card.kindPrivilege')}
          </span>
          <span
            className="inline-flex items-center gap-1 text-[9px] font-black uppercase tracking-widest shrink-0"
            style={{ color: theme.subTextColor }}
          >
            <span
              className="w-2 h-2 rounded-full inline-block"
              style={{ backgroundColor: theme.gemColor, boxShadow: `0 0 6px ${theme.gemColor}` }}
            />
            {rarityLabel}
          </span>
        </div>

        {/* 4. CAJA DE DESCRIPCIÓN / EFECTO + REQUISITO (ajustada a la proporción fija 5:7) */}
        <div
          className="relative z-10 mt-1.5 flex-1 min-h-0 overflow-hidden rounded-lg px-2 py-1.5 flex flex-col justify-between gap-1"
          style={{ backgroundColor: theme.textBoxBg }}
        >
          <p
            style={{ color: theme.textColor }}
            className={`leading-snug text-[10.5px] whitespace-pre-line break-words ${
              hasFooterAction && hasRequirement
                ? 'line-clamp-3'
                : hasFooterAction || hasRequirement
                ? 'line-clamp-4'
                : 'line-clamp-5'
            } ${theme.isDark ? 'font-medium' : 'font-serif'}`}
            title={isLockedInAlbum ? t('card.lockedDesc') : card.summary}
          >
            {isLockedInAlbum
              ? t('card.lockedDesc')
              : card.summary}
          </p>

          {requirementLabel && !isLockedInAlbum && (
            <div
              className="text-[9.5px] font-bold px-1.5 py-0.5 rounded-md flex items-center gap-1 leading-tight border shrink-0"
              style={{
                backgroundColor: theme.isDark ? 'rgba(0,0,0,0.45)' : 'rgba(109,76,65,0.12)',
                borderColor: `${theme.accent}45`,
                color: theme.isDark ? '#FDE68A' : '#5D4037',
              }}
              title={requirementLabel}
            >
              <Flame className="w-2.5 h-2.5 text-amber-500 shrink-0" />
              <span className="truncate">{requirementLabel}</span>
            </div>
          )}
        </div>

        {/* 5. PIE DE CARTA: ACCIÓN DE JUEGO O ESTADO */}
        <div className="relative z-10 mt-1.5">
          {onPlayClick && !isLockedInAlbum ? (
            <button
              type="button"
              disabled={!canPlay}
              onClick={onPlayClick}
              className={`w-full py-1.5 px-2.5 rounded-lg text-[11px] font-black uppercase tracking-wide flex items-center justify-center gap-1.5 transition cursor-pointer ${
                canPlay
                  ? 'bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-400 hover:to-orange-400 text-slate-950 shadow'
                  : theme.isDark
                  ? 'bg-white/10 text-slate-400 cursor-not-allowed'
                  : 'bg-black/10 text-stone-500 cursor-not-allowed'
              }`}
            >
              {canPlay ? <Play className="w-3 h-3 fill-current" /> : <Lock className="w-3 h-3" />}
              <span>{canPlay ? t('card.playBtn') : t('card.lockedBtn')}</span>
            </button>
          ) : (
            <div className="flex items-center justify-between text-[9px] font-bold px-0.5 opacity-80">
              <span style={{ color: theme.subTextColor }}>
                {isLockedInAlbum
                  ? t('card.statusUndiscovered')
                  : quantity === 0 && everOwned
                  ? t('card.statusInAlbum')
                  : card.kind === 'study'
                  ? t('card.statusCollection')
                  : t('card.statusEffect')}
              </span>
              {theme.isLegendary && !isLockedInAlbum && (
                <span className="text-[11px] text-amber-400 leading-none">✦</span>
              )}
            </div>
          )}
        </div>
      </div>
      </div>
    </div>
  );
}
