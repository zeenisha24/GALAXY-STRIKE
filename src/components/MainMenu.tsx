import React from 'react';
import { motion } from 'framer-motion';
import { HelpCircle, Play, Trophy, Volume2, VolumeX } from 'lucide-react';

interface MainMenuProps {
  bestScore: number;
  muted: boolean;
  onPlay: () => void;
  onShowHelp: () => void;
  onToggleMute: () => void;
}

export const MainMenu: React.FC<MainMenuProps> = ({
  bestScore,
  muted,
  onPlay,
  onShowHelp,
  onToggleMute,
}) => {
  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.28 }}
      className="fixed inset-0 z-20 flex flex-col justify-between p-5 sm:p-8 pointer-events-none"
    >
      {/* Top Bar: Best Score (unboxed clean telemetry) & Audio Toggle */}
      <div className="flex items-start justify-between gap-4">
        <div className="pointer-events-auto flex flex-col gap-0.5">
          <div className="flex items-center gap-2 text-xs font-hud tracking-widest text-cyan-300/90 uppercase">
            <Trophy className="w-3.5 h-3.5 text-amber-400" />
            <span>Best Score</span>
          </div>
          <span className="font-display text-xl sm:text-2xl font-bold text-white tabular-nums tracking-wider">
            {bestScore.toLocaleString()}
          </span>
        </div>

        <button
          type="button"
          onClick={onToggleMute}
          aria-label={muted ? 'Unmute audio' : 'Mute audio'}
          className="pointer-events-auto flex items-center gap-2 px-3.5 py-2 min-h-[44px] rounded-md bg-[#060918]/80 border border-white/15 text-slate-100 hover:border-cyan-400/60 hover:text-cyan-200 transition-colors cursor-pointer"
        >
          {muted ? <VolumeX className="w-4 h-4 text-rose-400" /> : <Volume2 className="w-4 h-4 text-cyan-300" />}
          <span className="font-hud text-xs font-semibold tracking-wider uppercase whitespace-nowrap">
            {muted ? 'Sound Off' : 'Sound On'}
          </span>
        </button>
      </div>

      {/* Upper-Center Title Lockup (leaves center starfighter visible!) */}
      <div className="absolute top-[11%] sm:top-[12%] left-1/2 -translate-x-1/2 w-full max-w-3xl px-4 text-center">
        <motion.h1
          initial={{ y: -18, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
          className="font-display text-4xl sm:text-6xl md:text-7xl font-black tracking-[0.14em] text-white drop-shadow-[0_4px_24px_rgba(34,211,238,0.45)]"
        >
          GALAXY <span className="text-cyan-300">STRIKE</span>
        </motion.h1>
      </div>

      {/* Bottom Action Controls */}
      <motion.div
        initial={{ y: 20, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        transition={{ duration: 0.42, delay: 0.08, ease: [0.16, 1, 0.3, 1] }}
        className="flex flex-col items-center gap-4 pb-2 sm:pb-5"
      >
        <div className="pointer-events-auto flex flex-col sm:flex-row items-center gap-3 w-full max-w-md justify-center">
          <button
            type="button"
            onClick={onPlay}
            className="w-full sm:w-auto min-w-[200px] min-h-[52px] px-8 py-3.5 rounded-md bg-cyan-400 hover:bg-cyan-300 active:scale-[0.98] text-slate-950 font-display text-base font-extrabold tracking-[0.14em] uppercase flex items-center justify-center gap-2.5 shadow-[0_0_28px_rgba(34,211,238,0.45)] transition-all cursor-pointer whitespace-nowrap"
          >
            <Play className="w-5 h-5 fill-slate-950" />
            Play
          </button>

          <button
            type="button"
            onClick={onShowHelp}
            className="w-full sm:w-auto min-w-[175px] min-h-[52px] px-6 py-3.5 rounded-md bg-[#080d22]/85 hover:bg-[#10193b]/90 border border-white/20 hover:border-cyan-300/60 text-white font-hud text-sm font-semibold tracking-[0.12em] uppercase flex items-center justify-center gap-2 transition-all cursor-pointer whitespace-nowrap"
          >
            <HelpCircle className="w-4 h-4 text-cyan-300" />
            How to Play
          </button>
        </div>

        <p className="font-hud text-xs tracking-wider text-slate-300/80 text-center">
          WASD, Arrows, or Mouse to fly <span aria-hidden="true" className="mx-1.5 text-slate-500">·</span> Space or Click to fire <span aria-hidden="true" className="mx-1.5 text-slate-500">·</span> P to pause
        </p>
      </motion.div>
    </motion.div>
  );
};
