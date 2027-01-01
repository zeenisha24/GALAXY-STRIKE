export type GamePhase = 'menu' | 'playing' | 'paused' | 'gameover';

export type EnemyType = 'scout' | 'fighter' | 'heavy';

export type PowerUpType = 'shield' | 'rapidfire' | 'life';

export const PLAY_BOUNDS = {
  halfW: 9.2,
  halfH: 5.2,
  playerZ: 0,
  spawnZ: -95,
  despawnZ: 14,
  bulletSpawnOffsetZ: -1.8,
  bulletDespawnZ: -115,
} as const;

export const GAME_CONFIG = {
  maxHealth: 100,
  startingLives: 3,
  maxLives: 5,
  baseFireCooldown: 0.17,
  rapidFireCooldown: 0.085,
  shieldDuration: 10.0,
  rapidFireDuration: 9.0,
  invulnerableDuration: 1.5,
  comboWindow: 3.0,
  maxCombo: 4,
  playerSpeed: 16.5,
  playerBulletSpeed: 88,
  enemyBulletSpeed: 32,
  baseForwardSpeed: 28,
} as const;

export interface PlayerState {
  x: number;
  y: number;
  vx: number;
  vy: number;
  roll: number;
  pitch: number;
  health: number;
  maxHealth: number;
  lives: number;
  shieldTimer: number;
  rapidFireTimer: number;
  invulnTimer: number;
  fireCooldown: number;
  muzzleFlash: number;
  hitFlash: number;
}

export interface BulletEntity {
  id: number;
  active: boolean;
  fromPlayer: boolean;
  x: number;
  y: number;
  z: number;
  prevX: number;
  prevY: number;
  prevZ: number;
  vx: number;
  vy: number;
  vz: number;
  damage: number;
  color: 'cyan' | 'amber' | 'crimson' | 'magenta';
  radius: number;
}

export interface EnemyEntity {
  id: number;
  active: boolean;
  type: EnemyType;
  x: number;
  y: number;
  z: number;
  baseX: number;
  baseY: number;
  vx: number;
  vy: number;
  vz: number;
  targetZ: number;
  hp: number;
  maxHp: number;
  radius: number;
  scoreValue: number;
  fireTimer: number;
  phase: number;
  weaveAmp: number;
  weaveSpeed: number;
  hitFlash: number;
  rotZ: number;
  rotX: number;
}

export interface AsteroidEntity {
  id: number;
  active: boolean;
  variant: number;
  x: number;
  y: number;
  z: number;
  vz: number;
  scale: number;
  radius: number;
  hp: number;
  maxHp: number;
  rx: number;
  ry: number;
  rz: number;
  rvx: number;
  rvy: number;
  rvz: number;
  hitFlash: number;
}

export interface PowerUpEntity {
  id: number;
  active: boolean;
  type: PowerUpType;
  x: number;
  y: number;
  z: number;
  vz: number;
  radius: number;
  phase: number;
}

export interface ParticleEntity {
  active: boolean;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  life: number;
  maxLife: number;
  size: number;
  r: number;
  g: number;
  b: number;
}

export interface ShockwaveEntity {
  active: boolean;
  x: number;
  y: number;
  z: number;
  life: number;
  maxLife: number;
  maxScale: number;
  r: number;
  g: number;
  b: number;
}

export interface GameSnapshot {
  phase: GamePhase;
  score: number;
  bestScore: number;
  isNewBest: boolean;
  health: number;
  maxHealth: number;
  lives: number;
  wave: number;
  waveEnemiesLeft: number;
  waveTotalEnemies: number;
  waveBanner: string | null;
  enemiesDestroyed: number;
  combo: number;
  shieldTimeLeft: number;
  rapidFireTimeLeft: number;
  pickupNotice: string | null;
  muted: boolean;
}

export interface InputState {
  left: boolean;
  right: boolean;
  up: boolean;
  down: boolean;
  fire: boolean;
  mouseActive: boolean;
  mouseTargetX: number;
  mouseTargetY: number;
  mouseFire: boolean;
  touchActive: boolean;
  touchTargetX: number;
  touchTargetY: number;
  touchFire: boolean;
}
