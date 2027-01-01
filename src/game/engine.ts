import { spaceAudio } from './audio';
import {
  AsteroidEntity,
  BulletEntity,
  EnemyEntity,
  EnemyType,
  GAME_CONFIG,
  GamePhase,
  GameSnapshot,
  InputState,
  PLAY_BOUNDS,
  ParticleEntity,
  PlayerState,
  PowerUpEntity,
  PowerUpType,
  ShockwaveEntity,
} from './types';

const BEST_SCORE_KEY = 'galaxy_strike_best_score';

const MAX_BULLETS = 160;
const MAX_ENEMIES = 32;
const MAX_ASTEROIDS = 28;
const MAX_POWERUPS = 10;
const MAX_PARTICLES = 420;
const MAX_SHOCKWAVES = 24;

function damp(current: number, target: number, lambda: number, dt: number): number {
  return current + (target - current) * (1 - Math.exp(-lambda * dt));
}

function clamp(v: number, min: number, max: number): number {
  return v < min ? min : v > max ? max : v;
}

/**
 * Exact squared distance from point C to line segment AB.
 * Prevents fast laser projectiles from tunneling through enemies or asteroids.
 */
function segmentSphereDistSq(
  ax: number,
  ay: number,
  az: number,
  bx: number,
  by: number,
  bz: number,
  cx: number,
  cy: number,
  cz: number,
): number {
  const abx = bx - ax;
  const aby = by - ay;
  const abz = bz - az;
  const abLenSq = abx * abx + aby * aby + abz * abz;
  let t = 0;
  if (abLenSq > 1e-6) {
    t = clamp(((cx - ax) * abx + (cy - ay) * aby + (cz - az) * abz) / abLenSq, 0, 1);
  }
  const px = ax + abx * t - cx;
  const py = ay + aby * t - cy;
  const pz = az + abz * t - cz;
  return px * px + py * py + pz * pz;
}

export class GalaxyStrikeEngine {
  public phase: GamePhase = 'menu';
  public elapsed = 0;
  public forwardDistance = 0;
  public forwardSpeed: number = GAME_CONFIG.baseForwardSpeed;

  public score = 0;
  public bestScore = 0;
  public isNewBest = false;
  public wave = 1;
  public waveEnemiesToSpawn = 0;
  public waveEnemiesTotal = 8;
  public waveBanner: string | null = null;
  private waveBannerTimer = 0;
  private wavePauseTimer = 0;
  private enemySpawnTimer = 0;
  private asteroidSpawnTimer = 0;
  public enemiesDestroyed = 0;
  public combo = 1;
  private comboTimer = 0;
  private pickupNotice: string | null = null;
  private pickupNoticeTimer = 0;

  public cameraShake = 0;
  public fovKick = 0;

  public player: PlayerState;
  public bullets: BulletEntity[] = [];
  public enemies: EnemyEntity[] = [];
  public asteroids: AsteroidEntity[] = [];
  public powerUps: PowerUpEntity[] = [];
  public particles: ParticleEntity[] = [];
  public shockwaves: ShockwaveEntity[] = [];

  public input: InputState = {
    left: false,
    right: false,
    up: false,
    down: false,
    fire: false,
    mouseActive: false,
    mouseTargetX: 0,
    mouseTargetY: 0,
    mouseFire: false,
    touchActive: false,
    touchTargetX: 0,
    touchTargetY: 0,
    touchFire: false,
  };

  private nextId = 1;
  private snapshotTimer = 0;
  private onSnapshot: (snap: GameSnapshot) => void;

  constructor(onSnapshot: (snap: GameSnapshot) => void) {
    this.onSnapshot = onSnapshot;
    try {
      const saved = parseInt(localStorage.getItem(BEST_SCORE_KEY) || '0', 10);
      this.bestScore = Number.isFinite(saved) && saved > 0 ? saved : 0;
    } catch {
      this.bestScore = 0;
    }

    this.player = this.createInitialPlayer();
    this.initPools();
    this.seedAmbientAsteroids();
  }

  private createInitialPlayer(): PlayerState {
    return {
      x: 0,
      y: -0.6,
      vx: 0,
      vy: 0,
      roll: 0,
      pitch: 0,
      health: GAME_CONFIG.maxHealth,
      maxHealth: GAME_CONFIG.maxHealth,
      lives: GAME_CONFIG.startingLives,
      shieldTimer: 0,
      rapidFireTimer: 0,
      invulnTimer: 0,
      fireCooldown: 0,
      muzzleFlash: 0,
      hitFlash: 0,
    };
  }

