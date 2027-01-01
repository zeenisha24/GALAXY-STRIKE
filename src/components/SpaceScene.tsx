import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { GalaxyStrikeEngine } from '../game/engine';
import {
  buildEnemyShip,
  buildPlayerShip,
  buildPowerUpMesh,
  createSharedGameAssets,
} from '../game/models';
import { EnemyType, PLAY_BOUNDS, PowerUpType } from '../game/types';
import { createStarTexture, detectSoftwareWebGL } from '../game/webglUtils';

// Pre-allocated math helpers outside the render loop (zero GC churn)
const _dummy = new THREE.Object3D();
const _color = new THREE.Color();
const _colCyan = new THREE.Color(0x5ef2ff);
const _colAmber = new THREE.Color(0xffb703);
const _colCrimson = new THREE.Color(0xff2e63);
const _colMagenta = new THREE.Color(0xe879f9);
const _colWhite = new THREE.Color(0xffffff);
const _activeEnemyIds = new Set<number>();
const _activeAsteroidIds = new Set<number>();
const _activePowerUpIds = new Set<number>();

const NEBULA_VERT = /* glsl */ `
  varying vec3 vDir;
  void main() {
    vDir = normalize(position);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const NEBULA_FRAG = /* glsl */ `
  uniform float uTime;
  varying vec3 vDir;

  float hash(vec3 p) {
    p = fract(p * 0.3183099 + 0.1);
    p *= 17.0;
    return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
  }

  float noise(vec3 x) {
    vec3 i = floor(x);
    vec3 f = fract(x);
    f = f * f * (3.0 - 2.0 * f);
    return mix(
      mix(
        mix(hash(i + vec3(0,0,0)), hash(i + vec3(1,0,0)), f.x),
        mix(hash(i + vec3(0,1,0)), hash(i + vec3(1,1,0)), f.x),
        f.y
      ),
      mix(
        mix(hash(i + vec3(0,0,1)), hash(i + vec3(1,0,1)), f.x),
        mix(hash(i + vec3(0,1,1)), hash(i + vec3(1,1,1)), f.x),
        f.y
      ),
      f.z
    );
  }

  float fbm(vec3 p) {
    float v = 0.0;
    float a = 0.5;
    for (int i = 0; i < 4; i++) {
      v += a * noise(p);
      p = p * 2.05 + vec3(0.4, -0.3, 0.2);
      a *= 0.5;
    }
    return v;
  }

  void main() {
    vec3 d = normalize(vDir);
    float t = uTime * 0.015;

    // Swirled deep-space cosmic nebula clouds
    vec3 q = d * 2.4 + vec3(t, -t * 0.4, t * 0.3);
    float n1 = fbm(q);
    float n2 = fbm(d * 4.2 + vec3(n1 * 1.4, -t * 0.5, 1.3));
    float band = exp(-pow(abs(d.y * 1.35 + sin(d.x * 2.2) * 0.28), 1.8));

    vec3 deepVoid = vec3(0.012, 0.015, 0.042);
    vec3 royalPurple = vec3(0.28, 0.07, 0.46);
    vec3 cosmicBlue = vec3(0.05, 0.22, 0.58);
    vec3 cyanWisp = vec3(0.06, 0.48, 0.72);
    vec3 magentaCore = vec3(0.56, 0.11, 0.48);

    vec3 col = deepVoid;
    col += cosmicBlue * smoothstep(0.32, 0.85, n1) * (0.45 + 0.55 * band);
    col += royalPurple * smoothstep(0.38, 0.88, n2) * (0.48 + 0.52 * band);
    col += magentaCore * pow(smoothstep(0.52, 0.94, n1 * n2 * 1.65), 1.6) * 0.78;
    col += cyanWisp * pow(smoothstep(0.58, 0.96, n2), 2.1) * band * 0.65;

    // Distant galactic core glow ahead in -Z
    float core = pow(max(0.0, dot(d, normalize(vec3(0.18, 0.08, -0.98)))), 10.0);
    col += vec3(0.32, 0.22, 0.62) * core * 0.65;
    col += vec3(0.12, 0.42, 0.75) * pow(max(0.0, dot(d, normalize(vec3(-0.32, 0.2, -0.92)))), 12.0) * 0.55;

    gl_FragColor = vec4(col, 1.0);
  }
