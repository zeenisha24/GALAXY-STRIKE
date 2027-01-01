import React from 'react';
import { motion } from 'framer-motion';
import { Home, Play, RotateCcw, Volume2, VolumeX } from 'lucide-react';

interface PauseMenuProps {
  muted: boolean;
  onResume: () => void;
  onRestart: () => void;
  onMainMenu: () => void;
  onToggleMute: () => void;
}

export const PauseMenu: React.FC<PauseMenuProps> = ({
  muted,
  onResume,
  onRestart,
  onMainMenu,
  onToggleMute,
}) => {
  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 z-30 flex items-center justify-center p-4 bg-[#02040a]/72"
    >
      <motion.div
        initial={{ scale: 0.94, opacity: 0, y: 12 }}
        animate={{ scale: 1, opacity: 1, y: 0 }}
        exit={{ scale: 0.94, opacity: 0, y: 12 }}
        transition={{ duration: 0.2 }}
        className="w-full max-w-sm rounded-lg bg-[#080d22] border border-cyan-400/25 p-6 text-center shadow-2xl"
      >
        <h2 className="font-display text-2xl font-black tracking-[0.16em] text-white">
          PAUSED
        </h2>
        <p className="mt-1.5 text-xs font-hud tracking-wider text-slate-400">
          Press P or click Resume to continue
        </p>

        <div className="mt-6 flex flex-col gap-3">
          <button
            type="button"
            onClick={onResume}
            className="w-full min-h-[48px] py-3 rounded-md bg-cyan-400 hover:bg-cyan-300 text-slate-950 font-display text-sm font-extrabold tracking-[0.14em] uppercase flex items-center justify-center gap-2 transition-colors cursor-pointer"
          >
            <Play className="w-4 h-4 fill-slate-950" />
            Resume
          </button>

          <button
            type="button"
            onClick={onRestart}
            className="w-full min-h-[48px] py-3 rounded-md bg-white/8 hover:bg-white/14 border border-white/15 text-white font-hud text-sm font-semibold tracking-[0.12em] uppercase flex items-center justify-center gap-2 transition-colors cursor-pointer"
          >
            <RotateCcw className="w-4 h-4 text-cyan-300" />
            Restart
          </button>

          <button
            type="button"
            onClick={onToggleMute}
            className="w-full min-h-[46px] py-2.5 rounded-md bg-white/5 hover:bg-white/12 border border-white/10 text-slate-200 font-hud text-xs font-semibold tracking-[0.12em] uppercase flex items-center justify-center gap-2 transition-colors cursor-pointer"
          >
            {muted ? <VolumeX className="w-4 h-4 text-rose-400" /> : <Volume2 className="w-4 h-4 text-cyan-300" />}
            {muted ? 'Unmute Sound' : 'Mute Sound'}
          </button>

          <button
            type="button"
            onClick={onMainMenu}
            className="w-full min-h-[44px] py-2.5 rounded-md text-slate-400 hover:text-white font-hud text-xs font-semibold tracking-[0.12em] uppercase flex items-center justify-center gap-2 transition-colors cursor-pointer"
          >
            <Home className="w-4 h-4" />
            Main Menu
          </button>
        </div>
      </motion.div>
    </motion.div>
  );
};