  private initPools(): void {
    this.bullets = Array.from({ length: MAX_BULLETS }, () => ({
      id: 0,
      active: false,
      fromPlayer: true,
      x: 0,
      y: 0,
      z: 0,
      prevX: 0,
      prevY: 0,
      prevZ: 0,
      vx: 0,
      vy: 0,
      vz: 0,
      damage: 1,
      color: 'cyan',
      radius: 0.35,
    }));

    this.enemies = Array.from({ length: MAX_ENEMIES }, () => ({
      id: 0,
      active: false,
      type: 'scout',
      x: 0,
      y: 0,
      z: 0,
      baseX: 0,
      baseY: 0,
      vx: 0,
      vy: 0,
      vz: 0,
      targetZ: -28,
      hp: 1,
      maxHp: 1,
      radius: 1.4,
      scoreValue: 100,
      fireTimer: 1,
      phase: 0,
      weaveAmp: 2,
      weaveSpeed: 1.2,
      hitFlash: 0,
      rotZ: 0,
      rotX: 0,
    }));

    this.asteroids = Array.from({ length: MAX_ASTEROIDS }, () => ({
      id: 0,
      active: false,
      variant: 0,
      x: 0,
      y: 0,
      z: 0,
      vz: 18,
      scale: 1,
      radius: 1,
      hp: 4,
      maxHp: 4,
      rx: 0,
      ry: 0,
      rz: 0,
      rvx: 0.4,
      rvy: 0.5,
      rvz: 0.2,
      hitFlash: 0,
    }));

    this.powerUps = Array.from({ length: MAX_POWERUPS }, () => ({
      id: 0,
      active: false,
      type: 'shield',
      x: 0,
      y: 0,
      z: 0,
      vz: 14,
      radius: 1.25,
      phase: 0,
    }));

    this.particles = Array.from({ length: MAX_PARTICLES }, () => ({
      active: false,
      x: 0,
      y: 0,
      z: 0,
      vx: 0,
      vy: 0,
      vz: 0,
      life: 0,
      maxLife: 1,
      size: 0.3,
      r: 1,
      g: 1,
      b: 1,
    }));

    this.shockwaves = Array.from({ length: MAX_SHOCKWAVES }, () => ({
      active: false,
      x: 0,
      y: 0,
      z: 0,
      life: 0,
      maxLife: 0.5,
      maxScale: 4,
      r: 1,
      g: 0.7,
      b: 0.2,
    }));
  }

  private clearEntities(): void {
    this.bullets.forEach((b) => (b.active = false));
    this.enemies.forEach((e) => (e.active = false));
    this.asteroids.forEach((a) => (a.active = false));
    this.powerUps.forEach((p) => (p.active = false));
    this.particles.forEach((p) => (p.active = false));
    this.shockwaves.forEach((s) => (s.active = false));
  }

  private seedAmbientAsteroids(): void {
    // Keep outer corridor rich with floating asteroids on menu/start
    for (let i = 0; i < 12; i++) {
      const a = this.asteroids[i];
      a.id = this.nextId++;
      a.active = true;
      a.variant = i % 4;
      const side = i % 2 === 0 ? -1 : 1;
      a.x = side * (9.5 + Math.random() * 14);
      a.y = (Math.random() - 0.5) * 14;
      a.z = -12 - i * 8.5;
      a.vz = 10 + Math.random() * 8;
      a.scale = 1.0 + Math.random() * 1.9;
      a.radius = a.scale * 0.92;
      a.hp = Math.round(3 + a.scale * 2);
      a.maxHp = a.hp;
      a.rx = Math.random() * Math.PI * 2;
      a.ry = Math.random() * Math.PI * 2;
      a.rz = Math.random() * Math.PI * 2;
      a.rvx = (Math.random() - 0.5) * 0.6;
      a.rvy = (Math.random() - 0.5) * 0.7;
      a.rvz = (Math.random() - 0.5) * 0.4;
      a.hitFlash = 0;
    }
  }

  public startGame(): void {
    spaceAudio.unlock();
    spaceAudio.playClick();
    spaceAudio.setMusicDuck(false);

    this.clearEntities();
    this.player = this.createInitialPlayer();
    this.score = 0;
    this.isNewBest = false;
    this.wave = 1;
    this.enemiesDestroyed = 0;
    this.combo = 1;
    this.comboTimer = 0;
    this.cameraShake = 0;
    this.fovKick = 0;
    this.pickupNotice = null;
    this.pickupNoticeTimer = 0;
    this.forwardSpeed = GAME_CONFIG.baseForwardSpeed;

    this.resetInputs();

    this.phase = 'playing';
    this.startWave(1);

    // Seed immediate distant scenery asteroids outside center
    for (let i = 0; i < 6; i++) {
      this.spawnAsteroid(true, -26 - i * 13);
    }

    this.emitSnapshot(true);
  }

  public resetInputs(): void {
    this.input.left = false;
    this.input.right = false;
    this.input.up = false;
    this.input.down = false;
    this.input.fire = false;
    this.input.mouseActive = false;
    this.input.mouseFire = false;
    this.input.touchActive = false;
    this.input.touchFire = false;
  }

  public togglePause(): void {
    if (this.phase === 'playing') {
      this.phase = 'paused';
      this.resetInputs();
      spaceAudio.playClick();
      spaceAudio.setMusicDuck(true);
      this.emitSnapshot(true);
    } else if (this.phase === 'paused') {
      this.phase = 'playing';
      spaceAudio.playClick();
      spaceAudio.setMusicDuck(false);
      this.emitSnapshot(true);
    }
  }

  public returnToMenu(): void {
    spaceAudio.playClick();
    spaceAudio.setMusicDuck(false);
    this.phase = 'menu';
    this.clearEntities();
    this.player = this.createInitialPlayer();
    this.seedAmbientAsteroids();
    this.waveBanner = null;
    this.pickupNotice = null;
    this.emitSnapshot(true);
  }

  public toggleMute(): boolean {
    const muted = spaceAudio.toggleMute();
    this.emitSnapshot(true);
    return muted;
  }

  private startWave(waveNum: number): void {
    this.wave = waveNum;
    this.waveEnemiesTotal = 6 + waveNum * 3;
    this.waveEnemiesToSpawn = this.waveEnemiesTotal;
    this.enemySpawnTimer = 0.45;
    this.wavePauseTimer = 0;
    this.waveBanner = `WAVE ${waveNum}`;
    this.waveBannerTimer = 2.0;
    this.forwardSpeed = Math.min(48, GAME_CONFIG.baseForwardSpeed + (waveNum - 1) * 2.2);
  }

