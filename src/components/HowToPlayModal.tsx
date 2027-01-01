import React from 'react';
import { motion } from 'framer-motion';
import { Heart, Shield, Smartphone, Monitor, X, Zap } from 'lucide-react';

interface HowToPlayModalProps {
  onClose: () => void;
}

export const HowToPlayModal: React.FC<HowToPlayModalProps> = ({ onClose }) => {
  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 z-40 flex items-center justify-center p-4 bg-[#02040a]/75"
      onClick={onClose}
    >
      <motion.div
        initial={{ scale: 0.94, opacity: 0, y: 12 }}
        animate={{ scale: 1, opacity: 1, y: 0 }}
        exit={{ scale: 0.94, opacity: 0, y: 12 }}
        transition={{ duration: 0.2 }}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-lg rounded-lg bg-[#080d22] border border-cyan-400/25 p-6 text-slate-100 shadow-2xl"
      >
        <div className="flex items-center justify-between pb-4 border-b border-white/10">
          <h2 className="font-display text-xl font-bold tracking-[0.12em] text-white">
            HOW TO PLAY
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close instructions"
            className="w-10 h-10 flex items-center justify-center rounded-md text-slate-400 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="mt-5 grid grid-cols-1 sm:grid-cols-2 gap-5">
          <div>
            <div className="flex items-center gap-2 text-cyan-300 font-hud text-sm font-semibold tracking-wider uppercase mb-2.5">
              <Monitor className="w-4 h-4" />
              Desktop
            </div>
            <ul className="space-y-2 text-sm text-slate-300">
              <li className="flex items-center justify-between gap-2">
                <span>Move ship</span>
                <span className="font-hud text-xs text-white bg-white/10 px-2 py-0.5 rounded">WASD / Arrows / Mouse</span>
              </li>
              <li className="flex items-center justify-between gap-2">
                <span>Fire lasers</span>
                <span className="font-hud text-xs text-white bg-white/10 px-2 py-0.5 rounded">Space / Click</span>
              </li>
              <li className="flex items-center justify-between gap-2">
                <span>Pause game</span>
                <span className="font-hud text-xs text-white bg-white/10 px-2 py-0.5 rounded">P</span>
              </li>
            </ul>
          </div>

          <div>
            <div className="flex items-center gap-2 text-cyan-300 font-hud text-sm font-semibold tracking-wider uppercase mb-2.5">
              <Smartphone className="w-4 h-4" />
              Mobile
            </div>
            <ul className="space-y-2 text-sm text-slate-300">
              <li>Touch and drag anywhere on the screen to steer smoothly.</li>
              <li>Hold the Fire button on the bottom right for continuous lasers.</li>
            </ul>
          </div>
        </div>

        <div className="mt-6 pt-5 border-t border-white/10">
          <h3 className="font-hud text-xs font-semibold tracking-widest text-slate-400 uppercase mb-3">
            Power-Ups
          </h3>
          <div className="grid grid-cols-3 gap-3 text-center">
            <div className="py-2.5 px-2 rounded-md bg-white/5 border border-white/10">
              <Shield className="w-5 h-5 mx-auto text-cyan-300 mb-1" />
              <div className="font-hud text-xs font-semibold text-white">Shield</div>
              <div className="text-[11px] text-slate-400">Absorbs hits</div>
            </div>
            <div className="py-2.5 px-2 rounded-md bg-white/5 border border-white/10">
              <Zap className="w-5 h-5 mx-auto text-amber-400 mb-1" />
              <div className="font-hud text-xs font-semibold text-white">Rapid Fire</div>
              <div className="text-[11px] text-slate-400">Triple lasers</div>
            </div>
            <div className="py-2.5 px-2 rounded-md bg-white/5 border border-white/10">
              <Heart className="w-5 h-5 mx-auto text-emerald-400 mb-1" />
              <div className="font-hud text-xs font-semibold text-white">Extra Life</div>
              <div className="text-[11px] text-slate-400">+1 life & repair</div>
            </div>
          </div>
        </div>

        <p className="mt-5 text-xs text-slate-400 leading-relaxed">
          Destroy waves of alien scouts, raiders, and heavy cruisers while dodging asteroids. You can also shoot asteroids to shatter them for bonus points and power-ups.
        </p>

        <button
          type="button"
          onClick={onClose}
          className="mt-5 w-full min-h-[46px] py-2.5 rounded-md bg-cyan-400 hover:bg-cyan-300 text-slate-950 font-display text-sm font-bold tracking-[0.12em] uppercase transition-colors cursor-pointer"
        >
          Got It
        </button>
      </motion.div>
    </motion.div>
  );
};