`;

interface SpaceWorldProps {
  engine: GalaxyStrikeEngine;
  isSoftwareGl: boolean;
}

const SpaceWorld: React.FC<SpaceWorldProps> = ({ engine, isSoftwareGl }) => {
  const { gl, scene, camera, size, invalidate } = useThree();

  // Studio PMREM environment map for crisp metallic ship highlights on all devices
  useEffect(() => {
    const pmrem = new THREE.PMREMGenerator(gl);
    const roomEnv = new RoomEnvironment();
    const envTarget = pmrem.fromScene(roomEnv, 0.04);
    scene.environment = envTarget.texture;
    scene.fog = new THREE.FogExp2(0x040612, 0.0085);

    if (!isSoftwareGl) {
      gl.compile(scene, camera);
    }

    return () => {
      scene.environment = null;
      envTarget.dispose();
      roomEnv.dispose();
      pmrem.dispose();
    };
  }, [gl, scene, camera, isSoftwareGl]);

  // Half-resolution Bloom Post-Processing on hardware GPUs (skipped on software WebGL)
  const composerRef = useRef<EffectComposer | null>(null);
  const bloomPassRef = useRef<UnrealBloomPass | null>(null);

  useEffect(() => {
    if (isSoftwareGl) return;
    const composer = new EffectComposer(gl);
    composer.addPass(new RenderPass(scene, camera));
    const bloom = new UnrealBloomPass(
      new THREE.Vector2(Math.max(1, Math.floor(gl.domElement.clientWidth / 2)), Math.max(1, Math.floor(gl.domElement.clientHeight / 2))),
      0.72, // strength
      0.42, // radius
      0.72, // threshold
    );
    composer.addPass(bloom);
    composerRef.current = composer;
    bloomPassRef.current = bloom;

    return () => {
      bloom.dispose();
      composer.dispose();
      composerRef.current = null;
      bloomPassRef.current = null;
    };
  }, [gl, scene, camera, isSoftwareGl]);

  // Resize composer & bloom buffers without recreating render targets
  useEffect(() => {
    if (isSoftwareGl || !composerRef.current || !bloomPassRef.current) return;
    const w = Math.max(1, size.width);
    const h = Math.max(1, size.height);
    composerRef.current.setSize(w, h);
    bloomPassRef.current.resolution.set(Math.max(1, Math.floor(w / 2)), Math.max(1, Math.floor(h / 2)));
  }, [isSoftwareGl, size.width, size.height]);

  // Software WebGL fence-synced pacing loop
  useEffect(() => {
    if (!isSoftwareGl) return;
    let alive = true;
    let timerId = 0;

    const afterDraw = (cb: () => void) => {
      const ctx = gl.getContext() as WebGL2RenderingContext;
      if (ctx && typeof ctx.fenceSync === 'function') {
        const sync = ctx.fenceSync(ctx.SYNC_GPU_COMMANDS_COMPLETE, 0);
        ctx.flush();
        const poll = () => {
          if (!alive) {
            if (sync) ctx.deleteSync(sync);
            return;
          }
          const status = sync && ctx.getSyncParameter(sync, ctx.SYNC_STATUS);
          if (status === ctx.UNSIGNALED) {
            timerId = window.setTimeout(poll, 6);
          } else {
            if (sync) ctx.deleteSync(sync);
            timerId = window.setTimeout(cb, 80);
          }
        };
        timerId = window.setTimeout(poll, 6);
      } else {
        timerId = window.setTimeout(cb, 90);
      }
    };

    const pump = () => {
      if (!alive) return;
      invalidate();
      afterDraw(pump);
    };

    timerId = window.setTimeout(pump, 30);
    return () => {
      alive = false;
      window.clearTimeout(timerId);
    };
  }, [gl, isSoftwareGl, invalidate]);

  // Shared procedural PBR assets & textures
  const assets = useMemo(() => {
    const maxAniso = Math.min(8, gl.capabilities.getMaxAnisotropy());
    return createSharedGameAssets(maxAniso);
  }, [gl]);

  useEffect(() => {
    return () => assets.dispose();
  }, [assets]);

  // Nebula dome shader material
  const nebulaMaterial = useMemo(() => {
    return new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
      },
      vertexShader: NEBULA_VERT,
      fragmentShader: NEBULA_FRAG,
      side: THREE.BackSide,
      depthWrite: false,
      fog: false,
    });
  }, []);

  useEffect(() => {
    return () => nebulaMaterial.dispose();
  }, [nebulaMaterial]);

  // Parallax starfield
  const starResources = useMemo(() => {
    const count = 1100;
    const positions = new Float32Array(count * 3);
    const colors = new Float32Array(count * 3);
    const c = new THREE.Color();
    for (let i = 0; i < count; i++) {
      const r = 65 + Math.random() * 145;
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.acos(2 * Math.random() - 1);
      positions[i * 3] = r * Math.sin(phi) * Math.cos(theta);
      positions[i * 3 + 1] = r * Math.sin(phi) * Math.sin(theta);
      positions[i * 3 + 2] = r * Math.cos(phi);

      const tint = Math.random();
      if (tint < 0.25) c.setHex(0xbae6fd);
      else if (tint < 0.45) c.setHex(0xe9d5ff);
      else if (tint < 0.58) c.setHex(0xfde68a);
      else c.setHex(0xffffff);
      colors[i * 3] = c.r;
      colors[i * 3 + 1] = c.g;
      colors[i * 3 + 2] = c.b;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    const tex = createStarTexture(64);
    const mat = new THREE.PointsMaterial({
      size: 1.45,
      map: tex,
      vertexColors: true,
      transparent: true,
      opacity: 0.92,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      fog: false,
      sizeAttenuation: true,
    });
    return { geo, mat, tex };
  }, []);

  useEffect(() => {
    return () => {
      starResources.geo.dispose();
      starResources.mat.dispose();
      starResources.tex.dispose();
    };
  }, [starResources]);

  // Moving hyperspace streak dust (InstancedMesh)
  const streakCount = 130;
  const streakData = useMemo(() => {
    const arr = [];
    for (let i = 0; i < streakCount; i++) {
      arr.push({
        x: (Math.random() - 0.5) * 62,
        y: (Math.random() - 0.5) * 38,
        z: -Math.random() * 140 + 18,
        speed: 0.8 + Math.random() * 1.1,
        len: 1.4 + Math.random() * 3.6,
        cyan: Math.random() > 0.38,
      });
    }
    return arr;
  }, []);

  const streakRef = useRef<THREE.InstancedMesh>(null);
  const streakGeo = useMemo(() => new THREE.BoxGeometry(0.05, 0.05, 1), []);
  const streakMat = useMemo(
    () =>
      new THREE.MeshBasicMaterial({
        color: 0xffffff,
        transparent: true,
        opacity: 0.48,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        toneMapped: false,
      }),
    [],
  );

  useEffect(() => {
    if (streakRef.current) {
      for (let i = 0; i < streakCount; i++) {
        _color.setHex(streakData[i].cyan ? 0x67e8f9 : 0xc084fc);
        streakRef.current.setColorAt(i, _color);
      }
      if (streakRef.current.instanceColor) streakRef.current.instanceColor.needsUpdate = true;
    }
    return () => {
      streakGeo.dispose();
      streakMat.dispose();
    };
  }, [streakData, streakGeo, streakMat]);

  // Player ship rig
  const playerRig = useMemo(() => buildPlayerShip(assets), [assets]);
  const playerLightRef = useRef<THREE.PointLight>(null);

  useEffect(() => {
    return () => playerRig.dispose();
  }, [playerRig]);

  // Dynamic Entity Containers managed imperatively for 60fps zero-re-render performance
  const enemyGroupRef = useRef<THREE.Group>(null);
  const asteroidGroupRef = useRef<THREE.Group>(null);
  const powerUpGroupRef = useRef<THREE.Group>(null);

  const enemyMeshes = useRef<Map<number, { type: EnemyType; root: THREE.Group; dispose: () => void }>>(new Map());
  const asteroidMeshes = useRef<Map<number, THREE.Mesh>>(new Map());
  const powerUpMeshes = useRef<Map<number, { type: PowerUpType; root: THREE.Group; inner: THREE.Group; dispose: () => void }>>(new Map());

  useEffect(() => {
    return () => {
      enemyMeshes.current.forEach((v) => v.dispose());
      enemyMeshes.current.clear();
      powerUpMeshes.current.forEach((v) => v.dispose());
      powerUpMeshes.current.clear();
      asteroidMeshes.current.clear();
    };
  }, []);

  // Instanced pools for bullets, explosion particles, and shockwave rings
  const bulletRef = useRef<THREE.InstancedMesh>(null);
  const bulletGeo = useMemo(() => {
    const g = new THREE.CapsuleGeometry(0.16, 1.55, 4, 8);
    g.rotateX(Math.PI / 2);
    return g;
  }, []);
  const bulletMat = useMemo(
    () =>
      new THREE.MeshBasicMaterial({
        color: 0xffffff,
        toneMapped: false,
      }),
    [],
  );

  const particleRef = useRef<THREE.InstancedMesh>(null);
  const particleGeo = useMemo(() => new THREE.IcosahedronGeometry(0.5, 0), []);
  const particleMat = useMemo(
    () =>
      new THREE.MeshBasicMaterial({
        color: 0xffffff,
        transparent: true,
        opacity: 0.92,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        toneMapped: false,
      }),
    [],
  );

  const shockwaveRef = useRef<THREE.InstancedMesh>(null);
  const shockwaveGeo = useMemo(() => new THREE.TorusGeometry(1, 0.08, 8, 28), []);
  const shockwaveMat = useMemo(
    () =>
      new THREE.MeshBasicMaterial({
        color: 0xffffff,
        transparent: true,
        opacity: 0.85,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        toneMapped: false,
      }),
    [],
  );

  useEffect(() => {
    // Initialize instanceColor arrays once
    if (bulletRef.current) {
      for (let i = 0; i < engine.bullets.length; i++) {
        bulletRef.current.setColorAt(i, _colCyan);
      }
      if (bulletRef.current.instanceColor) bulletRef.current.instanceColor.needsUpdate = true;
    }
    if (particleRef.current) {
      for (let i = 0; i < engine.particles.length; i++) {
        particleRef.current.setColorAt(i, _colWhite);
      }
      if (particleRef.current.instanceColor) particleRef.current.instanceColor.needsUpdate = true;
    }
    if (shockwaveRef.current) {
      for (let i = 0; i < engine.shockwaves.length; i++) {
        shockwaveRef.current.setColorAt(i, _colAmber);
      }
      if (shockwaveRef.current.instanceColor) shockwaveRef.current.instanceColor.needsUpdate = true;
    }
    return () => {
      bulletGeo.dispose();
      bulletMat.dispose();
      particleGeo.dispose();
      particleMat.dispose();
      shockwaveGeo.dispose();
      shockwaveMat.dispose();
    };
  }, [engine, bulletGeo, bulletMat, particleGeo, particleMat, shockwaveGeo, shockwaveMat]);

  const starFieldRef = useRef<THREE.Points>(null);

  // Main real-time simulation & sync loop (priority 1 takes over rendering for EffectComposer on GPU)
  useFrame((_state, rawDelta) => {
    const dt = Math.min(rawDelta, 0.05);
    engine.update(dt);

    // 1. Nebula & starfield motion
    nebulaMaterial.uniforms.uTime.value = engine.elapsed;
    if (starFieldRef.current) {
      starFieldRef.current.rotation.z = engine.elapsed * 0.012;
      starFieldRef.current.rotation.y = Math.sin(engine.elapsed * 0.04) * 0.05;
    }

    // 2. Hyperspace streak particles
    if (streakRef.current) {
      const spdMult = engine.phase === 'playing' ? engine.forwardSpeed : 16;
      for (let i = 0; i < streakCount; i++) {
        const st = streakData[i];
        st.z += spdMult * st.speed * dt;
        if (st.z > 20) {
          st.z = -125 - Math.random() * 25;
          st.x = (Math.random() - 0.5) * 62;
          st.y = (Math.random() - 0.5) * 38;
        }
        _dummy.position.set(st.x, st.y, st.z);
        _dummy.rotation.set(0, 0, 0);
        _dummy.scale.set(1, 1, st.len * (spdMult / 24));
        _dummy.updateMatrix();
        streakRef.current.setMatrixAt(i, _dummy.matrix);
      }
      streakRef.current.instanceMatrix.needsUpdate = true;
    }

    // 3. Player ship transform & VFX
    const p = engine.player;
    playerRig.root.position.set(p.x, p.y, PLAY_BOUNDS.playerZ);
    playerRig.root.rotation.set(p.pitch, 0, p.roll);

    // Flicker ship subtly during post-hit invulnerability
    const showShip =
      engine.phase === 'gameover'
        ? false
        : p.invulnTimer > 0 && p.shieldTimer <= 0
        ? Math.floor(engine.elapsed * 18) % 2 === 0
        : true;
    playerRig.root.visible = showShip;

    // Animated ion thruster flames
    const flicker = 0.88 + Math.sin(engine.elapsed * 42) * 0.16 + Math.cos(engine.elapsed * 29) * 0.09;
    const rapidBoost = p.rapidFireTimer > 0 ? 1.32 : 1.0;
    playerRig.leftFlame.scale.set(1, 1, flicker * rapidBoost);
    playerRig.rightFlame.scale.set(1, 1, flicker * rapidBoost);

    // Muzzle flash glow
    const muzzleMat = playerRig.muzzleLeft.material as THREE.MeshBasicMaterial;
    muzzleMat.opacity = p.muzzleFlash * 0.92;
    muzzleMat.color.setHex(p.rapidFireTimer > 0 ? 0xfcd34d : 0xa5f3fc);
    const ms = 0.6 + p.muzzleFlash * 0.95;
    playerRig.muzzleLeft.scale.setScalar(ms);
    playerRig.muzzleRight.scale.setScalar(ms);

    // Energy shield dome & ring
    const shieldMat = assets.playerShieldMat;
    const shieldHaloMat = playerRig.shieldHalo.material as THREE.MeshBasicMaterial;
    if (p.shieldTimer > 0) {
      const warn = p.shieldTimer < 2.2 ? 0.5 + 0.5 * Math.sin(engine.elapsed * 18) : 1.0;
      shieldMat.opacity = (0.18 + Math.sin(engine.elapsed * 6) * 0.05) * warn;
      shieldHaloMat.opacity = 0.55 * warn;
      playerRig.shieldDome.rotation.y = engine.elapsed * 0.8;
      playerRig.shieldDome.rotation.x = Math.sin(engine.elapsed * 0.9) * 0.12;
      playerRig.shieldHalo.rotation.z = -engine.elapsed * 1.1;
    } else {
      shieldMat.opacity = 0;
      shieldHaloMat.opacity = 0;
    }

    if (playerLightRef.current) {
      playerLightRef.current.position.set(p.x, p.y + 0.6, PLAY_BOUNDS.playerZ + 1.8);
      playerLightRef.current.intensity = 4.2 + p.muzzleFlash * 5.0;
      playerLightRef.current.color.setHex(p.rapidFireTimer > 0 ? 0xffb703 : 0x38bdf8);
    }

    // 4. Sync Enemies
    if (enemyGroupRef.current) {
      _activeEnemyIds.clear();
      for (let i = 0; i < engine.enemies.length; i++) {
        const e = engine.enemies[i];
        if (!e.active) continue;
        _activeEnemyIds.add(e.id);
        let entry = enemyMeshes.current.get(e.id);
        if (!entry) {
          const built = buildEnemyShip(e.type, assets);
          entry = { type: e.type, root: built.root, dispose: built.dispose };
          enemyMeshes.current.set(e.id, entry);
          enemyGroupRef.current.add(entry.root);
        }
        entry.root.position.set(e.x, e.y, e.z);
        entry.root.rotation.set(e.rotX, 0, e.rotZ);
        const hitPulse = e.hitFlash > 0.15 ? 1.0 + e.hitFlash * 0.12 : 1.0;
        entry.root.scale.setScalar(hitPulse);
      }
      enemyMeshes.current.forEach((entry, id) => {
        if (!_activeEnemyIds.has(id)) {
          enemyGroupRef.current?.remove(entry.root);
          entry.dispose();
          enemyMeshes.current.delete(id);
        }
      });
    }

    // 5. Sync Asteroids
    if (asteroidGroupRef.current) {
      _activeAsteroidIds.clear();
      for (let i = 0; i < engine.asteroids.length; i++) {
        const a = engine.asteroids[i];
        if (!a.active) continue;
        _activeAsteroidIds.add(a.id);
        let mesh = asteroidMeshes.current.get(a.id);
        if (!mesh) {
          mesh = new THREE.Mesh(assets.asteroidGeometries[a.variant % assets.asteroidGeometries.length], assets.asteroidMaterial);
          asteroidMeshes.current.set(a.id, mesh);
          asteroidGroupRef.current.add(mesh);
        }
        mesh.position.set(a.x, a.y, a.z);
        mesh.rotation.set(a.rx, a.ry, a.rz);
        mesh.scale.setScalar(a.scale * (a.hitFlash > 0.15 ? 1.0 + a.hitFlash * 0.08 : 1.0));
      }
      asteroidMeshes.current.forEach((mesh, id) => {
        if (!_activeAsteroidIds.has(id)) {
          asteroidGroupRef.current?.remove(mesh);
          asteroidMeshes.current.delete(id);
        }
      });
    }

    // 6. Sync Power-Ups
    if (powerUpGroupRef.current) {
      _activePowerUpIds.clear();
      for (let i = 0; i < engine.powerUps.length; i++) {
        const pu = engine.powerUps[i];
        if (!pu.active) continue;
        _activePowerUpIds.add(pu.id);
        let entry = powerUpMeshes.current.get(pu.id);
        if (!entry) {
          const built = buildPowerUpMesh(pu.type, assets);
          entry = { type: pu.type, root: built.root, inner: built.inner, dispose: built.dispose };
          powerUpMeshes.current.set(pu.id, entry);
          powerUpGroupRef.current.add(entry.root);
        }
        entry.root.position.set(pu.x, pu.y + Math.sin(pu.phase) * 0.25, pu.z);
        entry.inner.rotation.y = engine.elapsed * 2.4 + pu.id;
        entry.inner.rotation.x = Math.sin(pu.phase * 0.7) * 0.45;
      }
      powerUpMeshes.current.forEach((entry, id) => {
        if (!_activePowerUpIds.has(id)) {
          powerUpGroupRef.current?.remove(entry.root);
          entry.dispose();
          powerUpMeshes.current.delete(id);
        }
      });
    }

    // 7. Sync Bullets InstancedMesh
    if (bulletRef.current) {
      for (let i = 0; i < engine.bullets.length; i++) {
        const b = engine.bullets[i];
        if (!b.active) {
          _dummy.position.set(0, 0, 999);
          _dummy.scale.set(0.0001, 0.0001, 0.0001);
          _dummy.updateMatrix();
          bulletRef.current.setMatrixAt(i, _dummy.matrix);
          continue;
        }
        _dummy.position.set(b.x, b.y, b.z);
        const yaw = Math.atan2(b.vx, b.vz || -1);
        _dummy.rotation.set(0, b.fromPlayer ? 0 : yaw, 0);
        const s = b.fromPlayer ? 1.0 : 1.25;
        _dummy.scale.set(b.fromPlayer ? 0.78 : 1.45, b.fromPlayer ? 0.78 : 1.45, b.fromPlayer ? 1.55 : 0.75 * s);
        _dummy.updateMatrix();
        bulletRef.current.setMatrixAt(i, _dummy.matrix);

        if (b.color === 'cyan') bulletRef.current.setColorAt(i, _colCyan);
        else if (b.color === 'amber') bulletRef.current.setColorAt(i, _colAmber);
        else if (b.color === 'magenta') bulletRef.current.setColorAt(i, _colMagenta);
        else bulletRef.current.setColorAt(i, _colCrimson);
      }
      bulletRef.current.instanceMatrix.needsUpdate = true;
      if (bulletRef.current.instanceColor) bulletRef.current.instanceColor.needsUpdate = true;
    }

    // 8. Sync Particles InstancedMesh
    if (particleRef.current) {
      for (let i = 0; i < engine.particles.length; i++) {
        const pt = engine.particles[i];
        if (!pt.active) {
          _dummy.position.set(0, 0, 999);
          _dummy.scale.set(0.0001, 0.0001, 0.0001);
          _dummy.updateMatrix();
          particleRef.current.setMatrixAt(i, _dummy.matrix);
          continue;
        }
        const frac = pt.life / pt.maxLife;
        _dummy.position.set(pt.x, pt.y, pt.z);
        _dummy.rotation.set(frac * 5, frac * 3, 0);
        _dummy.scale.setScalar(pt.size * (0.25 + frac * 1.15));
        _dummy.updateMatrix();
        particleRef.current.setMatrixAt(i, _dummy.matrix);
        _color.setRGB(pt.r * frac, pt.g * frac, pt.b * frac);
        particleRef.current.setColorAt(i, _color);
      }
      particleRef.current.instanceMatrix.needsUpdate = true;
      if (particleRef.current.instanceColor) particleRef.current.instanceColor.needsUpdate = true;
    }

    // 9. Sync Shockwave Rings InstancedMesh
    if (shockwaveRef.current) {
      for (let i = 0; i < engine.shockwaves.length; i++) {
        const sw = engine.shockwaves[i];
        if (!sw.active) {
          _dummy.position.set(0, 0, 999);
          _dummy.scale.set(0.0001, 0.0001, 0.0001);
          _dummy.updateMatrix();
          shockwaveRef.current.setMatrixAt(i, _dummy.matrix);
          continue;
        }
        const prog = 1 - sw.life / sw.maxLife;
        const scale = 0.4 + prog * sw.maxScale;
        _dummy.position.set(sw.x, sw.y, sw.z);
        _dummy.rotation.set(0, 0, prog * 0.5);
        _dummy.scale.set(scale, scale, scale * (1 - prog * 0.5));
        _dummy.updateMatrix();
        shockwaveRef.current.setMatrixAt(i, _dummy.matrix);
        const fade = Math.max(0, 1 - prog);
        _color.setRGB(sw.r * fade, sw.g * fade, sw.b * fade);
        shockwaveRef.current.setColorAt(i, _color);
      }
      shockwaveRef.current.instanceMatrix.needsUpdate = true;
      if (shockwaveRef.current.instanceColor) shockwaveRef.current.instanceColor.needsUpdate = true;
    }

    // 10. Dynamic Camera Choreography
    const perspCam = camera as THREE.PerspectiveCamera;
    if (engine.phase === 'menu') {
      // Hero showcase orbit around the starfighter (unobstructed center composition!)
      const angle = Math.sin(engine.elapsed * 0.24) * 0.52;
      const camX = Math.sin(angle) * 6.8;
      const camY = 2.0 + Math.sin(engine.elapsed * 0.32) * 0.45;
      const camZ = Math.cos(angle) * 6.8 + 1.4;
      camera.position.x = THREE.MathUtils.damp(camera.position.x, camX, 4, dt);
      camera.position.y = THREE.MathUtils.damp(camera.position.y, camY, 4, dt);
      camera.position.z = THREE.MathUtils.damp(camera.position.z, camZ, 4, dt);
      camera.lookAt(p.x, p.y + 0.15, -0.6);
      perspCam.fov = THREE.MathUtils.damp(perspCam.fov, 50, 4, dt);
      perspCam.updateProjectionMatrix();
    } else {
      // Responsive third-person chase camera looking down the deep-space corridor
      const shakeX = (Math.random() - 0.5) * engine.cameraShake * 0.7;
      const shakeY = (Math.random() - 0.5) * engine.cameraShake * 0.7;
      const targetX = p.x * 0.46 + shakeX;
      const targetY = p.y * 0.38 + 3.25 + shakeY;
      const targetZ = 10.6;

      camera.position.x = THREE.MathUtils.damp(camera.position.x, targetX, 7.5, dt);
      camera.position.y = THREE.MathUtils.damp(camera.position.y, targetY, 7.5, dt);
      camera.position.z = THREE.MathUtils.damp(camera.position.z, targetZ, 7.5, dt);
      camera.lookAt(p.x * 0.26, p.y * 0.22 - 0.2, -26);
      camera.rotation.z += -p.roll * 0.08;

      const targetFov = 58 + engine.fovKick;
      if (Math.abs(perspCam.fov - targetFov) > 0.05) {
        perspCam.fov = THREE.MathUtils.damp(perspCam.fov, targetFov, 6, dt);
        perspCam.updateProjectionMatrix();
      }
    }

    // 11. Render (Bloom composer on GPU, direct render on software WebGL)
    if (composerRef.current && !isSoftwareGl) {
      composerRef.current.render();
    } else {
      gl.render(scene, camera);
    }
  }, 1);

  return (
    <>
      <color attach="background" args={['#03040a']} />

      {/* Three-point cinematic space lighting rig */}
      <hemisphereLight args={[0x6366f1, 0x1e1b4b, 0.95]} />
      <directionalLight
        position={[14, 18, 12]}
        intensity={2.45}
        color={0xfff4e6}
        castShadow={!isSoftwareGl}
        shadow-mapSize={[1024, 1024]}
        shadow-bias={-0.0005}
        shadow-normalBias={0.02}
      />
      {/* Violet-magenta cosmic rim light to separate dark silhouettes */}
      <directionalLight position={[-16, -6, -24]} intensity={1.85} color={0xa855f7} />
      <directionalLight position={[18, 4, -22]} intensity={1.15} color={0x38bdf8} />

      {/* Dynamic player engine/weapon glow light */}
      <pointLight ref={playerLightRef} intensity={4.2} distance={16} color={0x38bdf8} />

      {/* Deep-space Nebula sky dome */}
      <mesh material={nebulaMaterial} scale={260} frustumCulled={false}>
        <sphereGeometry args={[1, 32, 24]} />
      </mesh>

      {/* Parallax Starfield */}
      <points ref={starFieldRef} geometry={starResources.geo} material={starResources.mat} frustumCulled={false} />

      {/* Hyperspace dust streaks */}
      <instancedMesh
        ref={streakRef}
        args={[streakGeo, streakMat, streakCount]}
        frustumCulled={false}
      />

      {/* Player futuristic starfighter */}
      <primitive object={playerRig.root} />

      {/* Imperatively synced dynamic entity layers */}
      <group ref={enemyGroupRef} />
      <group ref={asteroidGroupRef} />
      <group ref={powerUpGroupRef} />

      {/* Instanced Lasers / Plasma Bolts */}
      <instancedMesh
        ref={bulletRef}
        args={[bulletGeo, bulletMat, engine.bullets.length]}
        frustumCulled={false}
      />

      {/* Instanced Explosion Particles */}
      <instancedMesh
        ref={particleRef}
        args={[particleGeo, particleMat, engine.particles.length]}
        frustumCulled={false}
      />

      {/* Instanced Shockwave Rings */}
      <instancedMesh
        ref={shockwaveRef}
        args={[shockwaveGeo, shockwaveMat, engine.shockwaves.length]}
        frustumCulled={false}
      />
    </>
  );
};

interface SpaceSceneProps {
  engine: GalaxyStrikeEngine;
}

export const SpaceScene: React.FC<SpaceSceneProps> = ({ engine }) => {
  const isSoftwareGl = useMemo(() => detectSoftwareWebGL(), []);
  const [contextLost, setContextLost] = useState(false);
  const cleanupRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    return () => {
      cleanupRef.current?.();
      cleanupRef.current = null;
    };
  }, []);

  if (contextLost) {
    return (
      <div className="fixed inset-0 flex items-center justify-center bg-[#03040a] text-slate-200 p-6 text-center">
        <div>
          <h2 className="font-display text-2xl tracking-wider text-cyan-300">GRAPHICS CONTEXT LOST</h2>
          <p className="mt-2 text-sm text-slate-400">Your browser interrupted 3D rendering.</p>
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="mt-5 px-5 py-2.5 bg-cyan-500 text-slate-950 font-hud font-semibold tracking-wider rounded-md"
          >
            Reload Game
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="fixed inset-0 w-full h-full bg-[#03040a]">
      <Canvas
        frameloop={isSoftwareGl ? 'demand' : 'always'}
        dpr={isSoftwareGl ? 1 : [1, 2]}
        shadows={!isSoftwareGl}
        camera={{ fov: 50, near: 0.2, far: 420, position: [0, 2.2, 8.2] }}
        gl={{
          antialias: !isSoftwareGl,
          powerPreference: 'high-performance',
          toneMapping: THREE.ACESFilmicToneMapping,
          toneMappingExposure: 1.12,
        }}
        onCreated={({ gl }) => {
          gl.outputColorSpace = THREE.SRGBColorSpace;
          const canvas = gl.domElement;
          const onLost = (e: Event) => {
            e.preventDefault();
            setContextLost(true);
          };
          const onRestored = () => {
            setContextLost(false);
          };
          canvas.addEventListener('webglcontextlost', onLost, false);
          canvas.addEventListener('webglcontextrestored', onRestored, false);
          cleanupRef.current = () => {
            canvas.removeEventListener('webglcontextlost', onLost, false);
            canvas.removeEventListener('webglcontextrestored', onRestored, false);
          };
        }}
      >
        <SpaceWorld engine={engine} isSoftwareGl={isSoftwareGl} />
      </Canvas>
    </div>
  );
};