  public getSnapshot(): GameSnapshot {
    const aliveEnemies = this.countActiveEnemies();
    return {
      phase: this.phase,
      score: Math.round(this.score),
      bestScore: Math.round(this.bestScore),
      isNewBest: this.isNewBest,
      health: Math.max(0, Math.round(this.player.health)),
      maxHealth: this.player.maxHealth,
      lives: this.player.lives,
      wave: this.wave,
      waveEnemiesLeft: Math.max(0, aliveEnemies + this.waveEnemiesToSpawn),
      waveTotalEnemies: Math.max(1, this.waveEnemiesTotal),
      waveBanner: this.waveBannerTimer > 0 ? this.waveBanner : null,
      enemiesDestroyed: this.enemiesDestroyed,
      combo: this.combo,
      shieldTimeLeft: Math.max(0, this.player.shieldTimer),
      rapidFireTimeLeft: Math.max(0, this.player.rapidFireTimer),
      pickupNotice: this.pickupNoticeTimer > 0 ? this.pickupNotice : null,
      muted: spaceAudio.isMuted(),
    };
  }

  private emitSnapshot(force = false): void {
    if (force || this.snapshotTimer <= 0) {
      this.snapshotTimer = 0.08;
      this.onSnapshot(this.getSnapshot());
    }
  }

  private countActiveEnemies(): number {
    let c = 0;
    for (let i = 0; i < this.enemies.length; i++) {
      if (this.enemies[i].active) c++;
    }
    return c;
  }

  public update(rawDt: number): void {
    const dt = clamp(rawDt, 0, 0.05);
    this.elapsed += dt;

    if (this.phase === 'paused') {
      return;
    }

    // Background drift in all active states
    this.forwardDistance += this.forwardSpeed * dt;

    if (this.phase === 'menu' || this.phase === 'gameover') {
      this.updateAmbientScene(dt);
      this.updateParticles(dt);
      this.updateShockwaves(dt);
      this.cameraShake = Math.max(0, this.cameraShake - dt * 2.5);
      return;
    }

    // Active gameplay update
    if (this.waveBannerTimer > 0) this.waveBannerTimer -= dt;
    if (this.pickupNoticeTimer > 0) this.pickupNoticeTimer -= dt;
    if (this.comboTimer > 0) {
      this.comboTimer -= dt;
      if (this.comboTimer <= 0) this.combo = 1;
    }

    this.cameraShake = Math.max(0, this.cameraShake - dt * 3.2);
    this.fovKick = damp(this.fovKick, this.player.rapidFireTimer > 0 ? 4.5 : 0, 5, dt);

    this.updatePlayer(dt);
    this.updateSpawners(dt);
    this.updateBullets(dt);
    this.updateEnemies(dt);
    this.updateAsteroids(dt);
    this.updatePowerUps(dt);
    this.updateParticles(dt);
    this.updateShockwaves(dt);
    this.checkCollisions();
    this.checkWaveClear(dt);

    this.snapshotTimer -= dt;
    this.emitSnapshot(false);
  }

  private updateAmbientScene(dt: number): void {
    // Gentle scenic asteroid drift
    for (let i = 0; i < this.asteroids.length; i++) {
      const a = this.asteroids[i];
      if (!a.active) continue;
      a.z += a.vz * dt * 0.65;
      a.rx += a.rvx * dt;
      a.ry += a.rvy * dt;
      a.rz += a.rvz * dt;
      if (a.z > PLAY_BOUNDS.despawnZ + 4) {
        a.z = -95 - Math.random() * 25;
        const side = Math.random() < 0.5 ? -1 : 1;
        a.x = side * (9.5 + Math.random() * 14);
        a.y = (Math.random() - 0.5) * 14;
      }
    }

    // Gentle hover animation on player ship during menu
    this.player.x = Math.sin(this.elapsed * 0.55) * 0.55;
    this.player.y = -0.35 + Math.sin(this.elapsed * 1.1) * 0.28;
    this.player.roll = Math.cos(this.elapsed * 0.55) * 0.14;
    this.player.pitch = Math.cos(this.elapsed * 1.1) * 0.05;
  }

  private updatePlayer(dt: number): void {
    const p = this.player;
    p.shieldTimer = Math.max(0, p.shieldTimer - dt);
    p.rapidFireTimer = Math.max(0, p.rapidFireTimer - dt);
    p.invulnTimer = Math.max(0, p.invulnTimer - dt);
    p.fireCooldown = Math.max(0, p.fireCooldown - dt);
    p.muzzleFlash = Math.max(0, p.muzzleFlash - dt * 10);
    p.hitFlash = Math.max(0, p.hitFlash - dt * 5);

    let targetVx = 0;
    let targetVy = 0;

    if (this.input.touchActive) {
      const dx = this.input.touchTargetX - p.x;
      const dy = this.input.touchTargetY - p.y;
      targetVx = clamp(dx * 12.5, -GAME_CONFIG.playerSpeed * 1.45, GAME_CONFIG.playerSpeed * 1.45);
      targetVy = clamp(dy * 12.5, -GAME_CONFIG.playerSpeed * 1.45, GAME_CONFIG.playerSpeed * 1.45);
    } else if (this.input.mouseActive) {
      const dx = this.input.mouseTargetX - p.x;
      const dy = this.input.mouseTargetY - p.y;
      targetVx = clamp(dx * 10.5, -GAME_CONFIG.playerSpeed * 1.35, GAME_CONFIG.playerSpeed * 1.35);
      targetVy = clamp(dy * 10.5, -GAME_CONFIG.playerSpeed * 1.35, GAME_CONFIG.playerSpeed * 1.35);
    } else {
      let ix = 0;
      let iy = 0;
      if (this.input.left) ix -= 1;
      if (this.input.right) ix += 1;
      if (this.input.up) iy += 1;
      if (this.input.down) iy -= 1;

      if (ix !== 0 && iy !== 0) {
        const inv = 1 / Math.SQRT2;
        ix *= inv;
        iy *= inv;
      }
      targetVx = ix * GAME_CONFIG.playerSpeed;
      targetVy = iy * GAME_CONFIG.playerSpeed * 0.85;
    }

    p.vx = damp(p.vx, targetVx, 14, dt);
    p.vy = damp(p.vy, targetVy, 14, dt);
    p.x = clamp(p.x + p.vx * dt, -PLAY_BOUNDS.halfW, PLAY_BOUNDS.halfW);
    p.y = clamp(p.y + p.vy * dt, -PLAY_BOUNDS.halfH, PLAY_BOUNDS.halfH);

    // Expressive banking roll and pitch based on velocity
    const targetRoll = clamp(-p.vx * 0.038, -0.58, 0.58);
    const targetPitch = clamp(p.vy * 0.024, -0.32, 0.32);
    p.roll = damp(p.roll, targetRoll, 11, dt);
    p.pitch = damp(p.pitch, targetPitch, 11, dt);

    // Shooting (keyboard Spacebar, desktop left-click, or mobile Fire button)
    const wantsFire = this.input.fire || this.input.mouseFire || this.input.touchFire;
    if (wantsFire && p.fireCooldown <= 0) {
      this.firePlayerWeapons();
    }
  }

