import { useCallback, useEffect, useRef, useState } from 'react';
import { AnimatePresence } from 'framer-motion';
import { GameHUD } from './components/GameHUD';
import { GameOverMenu } from './components/GameOverMenu';
import { HowToPlayModal } from './components/HowToPlayModal';
import { MainMenu } from './components/MainMenu';
import { PauseMenu } from './components/PauseMenu';
import { SpaceScene } from './components/SpaceScene';
import { spaceAudio } from './game/audio';
import { GalaxyStrikeEngine } from './game/engine';
import { GameSnapshot } from './game/types';

export default function App() {
  const engineRef = useRef<GalaxyStrikeEngine | null>(null);
  const [snapshot, setSnapshot] = useState<GameSnapshot>(() => ({
    phase: 'menu',
    score: 0,
    bestScore: 0,
    isNewBest: false,
    health: 100,
    maxHealth: 100,
    lives: 3,
    wave: 1,
    waveEnemiesLeft: 0,
    waveTotalEnemies: 9,
    waveBanner: null,
    enemiesDestroyed: 0,
    combo: 1,
    shieldTimeLeft: 0,
    rapidFireTimeLeft: 0,
    pickupNotice: null,
    muted: spaceAudio.isMuted(),
  }));
  const [showHelp, setShowHelp] = useState(false);

  if (!engineRef.current) {
    engineRef.current = new GalaxyStrikeEngine((snap) => {
      setSnapshot(snap);
    });
  }
  const engine = engineRef.current;

  // Sync initial bestScore loaded from localStorage
  useEffect(() => {
    setSnapshot(engine.getSnapshot());
  }, [engine]);

  // Keyboard controls & cleanup
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const code = e.code;
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(code)) {
        e.preventDefault();
      }
      if (code === 'KeyA' || code === 'ArrowLeft') {
        engine.input.left = true;
        engine.input.mouseActive = false;
      }
      if (code === 'KeyD' || code === 'ArrowRight') {
        engine.input.right = true;
        engine.input.mouseActive = false;
      }
      if (code === 'KeyW' || code === 'ArrowUp') {
        engine.input.up = true;
        engine.input.mouseActive = false;
      }
      if (code === 'KeyS' || code === 'ArrowDown') {
        engine.input.down = true;
        engine.input.mouseActive = false;
      }
      if (code === 'Space') engine.input.fire = true;
      if (code === 'KeyP' && !e.repeat) {
        if (engine.phase === 'playing' || engine.phase === 'paused') {
          engine.togglePause();
        }
      }
      if (code === 'Escape' && !e.repeat) {
        if (showHelp) {
          setShowHelp(false);
        } else if (engine.phase === 'playing' || engine.phase === 'paused') {
          engine.togglePause();
        }
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      const code = e.code;
      if (code === 'KeyA' || code === 'ArrowLeft') engine.input.left = false;
      if (code === 'KeyD' || code === 'ArrowRight') engine.input.right = false;
      if (code === 'KeyW' || code === 'ArrowUp') engine.input.up = false;
      if (code === 'KeyS' || code === 'ArrowDown') engine.input.down = false;
      if (code === 'Space') engine.input.fire = false;
    };

    const onBlur = () => {
      engine.resetInputs();
    };

    window.addEventListener('keydown', onKeyDown, { passive: false });
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', onBlur);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onBlur);
    };
  }, [engine, showHelp]);

  // Stop audio loops on unmount
  useEffect(() => {
    return () => {
      spaceAudio.stopAll();
    };
  }, []);

  const handlePlay = useCallback(() => {
    setShowHelp(false);
    engine.startGame();
  }, [engine]);

  const handleShowHelp = useCallback(() => {
    spaceAudio.playClick();
    setShowHelp(true);
  }, []);

  const handleCloseHelp = useCallback(() => {
    spaceAudio.playClick();
    setShowHelp(false);
  }, []);

  const handleToggleMute = useCallback(() => {
    engine.toggleMute();
  }, [engine]);

  const handlePause = useCallback(() => {
    engine.togglePause();
  }, [engine]);

  const handleMainMenu = useCallback(() => {
    engine.returnToMenu();
  }, [engine]);

  return (
    <main className="relative w-screen h-screen overflow-hidden bg-[#03040a] select-none">
      {/* Persistent Full-Viewport 3D Space Canvas */}
      <SpaceScene engine={engine} />

      {/* Semantic UI Overlay Layer */}
      <AnimatePresence mode="wait">
        {snapshot.phase === 'menu' && (
          <MainMenu
            key="menu"
            bestScore={snapshot.bestScore}
            muted={snapshot.muted}
            onPlay={handlePlay}
            onShowHelp={handleShowHelp}
            onToggleMute={handleToggleMute}
          />
        )}

        {snapshot.phase === 'playing' && (
          <GameHUD
            key="hud"
            snapshot={snapshot}
            engine={engine}
            onPause={handlePause}
            onToggleMute={handleToggleMute}
          />
        )}

        {snapshot.phase === 'paused' && (
          <PauseMenu
            key="paused"
            muted={snapshot.muted}
            onResume={handlePause}
            onRestart={handlePlay}
            onMainMenu={handleMainMenu}
            onToggleMute={handleToggleMute}
          />
        )}

        {snapshot.phase === 'gameover' && (
          <GameOverMenu
            key="gameover"
            snapshot={snapshot}
            onPlayAgain={handlePlay}
            onMainMenu={handleMainMenu}
          />
        )}
      </AnimatePresence>

      <AnimatePresence>
        {showHelp && <HowToPlayModal key="help" onClose={handleCloseHelp} />}
      </AnimatePresence>
    </main>
  );
}
