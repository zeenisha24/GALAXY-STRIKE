import React from 'react';
import { motion } from 'framer-motion';
import { Home, RotateCcw, Trophy } from 'lucide-react';
import { GameSnapshot } from '../game/types';

interface GameOverMenuProps {
  snapshot: GameSnapshot;
  onPlayAgain: () => void;
  onMainMenu: () => void;
}

export const GameOverMenu: React.FC<GameOverMenuProps> = ({
  snapshot,
  onPlayAgain,
  onMainMenu,
}) => {
  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 z-30 flex items-center justify-center p-4 bg-[#02040a]/78"
    >
      <motion.div
        initial={{ scale: 0.92, opacity: 0, y: 16 }}
        animate={{ scale: 1, opacity: 1, y: 0 }}
        exit={{ scale: 0.92, opacity: 0, y: 16 }}
        transition={{ duration: 0.24, ease: [0.16, 1, 0.3, 1] }}
        className="w-full max-w-md rounded-lg bg-[#080d22] border border-rose-500/35 p-6 sm:p-7 text-center shadow-2xl"
      >
        <h2 className="font-display text-3xl font-black tracking-[0.16em] text-white">
          GAME OVER
        </h2>

        {snapshot.isNewBest && (
          <div className="mt-2 inline-flex items-center gap-1.5 font-hud text-xs font-bold tracking-[0.16em] text-amber-300 uppercase">
            <Trophy className="w-4 h-4" />
            New Best Score
          </div>
        )}

        <div className="mt-6 grid grid-cols-2 gap-4 py-4 border-y border-white/10">
          <div>
            <div className="font-hud text-[11px] tracking-widest text-slate-400 uppercase">Score</div>
            <div className="mt-1 font-display text-2xl font-extrabold text-cyan-300 tabular-nums">
              {snapshot.score.toLocaleString()}
            </div>
          </div>
          <div>
            <div className="font-hud text-[11px] tracking-widest text-slate-400 uppercase">Best</div>
            <div className="mt-1 font-display text-2xl font-extrabold text-white tabular-nums">
              {snapshot.bestScore.toLocaleString()}
            </div>
          </div>
          <div>
            <div className="font-hud text-[11px] tracking-widest text-slate-400 uppercase">Wave</div>
            <div className="mt-1 font-display text-xl font-bold text-white tabular-nums">
              {snapshot.wave}
            </div>
          </div>
          <div>
            <div className="font-hud text-[11px] tracking-widest text-slate-400 uppercase">Destroyed</div>
            <div className="mt-1 font-display text-xl font-bold text-white tabular-nums">
              {snapshot.enemiesDestroyed}
            </div>
          </div>
        </div>

        <div className="mt-6 flex flex-col gap-3">
          <button
            type="button"
            onClick={onPlayAgain}
            className="w-full min-h-[50px] py-3 rounded-md bg-cyan-400 hover:bg-cyan-300 text-slate-950 font-display text-sm font-extrabold tracking-[0.14em] uppercase flex items-center justify-center gap-2 shadow-[0_0_24px_rgba(34,211,238,0.4)] transition-all cursor-pointer"
          >
            <RotateCcw className="w-4 h-4" />
            Play Again
          </button>

          <button
            type="button"
            onClick={onMainMenu}
            className="w-full min-h-[46px] py-2.5 rounded-md bg-white/6 hover:bg-white/12 border border-white/15 text-slate-200 font-hud text-xs font-semibold tracking-[0.12em] uppercase flex items-center justify-center gap-2 transition-colors cursor-pointer"
          >
            <Home className="w-4 h-4" />
            Main Menu
          </button>
        </div>
      </motion.div>
    </motion.div>
  );
};