  private firePlayerWeapons(): void {
    const p = this.player;
    const rapid = p.rapidFireTimer > 0;
    p.fireCooldown = rapid ? GAME_CONFIG.rapidFireCooldown : GAME_CONFIG.baseFireCooldown;
    p.muzzleFlash = 1;

    const color = rapid ? 'amber' : 'cyan';
    const damage = rapid ? 1.25 : 1;

    // Twin wing cannons
    this.spawnBullet(true, p.x - 1.65, p.y - 0.05, PLAY_BOUNDS.playerZ - 0.9, 0, 0, -GAME_CONFIG.playerBulletSpeed, damage, color, 0.42);
    this.spawnBullet(true, p.x + 1.65, p.y - 0.05, PLAY_BOUNDS.playerZ - 0.9, 0, 0, -GAME_CONFIG.playerBulletSpeed, damage, color, 0.42);

    // Bonus center bolt during rapid fire
    if (rapid) {
      this.spawnBullet(true, p.x, p.y + 0.05, PLAY_BOUNDS.playerZ - 1.9, 0, 0, -GAME_CONFIG.playerBulletSpeed * 1.08, 1, 'amber', 0.46);
    }

    spaceAudio.playLaser(rapid);
  }

  private spawnBullet(
    fromPlayer: boolean,
    x: number,
    y: number,
    z: number,
    vx: number,
    vy: number,
    vz: number,
    damage: number,
    color: BulletEntity['color'],
    radius: number,
  ): void {
    for (let i = 0; i < this.bullets.length; i++) {
      const b = this.bullets[i];
      if (!b.active) {
        b.id = this.nextId++;
        b.active = true;
        b.fromPlayer = fromPlayer;
        b.x = x;
        b.y = y;
        b.z = z;
        b.prevX = x;
        b.prevY = y;
        b.prevZ = z;
        b.vx = vx;
        b.vy = vy;
        b.vz = vz;
        b.damage = damage;
        b.color = color;
        b.radius = radius;
        return;
      }
    }
  }

  private updateSpawners(dt: number): void {
    // Enemy wave spawning
    if (this.waveEnemiesToSpawn > 0) {
      this.enemySpawnTimer -= dt;
      const maxSimultaneous = Math.min(12, 4 + this.wave);
      if (this.enemySpawnTimer <= 0 && this.countActiveEnemies() < maxSimultaneous) {
        this.spawnEnemyForWave();
        this.waveEnemiesToSpawn--;
        const baseInterval = Math.max(0.45, 1.38 - this.wave * 0.09);
        this.enemySpawnTimer = baseInterval + Math.random() * 0.35;
      }
    }

    // Asteroid spawning
    this.asteroidSpawnTimer -= dt;
    if (this.asteroidSpawnTimer <= 0) {
      const corridor = Math.random() < Math.min(0.68, 0.38 + this.wave * 0.04);
      this.spawnAsteroid(!corridor, PLAY_BOUNDS.spawnZ - Math.random() * 14);
      this.asteroidSpawnTimer = Math.max(0.55, 1.45 - this.wave * 0.06) + Math.random() * 0.5;
    }
  }

