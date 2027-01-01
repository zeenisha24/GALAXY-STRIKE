import React, { useRef } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Crosshair, Pause, Shield, Volume2, VolumeX, Zap } from 'lucide-react';
import { GalaxyStrikeEngine } from '../game/engine';
import { GAME_CONFIG, GameSnapshot, PLAY_BOUNDS } from '../game/types';

interface GameHUDProps {
  snapshot: GameSnapshot;
  engine: GalaxyStrikeEngine;
  onPause: () => void;
  onToggleMute: () => void;
}

const ShipLifeIcon: React.FC<{ active: boolean }> = ({ active }) => (
  <svg
    viewBox="0 0 24 24"
    className={`w-5 h-5 transition-opacity ${active ? 'text-cyan-300 opacity-100' : 'text-slate-600 opacity-40'}`}
    fill="currentColor"
    aria-hidden="true"
  >
    <path d="M12 2L14.5 9.5L21 15L19.5 17.5L14 15.5L13.5 19L16 21L12 20L8 21L10.5 19L10 15.5L4.5 17.5L3 15L9.5 9.5L12 2Z" />
  </svg>
);

export const GameHUD: React.FC<GameHUDProps> = ({
  snapshot,
  engine,
  onPause,
  onToggleMute,
}) => {
  const dragRef = useRef<{
    pointerId: number;
    startX: number;
    startY: number;
    shipStartX: number;
    shipStartY: number;
  } | null>(null);

  const mapMouseToWorld = (clientX: number, clientY: number) => {
    const w = Math.max(320, window.innerWidth);
    const h = Math.max(480, window.innerHeight);
    // Map cursor position smoothly into playable corridor bounds (with slight edge padding)
    const nx = ((clientX / w) - 0.5) * 2.18;
    const ny = -(((clientY / h) - 0.5) * 2.18);
    engine.input.mouseTargetX = Math.max(-PLAY_BOUNDS.halfW, Math.min(PLAY_BOUNDS.halfW, nx * PLAY_BOUNDS.halfW));
    engine.input.mouseTargetY = Math.max(-PLAY_BOUNDS.halfH, Math.min(PLAY_BOUNDS.halfH, ny * PLAY_BOUNDS.halfH));
  };

  const handleDragStart = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerType === 'mouse') {
      if (e.button === 0) {
        mapMouseToWorld(e.clientX, e.clientY);
        engine.input.mouseActive = true;
        engine.input.mouseFire = true;
      }
      return;
    }

    if (dragRef.current !== null) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    dragRef.current = {
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      shipStartX: engine.player.x,
      shipStartY: engine.player.y,
    };
    engine.input.mouseActive = false;
    engine.input.touchActive = true;
    engine.input.touchTargetX = engine.player.x;
    engine.input.touchTargetY = engine.player.y;
  };

  const handleDragMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerType === 'mouse') {
      mapMouseToWorld(e.clientX, e.clientY);
      engine.input.mouseActive = true;
      return;
    }

    if (!dragRef.current || dragRef.current.pointerId !== e.pointerId) return;
    const w = Math.max(320, window.innerWidth);
    const h = Math.max(480, window.innerHeight);
    const dx = ((e.clientX - dragRef.current.startX) / (w * 0.42)) * PLAY_BOUNDS.halfW;
    const dy = -((e.clientY - dragRef.current.startY) / (h * 0.42)) * PLAY_BOUNDS.halfH;
    engine.input.touchTargetX = Math.max(-PLAY_BOUNDS.halfW, Math.min(PLAY_BOUNDS.halfW, dragRef.current.shipStartX + dx));
    engine.input.touchTargetY = Math.max(-PLAY_BOUNDS.halfH, Math.min(PLAY_BOUNDS.halfH, dragRef.current.shipStartY + dy));
  };

  const handleDragEnd = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerType === 'mouse') {
      engine.input.mouseFire = false;
      return;
    }

    if (!dragRef.current || dragRef.current.pointerId !== e.pointerId) return;
    dragRef.current = null;
    engine.input.touchActive = false;
  };

  const handlePointerLeave = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerType === 'mouse') {
      engine.input.mouseActive = false;
      engine.input.mouseFire = false;
    }
  };

  const handleFireDown = (e: React.PointerEvent<HTMLButtonElement>) => {
    e.stopPropagation();
    e.currentTarget.setPointerCapture(e.pointerId);
    engine.input.touchFire = true;
  };

  const handleFireUp = (e: React.PointerEvent<HTMLButtonElement>) => {
    e.stopPropagation();
    engine.input.touchFire = false;
  };

  const hpPercent = Math.max(0, Math.min(100, (snapshot.health / snapshot.maxHealth) * 100));
  const waveProgress = Math.max(
    0,
    Math.min(100, ((snapshot.waveTotalEnemies - snapshot.waveEnemiesLeft) / snapshot.waveTotalEnemies) * 100),
  );

  return (
    <div className="fixed inset-0 z-20 pointer-events-none">
      {/* Mouse steering & touch-and-drag steering zone across screen */}
      <div
        onPointerDown={handleDragStart}
        onPointerMove={handleDragMove}
        onPointerUp={handleDragEnd}
        onPointerCancel={handleDragEnd}
        onPointerLeave={handlePointerLeave}
        className="absolute inset-0 pointer-events-auto touch-none-strict cursor-crosshair"
        aria-label="Move mouse or touch and drag to steer spaceship"
      />

      {/* Top HUD Bar */}
      <div className="relative z-10 flex items-start justify-between gap-2 sm:gap-4 p-3.5 sm:p-5 pointer-events-none">
        {/* Top-Left: Score & High Score */}
        <div className="flex flex-col">
          <span className="font-hud text-[11px] font-semibold tracking-widest text-cyan-300/90 uppercase">
            Score
          </span>
          <div className="flex items-baseline gap-2.5">
            <span className="font-display text-2xl sm:text-3xl font-extrabold text-white tabular-nums tracking-wider leading-none">
              {snapshot.score.toLocaleString()}
            </span>
            {snapshot.combo > 1 && (
              <span className="font-hud text-sm font-bold text-amber-300 tabular-nums">
                {snapshot.combo}x
              </span>
            )}
          </div>
          <span className="mt-1 font-hud text-[11px] text-slate-300/80 tabular-nums tracking-wide">
            Best {snapshot.bestScore.toLocaleString()}
          </span>
        </div>

        {/* Top-Center: Wave indicator */}
        <div className="hidden xs:flex sm:flex flex-col items-center min-w-[120px] sm:min-w-[164px]">
          <div className="flex items-center gap-2 font-hud text-xs font-semibold tracking-[0.14em] text-white uppercase">
            <span>Wave {snapshot.wave}</span>
            <span aria-hidden="true" className="text-slate-500">·</span>
            <span className="text-cyan-300 tabular-nums">{snapshot.waveEnemiesLeft} left</span>
          </div>
          <div className="mt-1.5 w-full h-1.5 rounded-full bg-white/15 overflow-hidden">
            <div
              className="h-full bg-cyan-400 transition-[width] duration-150"
              style={{ width: `${waveProgress}%` }}
            />
          </div>
        </div>

        {/* Top-Right: Audio & Pause */}
        <div className="pointer-events-auto flex items-center gap-2">
          <button
            type="button"
            onClick={onToggleMute}
            aria-label={snapshot.muted ? 'Unmute audio' : 'Mute audio'}
            className="w-11 h-11 flex items-center justify-center rounded-md bg-[#060918]/80 border border-white/15 text-slate-100 hover:border-cyan-400/60 transition-colors cursor-pointer"
          >
            {snapshot.muted ? <VolumeX className="w-4 h-4 text-rose-400" /> : <Volume2 className="w-4 h-4 text-cyan-300" />}
          </button>
          <button
            type="button"
            onClick={onPause}
            aria-label="Pause game"
            className="h-11 px-3 sm:px-3.5 flex items-center gap-1.5 rounded-md bg-[#060918]/80 border border-white/15 text-slate-100 hover:border-cyan-400/60 transition-colors cursor-pointer"
          >
            <Pause className="w-4 h-4 text-cyan-300" />
            <span className="hidden sm:inline font-hud text-xs font-semibold tracking-wider uppercase">
              Pause
            </span>
          </button>
        </div>
      </div>

      {/* Wave Announcement Banner */}
      <AnimatePresence>
        {snapshot.waveBanner && (
          <motion.div
            key={snapshot.waveBanner}
            initial={{ opacity: 0, scale: 0.9, y: -12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 1.05, y: -8 }}
            transition={{ duration: 0.25 }}
            className="absolute top-[22%] left-1/2 -translate-x-1/2 text-center pointer-events-none"
          >
            <div className="font-display text-3xl sm:text-5xl font-black tracking-[0.2em] text-white drop-shadow-[0_0_24px_rgba(34,211,238,0.65)]">
              {snapshot.waveBanner}
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Pickup Notice Toast */}
      <AnimatePresence>
        {snapshot.pickupNotice && (
          <motion.div
            key={snapshot.pickupNotice}
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.2 }}
            className="absolute top-[33%] left-1/2 -translate-x-1/2 font-hud text-sm sm:text-base font-bold tracking-[0.18em] text-cyan-200 uppercase pointer-events-none drop-shadow-[0_2px_12px_rgba(34,211,238,0.6)]"
          >
            {snapshot.pickupNotice}
          </motion.div>
        )}
      </AnimatePresence>

      {/* Bottom HUD: Health, Lives, Active Power-ups & Mobile Fire Button */}
      <div className="absolute bottom-0 left-0 right-0 flex items-end justify-between p-3.5 sm:p-5 pointer-events-none">
        {/* Bottom-Left: Hull Health & Lives */}
        <div className="flex flex-col gap-2 min-w-[168px] sm:min-w-[220px]">
          {/* Active Power-Up Timers */}
          <div className="flex flex-col gap-1.5">
            {snapshot.shieldTimeLeft > 0 && (
              <div className="flex items-center gap-2">
                <Shield className="w-3.5 h-3.5 text-cyan-300 shrink-0" />
                <div className="w-28 sm:w-32 h-1.5 rounded-full bg-white/15 overflow-hidden">
                  <div
                    className="h-full bg-cyan-300"
                    style={{ width: `${Math.min(100, (snapshot.shieldTimeLeft / GAME_CONFIG.shieldDuration) * 100)}%` }}
                  />
                </div>
                <span className="font-hud text-[11px] font-semibold text-cyan-200 tabular-nums">
                  {snapshot.shieldTimeLeft.toFixed(1)}s
                </span>
              </div>
            )}
            {snapshot.rapidFireTimeLeft > 0 && (
              <div className="flex items-center gap-2">
                <Zap className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                <div className="w-28 sm:w-32 h-1.5 rounded-full bg-white/15 overflow-hidden">
                  <div
                    className="h-full bg-amber-400"
                    style={{ width: `${Math.min(100, (snapshot.rapidFireTimeLeft / GAME_CONFIG.rapidFireDuration) * 100)}%` }}
                  />
                </div>
                <span className="font-hud text-[11px] font-semibold text-amber-200 tabular-nums">
                  {snapshot.rapidFireTimeLeft.toFixed(1)}s
                </span>
              </div>
            )}
          </div>

          {/* Lives Row */}
          <div className="flex items-center gap-1" aria-label={`${snapshot.lives} lives remaining`}>
            {Array.from({ length: Math.max(3, snapshot.lives) }).map((_, i) => (
              <ShipLifeIcon key={i} active={i < snapshot.lives} />
            ))}
            <span className="ml-2 font-hud text-[11px] font-semibold tracking-wider text-slate-300 uppercase sm:hidden">
              W{snapshot.wave}
            </span>
          </div>

          {/* Hull Bar */}
          <div>
            <div className="flex items-center justify-between text-[11px] font-hud font-semibold tracking-wider uppercase mb-1">
              <span className="text-slate-300">Hull</span>
              <span className={`tabular-nums ${hpPercent <= 30 ? 'text-rose-400' : 'text-white'}`}>
                {snapshot.health}%
              </span>
            </div>
            <div className="w-full h-2.5 rounded-sm bg-[#060918]/85 border border-white/15 overflow-hidden p-[1px]">
              <div
                className={`h-full transition-[width] duration-150 ${
                  hpPercent <= 30 ? 'bg-rose-500' : hpPercent <= 60 ? 'bg-amber-400' : 'bg-cyan-400'
                }`}
                style={{ width: `${hpPercent}%` }}
              />
            </div>
          </div>
        </div>

        {/* Bottom-Right: Responsive Large Fire Button (Touch/Mobile & Pointer) */}
        <button
          type="button"
          onPointerDown={handleFireDown}
          onPointerUp={handleFireUp}
          onPointerCancel={handleFireUp}
          aria-label="Fire lasers"
          className="pointer-events-auto touch-none-strict lg:hidden w-20 h-20 sm:w-24 sm:h-24 rounded-full bg-cyan-400/25 active:bg-cyan-400/55 border-2 border-cyan-300/80 text-white flex flex-col items-center justify-center gap-0.5 shadow-[0_0_24px_rgba(34,211,238,0.35)] active:scale-95 transition-transform cursor-pointer"
        >
          <Crosshair className="w-7 h-7 text-cyan-200" />
          <span className="font-display text-[10px] font-bold tracking-[0.14em] uppercase">Fire</span>
        </button>
      </div>
    </div>
  );
};