  private spawnEnemyForWave(): void {
    const slot = this.enemies.find((e) => !e.active);
    if (!slot) return;

    const r = Math.random();
    let type: EnemyType = 'scout';
    if (this.wave >= 3 && r > 0.78) {
      type = 'heavy';
    } else if (this.wave >= 2 && r > 0.42) {
      type = 'fighter';
    } else if (this.wave === 1 && r > 0.78) {
      type = 'fighter';
    }

    const scaleDiff = 1 + (this.wave - 1) * 0.14;
    const baseX = (Math.random() - 0.5) * PLAY_BOUNDS.halfW * 1.68;
    const baseY = (Math.random() - 0.5) * PLAY_BOUNDS.halfH * 1.45;

    slot.id = this.nextId++;
    slot.active = true;
    slot.type = type;
    slot.x = baseX;
    slot.y = baseY;
    slot.z = PLAY_BOUNDS.spawnZ;
    slot.baseX = baseX;
    slot.baseY = baseY;
    slot.vx = 0;
    slot.vy = 0;
    slot.phase = Math.random() * Math.PI * 2;
    slot.hitFlash = 0;
    slot.rotZ = 0;
    slot.rotX = 0;

    if (type === 'scout') {
      slot.hp = Math.round(1 * scaleDiff);
      slot.vz = 15 + this.wave * 0.9;
      slot.targetZ = -18;
      slot.radius = 1.45;
      slot.scoreValue = 100;
      slot.weaveAmp = 2.6 + Math.random() * 1.6;
      slot.weaveSpeed = 1.6 + Math.random() * 0.7;
      slot.fireTimer = 1.1 + Math.random() * 1.1;
    } else if (type === 'fighter') {
      slot.hp = Math.round(3 * scaleDiff);
      slot.vz = 11.5 + this.wave * 0.75;
      slot.targetZ = -26 - Math.random() * 10;
      slot.radius = 2.05;
      slot.scoreValue = 250;
      slot.weaveAmp = 1.9 + Math.random() * 1.2;
      slot.weaveSpeed = 1.1 + Math.random() * 0.5;
      slot.fireTimer = 1.2 + Math.random() * 1.0;
    } else {
      slot.hp = Math.round(8 * scaleDiff);
      slot.vz = 8.5 + this.wave * 0.45;
      slot.targetZ = -34 - Math.random() * 8;
      slot.radius = 2.85;
      slot.scoreValue = 600;
      slot.weaveAmp = 1.4;
      slot.weaveSpeed = 0.75;
      slot.fireTimer = 1.4 + Math.random() * 0.8;
    }
    slot.maxHp = slot.hp;
  }

  private spawnAsteroid(scenicOuter: boolean, z: number): void {
    const slot = this.asteroids.find((a) => !a.active);
    if (!slot) return;

    slot.id = this.nextId++;
    slot.active = true;
    slot.variant = Math.floor(Math.random() * 4);
    if (scenicOuter) {
      const side = Math.random() < 0.5 ? -1 : 1;
      slot.x = side * (11.5 + Math.random() * 11);
      slot.y = (Math.random() - 0.5) * 14;
      slot.scale = 1.3 + Math.random() * 2.0;
    } else {
      slot.x = (Math.random() - 0.5) * PLAY_BOUNDS.halfW * 1.9;
      slot.y = (Math.random() - 0.5) * PLAY_BOUNDS.halfH * 1.65;
      slot.scale = 0.85 + Math.random() * 1.25;
    }
    slot.z = z;
    slot.vz = (scenicOuter ? 16 : 21) + Math.random() * 7 + this.wave * 0.8;
    slot.radius = slot.scale * 0.88;
    slot.hp = Math.round(2 + slot.scale * 2.5);
    slot.maxHp = slot.hp;
    slot.rx = Math.random() * Math.PI * 2;
    slot.ry = Math.random() * Math.PI * 2;
    slot.rz = Math.random() * Math.PI * 2;
    slot.rvx = (Math.random() - 0.5) * 1.3;
    slot.rvy = (Math.random() - 0.5) * 1.3;
    slot.rvz = (Math.random() - 0.5) * 0.9;
    slot.hitFlash = 0;
  }

  private spawnPowerUp(x: number, y: number, z: number, forceType?: PowerUpType): void {
    const slot = this.powerUps.find((p) => !p.active);
    if (!slot) return;

    let type: PowerUpType;
    if (forceType) {
      type = forceType;
    } else {
      const r = Math.random();
      if (this.player.lives < GAME_CONFIG.startingLives && r > 0.72) {
        type = 'life';
      } else if (r > 0.48) {
        type = 'rapidfire';
      } else {
        type = 'shield';
      }
    }

    slot.id = this.nextId++;
    slot.active = true;
    slot.type = type;
    slot.x = clamp(x, -PLAY_BOUNDS.halfW + 1, PLAY_BOUNDS.halfW - 1);
    slot.y = clamp(y, -PLAY_BOUNDS.halfH + 1, PLAY_BOUNDS.halfH - 1);
    slot.z = z;
    slot.vz = 13.5;
    slot.radius = 1.4;
    slot.phase = Math.random() * Math.PI * 2;
  }

  private updateBullets(dt: number): void {
    for (let i = 0; i < this.bullets.length; i++) {
      const b = this.bullets[i];
      if (!b.active) continue;
      b.prevX = b.x;
      b.prevY = b.y;
      b.prevZ = b.z;
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      b.z += b.vz * dt;
      if (b.z < PLAY_BOUNDS.bulletDespawnZ || b.z > PLAY_BOUNDS.despawnZ + 4 || Math.abs(b.x) > 30 || Math.abs(b.y) > 22) {
        b.active = false;
      }
    }
  }

  private updateEnemies(dt: number): void {
    const p = this.player;
    for (let i = 0; i < this.enemies.length; i++) {
      const e = this.enemies[i];
      if (!e.active) continue;

      e.hitFlash = Math.max(0, e.hitFlash - dt * 6);
      e.phase += dt * e.weaveSpeed;

      // Approach corridor
      if (e.type === 'scout') {
        e.z += e.vz * dt;
      } else {
        // Fighters and heavies slow down into firing formation, then press forward gradually
        const speedFactor = e.z < e.targetZ ? 1.5 : 0.38;
        e.z += e.vz * speedFactor * dt;
      }

      const targetX = clamp(e.baseX + Math.sin(e.phase) * e.weaveAmp, -PLAY_BOUNDS.halfW + 0.8, PLAY_BOUNDS.halfW - 0.8);
      const targetY = clamp(e.baseY + Math.cos(e.phase * 0.7) * 1.15, -PLAY_BOUNDS.halfH + 0.8, PLAY_BOUNDS.halfH - 0.8);
      e.vx = (targetX - e.x) * 4;
      e.vy = (targetY - e.y) * 4;
      e.x += e.vx * dt;
      e.y += e.vy * dt;
      e.rotZ = damp(e.rotZ, clamp(-e.vx * 0.06, -0.45, 0.45), 8, dt);
      e.rotX = Math.sin(this.elapsed * 2 + e.id) * 0.05;

      // Enemy firing logic when visible ahead of the player
      if (e.z > -72 && e.z < -8) {
        e.fireTimer -= dt;
        if (e.fireTimer <= 0) {
          const dx = p.x - e.x;
          const dy = p.y - e.y;
          const dz = PLAY_BOUNDS.playerZ - e.z;
          const dist = Math.hypot(dx, dy, dz) || 1;
          const speed = GAME_CONFIG.enemyBulletSpeed + this.wave * 1.1;

          if (e.type === 'scout') {
            this.spawnBullet(false, e.x, e.y, e.z + 1.1, (dx / dist) * speed * 0.55, (dy / dist) * speed * 0.55, (dz / dist) * speed, 14, 'crimson', 0.42);
            e.fireTimer = Math.max(1.3, 2.5 - this.wave * 0.1) + Math.random() * 0.6;
          } else if (e.type === 'fighter') {
            this.spawnBullet(false, e.x - 1.2, e.y - 0.15, e.z + 1.2, (dx / dist) * speed * 0.45, (dy / dist) * speed * 0.45, (dz / dist) * speed, 16, 'magenta', 0.46);
            this.spawnBullet(false, e.x + 1.2, e.y - 0.15, e.z + 1.2, (dx / dist) * speed * 0.45, (dy / dist) * speed * 0.45, (dz / dist) * speed, 16, 'magenta', 0.46);
            e.fireTimer = Math.max(1.4, 2.4 - this.wave * 0.08) + Math.random() * 0.5;
          } else {
            // 3-way plasma fan
            for (const angle of [-0.18, 0, 0.18]) {
              const vx = (dx / dist) * speed * 0.4 + Math.sin(angle) * speed * 0.55;
              const vy = (dy / dist) * speed * 0.4;
              const vz = (dz / dist) * speed * Math.cos(angle);
              this.spawnBullet(false, e.x, e.y, e.z + 1.8, vx, vy, vz, 20, 'amber', 0.56);
            }
            e.fireTimer = Math.max(1.6, 2.6 - this.wave * 0.08) + Math.random() * 0.4;
          }
          spaceAudio.playEnemyLaser();
        }
      }

      if (e.z > PLAY_BOUNDS.despawnZ) {
        e.active = false;
      }
    }
  }

  private updateAsteroids(dt: number): void {
    for (let i = 0; i < this.asteroids.length; i++) {
      const a = this.asteroids[i];
      if (!a.active) continue;
      a.hitFlash = Math.max(0, a.hitFlash - dt * 6);
      a.z += a.vz * dt;
      a.rx += a.rvx * dt;
      a.ry += a.rvy * dt;
      a.rz += a.rvz * dt;
      if (a.z > PLAY_BOUNDS.despawnZ) {
        a.active = false;
      }
    }
  }

  private updatePowerUps(dt: number): void {
    const p = this.player;
    for (let i = 0; i < this.powerUps.length; i++) {
      const pu = this.powerUps[i];
      if (!pu.active) continue;
      pu.phase += dt * 2.5;
      pu.z += pu.vz * dt;

      // Subtle magnetic pull when close so pickups feel awesome
      const dist = Math.hypot(pu.x - p.x, pu.y - p.y, pu.z - PLAY_BOUNDS.playerZ);
      if (dist < 6.5) {
        pu.x = damp(pu.x, p.x, 7, dt);
        pu.y = damp(pu.y, p.y, 7, dt);
      }

      if (pu.z > PLAY_BOUNDS.despawnZ) {
        pu.active = false;
      }
    }
  }

  private updateParticles(dt: number): void {
    for (let i = 0; i < this.particles.length; i++) {
      const pt = this.particles[i];
      if (!pt.active) continue;
      pt.life -= dt;
      if (pt.life <= 0) {
        pt.active = false;
        continue;
      }
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
      pt.z += pt.vz * dt;
      pt.vx *= Math.pow(0.18, dt);
      pt.vy *= Math.pow(0.18, dt);
      pt.vz *= Math.pow(0.28, dt);
    }
  }

  private updateShockwaves(dt: number): void {
    for (let i = 0; i < this.shockwaves.length; i++) {
      const sw = this.shockwaves[i];
      if (!sw.active) continue;
      sw.life -= dt;
      if (sw.life <= 0) {
        sw.active = false;
      }
    }
  }

  public spawnExplosion(x: number, y: number, z: number, color: 'orange' | 'magenta' | 'cyan' | 'rock', count = 24, sizeScale = 1): void {
    const palette =
      color === 'orange'
        ? [
            [1.0, 0.85, 0.35],
            [1.0, 0.45, 0.12],
            [0.95, 0.2, 0.15],
          ]
        : color === 'magenta'
        ? [
            [1.0, 0.65, 1.0],
            [0.9, 0.22, 0.88],
            [0.55, 0.15, 0.95],
          ]
        : color === 'cyan'
        ? [
            [0.85, 1.0, 1.0],
            [0.14, 0.85, 0.95],
            [0.2, 0.45, 1.0],
          ]
        : [
            [0.72, 0.68, 0.78],
            [0.5, 0.46, 0.56],
            [0.95, 0.68, 0.38],
          ];

    let spawned = 0;
    for (let i = 0; i < this.particles.length && spawned < count; i++) {
      const pt = this.particles[i];
      if (pt.active) continue;
      const col = palette[spawned % palette.length];
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.acos(2 * Math.random() - 1);
      const spd = (5 + Math.random() * 14) * sizeScale;
      pt.active = true;
      pt.x = x;
      pt.y = y;
      pt.z = z;
      pt.vx = Math.sin(phi) * Math.cos(theta) * spd;
      pt.vy = Math.sin(phi) * Math.sin(theta) * spd;
      pt.vz = Math.cos(phi) * spd * 0.75;
      pt.maxLife = (0.35 + Math.random() * 0.5) * (0.85 + sizeScale * 0.2);
      pt.life = pt.maxLife;
      pt.size = (0.24 + Math.random() * 0.36) * sizeScale;
      pt.r = col[0];
      pt.g = col[1];
      pt.b = col[2];
      spawned++;
    }

    // Spawn shockwave ring
    if (count >= 16) {
      const sw = this.shockwaves.find((s) => !s.active);
      if (sw) {
        const c = palette[1];
        sw.active = true;
        sw.x = x;
        sw.y = y;
        sw.z = z;
        sw.maxLife = 0.38 + sizeScale * 0.14;
        sw.life = sw.maxLife;
        sw.maxScale = 3.2 * sizeScale;
        sw.r = c[0];
        sw.g = c[1];
        sw.b = c[2];
      }
    }
  }

  private addScore(points: number): void {
    this.score += points * this.combo;
    this.comboTimer = GAME_CONFIG.comboWindow;
    if (this.score > this.bestScore) {
      this.bestScore = Math.round(this.score);
      this.isNewBest = true;
      try {
        localStorage.setItem(BEST_SCORE_KEY, String(this.bestScore));
      } catch {
        // ignore storage errors
      }
    }
  }

  private damagePlayer(amount: number): void {
    const p = this.player;
    if (p.invulnTimer > 0) return;

    if (p.shieldTimer > 0) {
      // Energy shield absorbs full hit and sparks brightly
      p.shieldTimer = Math.max(0, p.shieldTimer - 1.6);
      p.invulnTimer = 0.35;
      this.cameraShake = Math.max(this.cameraShake, 0.35);
      this.spawnExplosion(p.x, p.y, PLAY_BOUNDS.playerZ - 0.6, 'cyan', 14, 0.85);
      spaceAudio.playPlayerDamage(true);
      this.emitSnapshot(true);
      return;
    }

    p.health -= amount;
    p.hitFlash = 1;
    p.invulnTimer = 0.6;
    this.cameraShake = Math.max(this.cameraShake, 0.72);
    this.combo = 1;
    this.spawnExplosion(p.x, p.y, PLAY_BOUNDS.playerZ, 'orange', 18, 0.9);
    spaceAudio.playPlayerDamage(false);

    if (p.health <= 0) {
      p.lives -= 1;
      this.spawnExplosion(p.x, p.y, PLAY_BOUNDS.playerZ, 'orange', 44, 1.45);
      spaceAudio.playExplosion('large');
      this.cameraShake = 1.15;

      if (p.lives <= 0) {
        p.health = 0;
        this.phase = 'gameover';
        spaceAudio.setMusicDuck(true);
      } else {
        p.health = p.maxHealth;
        p.invulnTimer = GAME_CONFIG.invulnerableDuration + 0.6;
        p.shieldTimer = Math.max(p.shieldTimer, 2.5);
      }
    }

    this.emitSnapshot(true);
  }

  private checkCollisions(): void {
    const p = this.player;
    const pz = PLAY_BOUNDS.playerZ;
    const playerRadius = 1.32;

    // Bullets vs Enemies / Asteroids / Player
    for (let i = 0; i < this.bullets.length; i++) {
      const b = this.bullets[i];
      if (!b.active) continue;

      if (b.fromPlayer) {
        // Player bullet vs Enemies (swept segment-vs-sphere to prevent tunneling)
        let hit = false;
        for (let j = 0; j < this.enemies.length; j++) {
          const e = this.enemies[j];
          if (!e.active) continue;
          const rSum = b.radius + e.radius;
          const dSq = segmentSphereDistSq(b.prevX, b.prevY, b.prevZ, b.x, b.y, b.z, e.x, e.y, e.z);
          if (dSq <= rSum * rSum) {
            b.active = false;
            hit = true;
            e.hp -= b.damage;
            e.hitFlash = 1;
            // Subtle knockback recoil on impact
            e.z = Math.max(PLAY_BOUNDS.spawnZ + 2, e.z - (e.type === 'heavy' ? 0.25 : 0.6));
            this.spawnExplosion(b.x, b.y, Math.min(b.prevZ, e.z + e.radius * 0.4), b.color === 'amber' ? 'orange' : 'cyan', 7, 0.52);

            if (e.hp <= 0) {
              e.active = false;
              this.enemiesDestroyed += 1;
              this.addScore(e.scoreValue);
              this.combo = Math.min(GAME_CONFIG.maxCombo, this.combo + (e.type === 'heavy' ? 1 : this.enemiesDestroyed % 3 === 0 ? 1 : 0));
              this.cameraShake = Math.max(this.cameraShake, e.type === 'heavy' ? 0.85 : e.type === 'fighter' ? 0.42 : 0.25);

              const expColor = e.type === 'fighter' ? 'magenta' : 'orange';
              const expCount = e.type === 'heavy' ? 46 : e.type === 'fighter' ? 28 : 18;
              const expScale = e.type === 'heavy' ? 1.55 : e.type === 'fighter' ? 1.15 : 0.9;
              this.spawnExplosion(e.x, e.y, e.z, expColor, expCount, expScale);
              spaceAudio.playExplosion(e.type === 'heavy' ? 'large' : e.type === 'fighter' ? 'medium' : 'small');

              // Power-up drop roll
              const dropChance = e.type === 'heavy' ? 0.88 : e.type === 'fighter' ? 0.28 : 0.14;
              if (Math.random() < dropChance) {
                this.spawnPowerUp(e.x, e.y, e.z);
              }
              this.emitSnapshot(true);
            } else {
              spaceAudio.playHit();
            }
            break;
          }
        }
        if (hit) continue;

        // Player bullet vs Asteroids (swept segment-vs-sphere)
        for (let k = 0; k < this.asteroids.length; k++) {
          const a = this.asteroids[k];
          if (!a.active) continue;
          const rSum = b.radius + a.radius;
          const dSq = segmentSphereDistSq(b.prevX, b.prevY, b.prevZ, b.x, b.y, b.z, a.x, a.y, a.z);
          if (dSq <= rSum * rSum) {
            b.active = false;
            a.hp -= b.damage;
            a.hitFlash = 1;
            this.spawnExplosion(b.x, b.y, Math.min(b.prevZ, a.z + a.radius * 0.4), 'rock', 6, 0.5);
            if (a.hp <= 0) {
              a.active = false;
              this.addScore(50);
              this.spawnExplosion(a.x, a.y, a.z, 'rock', 22, a.scale * 0.65);
              spaceAudio.playExplosion('small');
              if (Math.random() < 0.18) {
                this.spawnPowerUp(a.x, a.y, a.z);
              }
              this.emitSnapshot(true);
            } else {
              spaceAudio.playHit();
            }
            break;
          }
        }
      } else {
        // Enemy bullet vs Player (swept segment-vs-sphere)
        const rSum = b.radius + playerRadius;
        const dSq = segmentSphereDistSq(b.prevX, b.prevY, b.prevZ, b.x, b.y, b.z, p.x, p.y, pz);
        if (dSq <= rSum * rSum) {
          b.active = false;
          this.damagePlayer(b.damage);
        }
      }
    }

    // Enemies vs Player ramming
    for (let i = 0; i < this.enemies.length; i++) {
      const e = this.enemies[i];
      if (!e.active) continue;
      const rSum = e.radius + playerRadius * 0.9;
      const dx = e.x - p.x;
      const dy = e.y - p.y;
      const dz = e.z - pz;
      if (dx * dx + dy * dy + dz * dz <= rSum * rSum) {
        e.active = false;
        this.spawnExplosion(e.x, e.y, e.z, 'orange', 28, 1.15);
        this.damagePlayer(e.type === 'heavy' ? 45 : 30);
      }
    }

    // Asteroids vs Player
    for (let i = 0; i < this.asteroids.length; i++) {
      const a = this.asteroids[i];
      if (!a.active) continue;
      const rSum = a.radius + playerRadius * 0.85;
      const dx = a.x - p.x;
      const dy = a.y - p.y;
      const dz = a.z - pz;
      if (dx * dx + dy * dy + dz * dz <= rSum * rSum) {
        a.active = false;
        this.spawnExplosion(a.x, a.y, a.z, 'rock', 26, a.scale * 0.8);
        this.damagePlayer(28);
      }
    }

    // PowerUps vs Player
    for (let i = 0; i < this.powerUps.length; i++) {
      const pu = this.powerUps[i];
      if (!pu.active) continue;
      const rSum = pu.radius + playerRadius + 0.5;
      const dx = pu.x - p.x;
      const dy = pu.y - p.y;
      const dz = pu.z - pz;
      if (dx * dx + dy * dy + dz * dz <= rSum * rSum) {
        pu.active = false;
        spaceAudio.playPowerUp();
        if (pu.type === 'shield') {
          p.shieldTimer = GAME_CONFIG.shieldDuration;
          this.pickupNotice = 'SHIELD ONLINE';
          this.spawnExplosion(p.x, p.y, pz, 'cyan', 16, 0.85);
        } else if (pu.type === 'rapidfire') {
          p.rapidFireTimer = GAME_CONFIG.rapidFireDuration;
          this.pickupNotice = 'RAPID FIRE';
          this.spawnExplosion(p.x, p.y, pz, 'orange', 16, 0.85);
        } else {
          if (p.lives < GAME_CONFIG.maxLives) {
            p.lives += 1;
            this.pickupNotice = '+1 LIFE';
          } else {
            p.health = p.maxHealth;
            this.addScore(500);
            this.pickupNotice = 'HULL REPAIRED';
          }
          p.health = p.maxHealth;
          this.spawnExplosion(p.x, p.y, pz, 'cyan', 16, 0.85);
        }
        this.pickupNoticeTimer = 1.65;
        this.emitSnapshot(true);
      }
    }
  }

  private checkWaveClear(dt: number): void {
    if (this.waveEnemiesToSpawn === 0 && this.countActiveEnemies() === 0) {
      if (this.wavePauseTimer === 0) {
        spaceAudio.playWaveClear();
        this.addScore(this.wave * 250);
        this.waveBanner = `WAVE ${this.wave} CLEAR`;
        this.waveBannerTimer = 1.4;
        this.wavePauseTimer = 1.5;
        // Restore a tiny bit of hull integrity between waves
        this.player.health = Math.min(this.player.maxHealth, this.player.health + 20);
        this.emitSnapshot(true);
      } else {
        this.wavePauseTimer -= dt;
        if (this.wavePauseTimer <= 0) {
          this.startWave(this.wave + 1);
          this.emitSnapshot(true);
        }
      }
    }
  }
}
