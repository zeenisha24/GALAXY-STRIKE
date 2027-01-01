import * as THREE from 'three';
import { EnemyType, PowerUpType } from './types';
import {
  createAsteroidTextures,
  createGlowTexture,
  createHullTextures,
} from './webglUtils';

export interface SharedGameAssets {
  playerHull: THREE.MeshStandardMaterial;
  playerDarkTrim: THREE.MeshStandardMaterial;
  playerCanopy: THREE.MeshPhysicalMaterial;
  playerGlowCyan: THREE.MeshBasicMaterial;
  playerThrusterFlame: THREE.MeshBasicMaterial;
  playerShieldMat: THREE.MeshBasicMaterial;

  enemyScoutHull: THREE.MeshStandardMaterial;
  enemyFighterHull: THREE.MeshStandardMaterial;
  enemyHeavyHull: THREE.MeshStandardMaterial;
  enemyArmorDark: THREE.MeshStandardMaterial;
  enemyCoreCrimson: THREE.MeshBasicMaterial;
  enemyCoreViolet: THREE.MeshBasicMaterial;
  enemyCoreAmber: THREE.MeshBasicMaterial;

  asteroidGeometries: THREE.BufferGeometry[];
  asteroidMaterial: THREE.MeshStandardMaterial;

  glowCyanTex: THREE.CanvasTexture;
  glowMagentaTex: THREE.CanvasTexture;
  glowAmberTex: THREE.CanvasTexture;
  glowEmeraldTex: THREE.CanvasTexture;

  dispose: () => void;
}

export function createSharedGameAssets(maxAnisotropy = 4): SharedGameAssets {
  const playerTex = createHullTextures('#dce7f5', '#9ab0ca', '#00e5ff', 101, maxAnisotropy);
  const scoutTex = createHullTextures('#3d1c2e', '#611d3a', '#ff2e63', 202, maxAnisotropy);
  const fighterTex = createHullTextures('#251d3d', '#3e2d66', '#c026d3', 303, maxAnisotropy);
  const heavyTex = createHullTextures('#272936', '#3d4154', '#f97316', 404, maxAnisotropy);
  const asteroidTex = createAsteroidTextures(maxAnisotropy);

  const glowCyanTex = createGlowTexture('#ffffff', '#22d3ee', 128);
  const glowMagentaTex = createGlowTexture('#ffe4f5', '#e879f9', 128);
  const glowAmberTex = createGlowTexture('#fffbeb', '#f59e0b', 128);
  const glowEmeraldTex = createGlowTexture('#ecfdf5', '#10b981', 128);

  const playerHull = new THREE.MeshStandardMaterial({
    map: playerTex.map,
    roughnessMap: playerTex.roughnessMap,
    bumpMap: playerTex.bumpMap,
    bumpScale: 0.03,
    roughness: 0.34,
    metalness: 0.78,
  });

  const playerDarkTrim = new THREE.MeshStandardMaterial({
    color: 0x1b2436,
    roughness: 0.62,
    metalness: 0.82,
  });

  const playerCanopy = new THREE.MeshPhysicalMaterial({
    color: 0x0b2545,
    emissive: 0x0ea5e9,
    emissiveIntensity: 0.35,
    roughness: 0.08,
    metalness: 0.15,
    clearcoat: 1.0,
    clearcoatRoughness: 0.06,
  });

  const playerGlowCyan = new THREE.MeshBasicMaterial({
    color: 0x5ef2ff,
    toneMapped: false,
  });

  const playerThrusterFlame = new THREE.MeshBasicMaterial({
    color: 0x38bdf8,
    transparent: true,
    opacity: 0.88,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    toneMapped: false,
  });

  const playerShieldMat = new THREE.MeshBasicMaterial({
    color: 0x22d3ee,
    transparent: true,
    opacity: 0.0,
    wireframe: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    toneMapped: false,
  });

  const enemyScoutHull = new THREE.MeshStandardMaterial({
    map: scoutTex.map,
    roughnessMap: scoutTex.roughnessMap,
    bumpMap: scoutTex.bumpMap,
    bumpScale: 0.03,
    roughness: 0.36,
    metalness: 0.74,
  });

  const enemyFighterHull = new THREE.MeshStandardMaterial({
    map: fighterTex.map,
    roughnessMap: fighterTex.roughnessMap,
    bumpMap: fighterTex.bumpMap,
    bumpScale: 0.04,
    roughness: 0.38,
    metalness: 0.76,
  });

  const enemyHeavyHull = new THREE.MeshStandardMaterial({
    map: heavyTex.map,
    roughnessMap: heavyTex.roughnessMap,
    bumpMap: heavyTex.bumpMap,
    bumpScale: 0.05,
    roughness: 0.48,
    metalness: 0.72,
  });

  const enemyArmorDark = new THREE.MeshStandardMaterial({
    color: 0x161420,
    roughness: 0.65,
    metalness: 0.78,
  });

  const enemyCoreCrimson = new THREE.MeshBasicMaterial({
    color: 0xff3b6b,
    toneMapped: false,
  });

  const enemyCoreViolet = new THREE.MeshBasicMaterial({
    color: 0xd946ef,
    toneMapped: false,
  });

  const enemyCoreAmber = new THREE.MeshBasicMaterial({
    color: 0xff9f1c,
    toneMapped: false,
  });

  // Create 4 distinct sculpted cratered asteroid geometries
  const asteroidGeometries: THREE.BufferGeometry[] = [];
  for (let v = 0; v < 4; v++) {
    const geo = new THREE.IcosahedronGeometry(1, 2);
    const pos = geo.attributes.position;
    const s = v * 13.7 + 3.1;
    for (let i = 0; i < pos.count; i++) {
      const vx = pos.getX(i);
      const vy = pos.getY(i);
      const vz = pos.getZ(i);
      const n1 = Math.sin(vx * 2.4 + s) * Math.cos(vy * 2.7 - s * 0.6) * Math.sin(vz * 2.1 + s * 0.3);
      const n2 = Math.sin(vx * 5.2 - vz * 4.1 + s * 1.4) * 0.5;
      const ridge = Math.abs(Math.cos(vy * 3.8 + vx * 2.9 + s));
      const factor = 0.8 + n1 * 0.22 + n2 * 0.09 + ridge * 0.08;
      // Slightly squash along a random axis per variant
      const sx = v === 1 ? 1.18 : 0.96;
      const sy = v === 2 ? 0.78 : 0.95;
      const sz = v === 3 ? 1.15 : 1.0;
      pos.setXYZ(i, vx * factor * sx, vy * factor * sy, vz * factor * sz);
    }
    geo.computeVertexNormals();
    asteroidGeometries.push(geo);
  }

  const asteroidMaterial = new THREE.MeshStandardMaterial({
    map: asteroidTex.map,
    bumpMap: asteroidTex.bumpMap,
    bumpScale: 0.14,
    roughness: 0.86,
    metalness: 0.12,
  });

  const dispose = () => {
    playerTex.map.dispose();
    playerTex.roughnessMap.dispose();
    playerTex.bumpMap.dispose();
    scoutTex.map.dispose();
    scoutTex.roughnessMap.dispose();
    scoutTex.bumpMap.dispose();
    fighterTex.map.dispose();
    fighterTex.roughnessMap.dispose();
    fighterTex.bumpMap.dispose();
    heavyTex.map.dispose();
    heavyTex.roughnessMap.dispose();
    heavyTex.bumpMap.dispose();
    asteroidTex.map.dispose();
    asteroidTex.bumpMap.dispose();

    glowCyanTex.dispose();
    glowMagentaTex.dispose();
    glowAmberTex.dispose();
    glowEmeraldTex.dispose();

    playerHull.dispose();
    playerDarkTrim.dispose();
    playerCanopy.dispose();
    playerGlowCyan.dispose();
    playerThrusterFlame.dispose();
    playerShieldMat.dispose();
    enemyScoutHull.dispose();
    enemyFighterHull.dispose();
    enemyHeavyHull.dispose();
    enemyArmorDark.dispose();
    enemyCoreCrimson.dispose();
    enemyCoreViolet.dispose();
    enemyCoreAmber.dispose();
    asteroidMaterial.dispose();
    asteroidGeometries.forEach((g) => g.dispose());
  };

  return {
    playerHull,
    playerDarkTrim,
    playerCanopy,
    playerGlowCyan,
    playerThrusterFlame,
    playerShieldMat,
    enemyScoutHull,
    enemyFighterHull,
    enemyHeavyHull,
    enemyArmorDark,
    enemyCoreCrimson,
    enemyCoreViolet,
    enemyCoreAmber,
    asteroidGeometries,
    asteroidMaterial,
    glowCyanTex,
    glowMagentaTex,
    glowAmberTex,
    glowEmeraldTex,
    dispose,
  };
}

export interface PlayerShipRig {
  root: THREE.Group;
  leftFlame: THREE.Mesh;
  rightFlame: THREE.Mesh;
  shieldDome: THREE.Mesh;
  shieldHalo: THREE.Mesh;
  muzzleLeft: THREE.Mesh;
  muzzleRight: THREE.Mesh;
  dispose: () => void;
}

/**
 * Builds the hero futuristic interceptor starfighter facing -Z.
 * 12+ distinct beveled, lathed, and sculpted parts across primary, secondary, and accent scales.
 */
export function buildPlayerShip(assets: SharedGameAssets): PlayerShipRig {
  const disposables: THREE.BufferGeometry[] = [];
  const track = <T extends THREE.BufferGeometry>(g: T): T => {
    disposables.push(g);
    return g;
  };

  const root = new THREE.Group();

  // 1. Primary sculpted fuselage
  const fuselageShape = new THREE.Shape();
  fuselageShape.moveTo(0, 2.15);
  fuselageShape.lineTo(0.46, 0.55);
  fuselageShape.lineTo(0.62, -0.95);
  fuselageShape.lineTo(0.44, -1.65);
  fuselageShape.lineTo(-0.44, -1.65);
  fuselageShape.lineTo(-0.62, -0.95);
  fuselageShape.lineTo(-0.46, 0.55);
  fuselageShape.closePath();

  const fuselageGeo = track(
    new THREE.ExtrudeGeometry(fuselageShape, {
      depth: 0.34,
      bevelEnabled: true,
      bevelThickness: 0.12,
      bevelSize: 0.08,
      bevelSegments: 2,
    }),
  );
  fuselageGeo.center();
  fuselageGeo.rotateX(-Math.PI / 2);
  const fuselage = new THREE.Mesh(fuselageGeo, assets.playerHull);
  fuselage.position.set(0, 0, -0.15);
  fuselage.castShadow = true;
  fuselage.receiveShadow = true;
  root.add(fuselage);

  // 2. Swept delta main wings (left & right)
  const wingShape = new THREE.Shape();
  wingShape.moveTo(0.32, 0.45);
  wingShape.lineTo(2.35, -0.82);
  wingShape.lineTo(2.15, -1.32);
  wingShape.lineTo(0.48, -1.12);
  wingShape.closePath();

  const wingGeo = track(
    new THREE.ExtrudeGeometry(wingShape, {
      depth: 0.08,
      bevelEnabled: true,
      bevelThickness: 0.03,
      bevelSize: 0.03,
      bevelSegments: 2,
    }),
  );
  wingGeo.rotateX(-Math.PI / 2);

  const rightWing = new THREE.Mesh(wingGeo, assets.playerHull);
  rightWing.position.set(0, -0.02, -0.1);
  rightWing.rotation.z = -0.06;
  rightWing.castShadow = true;
  root.add(rightWing);

  const leftWing = new THREE.Mesh(wingGeo, assets.playerHull);
  leftWing.scale.x = -1;
  leftWing.position.set(0, -0.02, -0.1);
  leftWing.rotation.z = 0.06;
  leftWing.castShadow = true;
  root.add(leftWing);

  // 3. Forward canard fins
  const canardGeo = track(new THREE.BoxGeometry(0.68, 0.06, 0.36));
  const leftCanard = new THREE.Mesh(canardGeo, assets.playerDarkTrim);
  leftCanard.position.set(-0.62, -0.02, -1.05);
  leftCanard.rotation.y = 0.42;
  root.add(leftCanard);

  const rightCanard = new THREE.Mesh(canardGeo, assets.playerDarkTrim);
  rightCanard.position.set(0.62, -0.02, -1.05);
  rightCanard.rotation.y = -0.42;
  root.add(rightCanard);

  // 4. Nose cone sensor spike
  const noseGeo = track(new THREE.ConeGeometry(0.24, 1.05, 8));
  noseGeo.rotateX(-Math.PI / 2);
  const nose = new THREE.Mesh(noseGeo, assets.playerDarkTrim);
  nose.position.set(0, 0.02, -2.55);
  root.add(nose);

  // 5. Sleek cockpit canopy
  const canopyGeo = track(new THREE.SphereGeometry(0.34, 18, 12));
  canopyGeo.scale(0.95, 0.72, 2.35);
  const canopy = new THREE.Mesh(canopyGeo, assets.playerCanopy);
  canopy.position.set(0, 0.28, -0.52);
  root.add(canopy);

  // Cockpit frame rib
  const ribGeo = track(new THREE.BoxGeometry(0.7, 0.08, 0.1));
  const rib = new THREE.Mesh(ribGeo, assets.playerDarkTrim);
  rib.position.set(0, 0.38, -0.92);
  root.add(rib);

  // 6. Twin angled vertical stabilizers
  const finShape = new THREE.Shape();
  finShape.moveTo(0, 0);
  finShape.lineTo(0.85, 0);
  finShape.lineTo(0.4, 0.72);
  finShape.lineTo(-0.08, 0.72);
  finShape.closePath();
  const finGeo = track(
    new THREE.ExtrudeGeometry(finShape, {
      depth: 0.05,
      bevelEnabled: true,
      bevelThickness: 0.015,
      bevelSize: 0.015,
      bevelSegments: 1,
    }),
  );
  finGeo.rotateY(Math.PI / 2);

  const leftFin = new THREE.Mesh(finGeo, assets.playerDarkTrim);
  leftFin.position.set(-0.78, 0.08, 1.08);
  leftFin.rotation.z = 0.28;
  root.add(leftFin);

  const rightFin = new THREE.Mesh(finGeo, assets.playerDarkTrim);
  rightFin.position.set(0.73, 0.08, 1.08);
  rightFin.rotation.z = -0.28;
  root.add(rightFin);

  // 7. Twin lathed engine nacelles + ion rings
  const nacellePts = [
    new THREE.Vector2(0.18, 0),
    new THREE.Vector2(0.28, 0.2),
    new THREE.Vector2(0.32, 0.9),
    new THREE.Vector2(0.26, 1.45),
    new THREE.Vector2(0.22, 1.65),
  ];
  const nacelleGeo = track(new THREE.LatheGeometry(nacellePts, 14));
  nacelleGeo.rotateX(Math.PI / 2);

  const engineRingGeo = track(new THREE.TorusGeometry(0.19, 0.045, 8, 16));
  const flameGeo = track(new THREE.ConeGeometry(0.18, 1.6, 10));
  flameGeo.rotateX(Math.PI / 2);
  flameGeo.translate(0, 0, 0.8);

  const leftNacelle = new THREE.Mesh(nacelleGeo, assets.playerDarkTrim);
  leftNacelle.position.set(-0.56, 0.02, -0.1);
  root.add(leftNacelle);

  const rightNacelle = new THREE.Mesh(nacelleGeo, assets.playerDarkTrim);
  rightNacelle.position.set(0.56, 0.02, -0.1);
  root.add(rightNacelle);

  const leftRing = new THREE.Mesh(engineRingGeo, assets.playerGlowCyan);
  leftRing.position.set(-0.56, 0.02, 1.54);
  root.add(leftRing);

  const rightRing = new THREE.Mesh(engineRingGeo, assets.playerGlowCyan);
  rightRing.position.set(0.56, 0.02, 1.54);
  root.add(rightRing);

  const leftFlame = new THREE.Mesh(flameGeo, assets.playerThrusterFlame);
  leftFlame.position.set(-0.56, 0.02, 1.52);
  root.add(leftFlame);

  const rightFlame = new THREE.Mesh(flameGeo, assets.playerThrusterFlame);
  rightFlame.position.set(0.56, 0.02, 1.52);
  root.add(rightFlame);

  // Soft thruster glow sprites
  const engineGlowMat = new THREE.SpriteMaterial({
    map: assets.glowCyanTex,
    transparent: true,
    opacity: 0.78,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    toneMapped: false,
  });
  const leftGlow = new THREE.Sprite(engineGlowMat);
  leftGlow.position.set(-0.56, 0.02, 1.68);
  leftGlow.scale.set(1.3, 1.3, 1);
  root.add(leftGlow);

  const rightGlow = new THREE.Sprite(engineGlowMat);
  rightGlow.position.set(0.56, 0.02, 1.68);
  rightGlow.scale.set(1.3, 1.3, 1);
  root.add(rightGlow);

  // 8. Wingtip laser cannons + muzzle flash spheres
  const cannonGeo = track(new THREE.CylinderGeometry(0.055, 0.075, 1.45, 8));
  cannonGeo.rotateX(Math.PI / 2);

  const leftCannon = new THREE.Mesh(cannonGeo, assets.playerDarkTrim);
  leftCannon.position.set(-1.72, -0.05, 0.12);
  root.add(leftCannon);

  const rightCannon = new THREE.Mesh(cannonGeo, assets.playerDarkTrim);
  rightCannon.position.set(1.72, -0.05, 0.12);
  root.add(rightCannon);

  // Glowing wing accent strips
  const stripGeo = track(new THREE.BoxGeometry(1.35, 0.03, 0.06));
  const leftStrip = new THREE.Mesh(stripGeo, assets.playerGlowCyan);
  leftStrip.position.set(-1.26, 0.07, 0.56);
  leftStrip.rotation.y = 0.55;
  root.add(leftStrip);

  const rightStrip = new THREE.Mesh(stripGeo, assets.playerGlowCyan);
  rightStrip.position.set(1.26, 0.07, 0.56);
  rightStrip.rotation.y = -0.55;
  root.add(rightStrip);

  const muzzleGeo = track(new THREE.SphereGeometry(0.22, 8, 8));
  const muzzleMat = new THREE.MeshBasicMaterial({
    color: 0xa5f3fc,
    transparent: true,
    opacity: 0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    toneMapped: false,
  });
  const muzzleLeft = new THREE.Mesh(muzzleGeo, muzzleMat);
  muzzleLeft.position.set(-1.72, -0.05, -0.68);
  root.add(muzzleLeft);

  const muzzleRight = new THREE.Mesh(muzzleGeo, muzzleMat);
  muzzleRight.position.set(1.72, -0.05, -0.68);
  root.add(muzzleRight);

  // 9. Energy shield dome + outer ring
  const shieldGeo = track(new THREE.IcosahedronGeometry(2.55, 1));
  const shieldDome = new THREE.Mesh(shieldGeo, assets.playerShieldMat);
  shieldDome.scale.set(1.08, 0.68, 1.15);
  shieldDome.position.set(0, 0, -0.15);
  root.add(shieldDome);

  const shieldHaloGeo = track(new THREE.TorusGeometry(2.58, 0.045, 8, 40));
  shieldHaloGeo.rotateX(Math.PI / 2);
  const shieldHaloMat = new THREE.MeshBasicMaterial({
    color: 0x38bdf8,
    transparent: true,
    opacity: 0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    toneMapped: false,
  });
  const shieldHalo = new THREE.Mesh(shieldHaloGeo, shieldHaloMat);
  shieldHalo.position.set(0, 0, -0.15);
  root.add(shieldHalo);

  const dispose = () => {
    disposables.forEach((g) => g.dispose());
    engineGlowMat.dispose();
    muzzleMat.dispose();
    shieldHaloMat.dispose();
  };

  return {
    root,
    leftFlame,
    rightFlame,
    shieldDome,
    shieldHalo,
    muzzleLeft,
    muzzleRight,
    dispose,
  };
}

/**
 * Builds composite alien enemy spacecraft facing +Z (toward the player).
 */
export function buildEnemyShip(type: EnemyType, assets: SharedGameAssets): {
  root: THREE.Group;
  dispose: () => void;
} {
  const disposables: THREE.BufferGeometry[] = [];
  const track = <T extends THREE.BufferGeometry>(g: T): T => {
    disposables.push(g);
    return g;
  };
  const localMats: THREE.Material[] = [];
  const trackMat = <T extends THREE.Material>(m: T): T => {
    localMats.push(m);
    return m;
  };

  const root = new THREE.Group();

  if (type === 'scout') {
    // Sleek crimson crescent alien dart
    const bodyShape = new THREE.Shape();
    bodyShape.moveTo(0, 1.45);
    bodyShape.lineTo(0.45, 0.25);
    bodyShape.lineTo(1.55, 0.95);
    bodyShape.lineTo(1.2, -0.35);
    bodyShape.lineTo(0.4, -0.95);
    bodyShape.lineTo(-0.4, -0.95);
    bodyShape.lineTo(-1.2, -0.35);
    bodyShape.lineTo(-1.55, 0.95);
    bodyShape.lineTo(-0.45, 0.25);
    bodyShape.closePath();

    const bodyGeo = track(
      new THREE.ExtrudeGeometry(bodyShape, {
        depth: 0.26,
        bevelEnabled: true,
        bevelThickness: 0.08,
        bevelSize: 0.06,
        bevelSegments: 2,
      }),
    );
    bodyGeo.center();
    bodyGeo.rotateX(Math.PI / 2);
    const body = new THREE.Mesh(bodyGeo, assets.enemyScoutHull);
    root.add(body);

    const coreGeo = track(new THREE.OctahedronGeometry(0.32, 0));
    const core = new THREE.Mesh(coreGeo, assets.enemyCoreCrimson);
    core.position.set(0, 0.14, 0.35);
    core.scale.set(1.1, 0.75, 1.35);
    root.add(core);

    const finGeo = track(new THREE.BoxGeometry(0.08, 0.65, 1.05));
    const leftFin = new THREE.Mesh(finGeo, assets.enemyArmorDark);
    leftFin.position.set(-0.68, 0.18, -0.2);
    leftFin.rotation.z = 0.45;
    root.add(leftFin);
    const rightFin = new THREE.Mesh(finGeo, assets.enemyArmorDark);
    rightFin.position.set(0.68, 0.18, -0.2);
    rightFin.rotation.z = -0.45;
    root.add(rightFin);

    const spriteMat = trackMat(
      new THREE.SpriteMaterial({
        map: assets.glowMagentaTex,
        color: 0xff3b6b,
        transparent: true,
        opacity: 0.72,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        toneMapped: false,
      }),
    );
    const eyeGlow = new THREE.Sprite(spriteMat);
    eyeGlow.position.set(0, 0.14, 0.52);
    eyeGlow.scale.set(1.4, 1.4, 1);
    root.add(eyeGlow);
  } else if (type === 'fighter') {
    // Heavy obsidian/violet twin-blade alien raider
    const coreGeo = track(new THREE.CylinderGeometry(0.42, 0.72, 2.25, 6));
    coreGeo.rotateX(Math.PI / 2);
    const coreBody = new THREE.Mesh(coreGeo, assets.enemyFighterHull);
    root.add(coreBody);

    const wingShape = new THREE.Shape();
    wingShape.moveTo(0.4, 0.65);
    wingShape.lineTo(2.4, 0.15);
    wingShape.lineTo(2.65, 1.25);
    wingShape.lineTo(1.75, 0.95);
    wingShape.lineTo(0.6, -0.85);
    wingShape.closePath();

    const wingGeo = track(
      new THREE.ExtrudeGeometry(wingShape, {
        depth: 0.16,
        bevelEnabled: true,
        bevelThickness: 0.04,
        bevelSize: 0.04,
        bevelSegments: 2,
      }),
    );
    wingGeo.rotateX(Math.PI / 2);

    const rw = new THREE.Mesh(wingGeo, assets.enemyFighterHull);
    rw.position.set(0, 0.06, -0.1);
    root.add(rw);
    const lw = new THREE.Mesh(wingGeo, assets.enemyFighterHull);
    lw.scale.x = -1;
    lw.position.set(0, 0.06, -0.1);
    root.add(lw);

    const podGeo = track(new THREE.CylinderGeometry(0.18, 0.22, 1.35, 8));
    podGeo.rotateX(Math.PI / 2);
    const lPod = new THREE.Mesh(podGeo, assets.enemyArmorDark);
    lPod.position.set(-1.35, -0.18, 0.4);
    root.add(lPod);
    const rPod = new THREE.Mesh(podGeo, assets.enemyArmorDark);
    rPod.position.set(1.35, -0.18, 0.4);
    root.add(rPod);

    const reactorGeo = track(new THREE.SphereGeometry(0.36, 12, 10));
    const reactor = new THREE.Mesh(reactorGeo, assets.enemyCoreViolet);
    reactor.position.set(0, 0.15, 0.95);
    reactor.scale.set(1.15, 0.72, 0.75);
    root.add(reactor);

    const haloGeo = track(new THREE.TorusGeometry(0.62, 0.055, 8, 20));
    const halo = new THREE.Mesh(haloGeo, assets.enemyCoreViolet);
    halo.position.set(0, 0, -1.0);
    root.add(halo);

    const spriteMat = trackMat(
      new THREE.SpriteMaterial({
        map: assets.glowMagentaTex,
        transparent: true,
        opacity: 0.72,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        toneMapped: false,
      }),
    );
    const glow = new THREE.Sprite(spriteMat);
    glow.position.set(0, 0.15, 1.05);
    glow.scale.set(1.9, 1.9, 1);
    root.add(glow);
  } else {
    // Heavy alien dreadnought corvette
    const mainGeo = track(new THREE.BoxGeometry(2.6, 1.05, 3.2));
    const mainHull = new THREE.Mesh(mainGeo, assets.enemyHeavyHull);
    root.add(mainHull);

    // Armored forward mandibles
    const mandibleShape = new THREE.Shape();
    mandibleShape.moveTo(0, 0);
    mandibleShape.lineTo(0.85, 0.35);
    mandibleShape.lineTo(0.65, 2.25);
    mandibleShape.lineTo(0.15, 1.95);
    mandibleShape.closePath();

    const mandibleGeo = track(
      new THREE.ExtrudeGeometry(mandibleShape, {
        depth: 0.55,
        bevelEnabled: true,
        bevelThickness: 0.08,
        bevelSize: 0.06,
        bevelSegments: 2,
      }),
    );
    mandibleGeo.rotateX(Math.PI / 2);

    const rightMandible = new THREE.Mesh(mandibleGeo, assets.enemyHeavyHull);
    rightMandible.position.set(1.05, 0.28, 0.35);
    root.add(rightMandible);
    const leftMandible = new THREE.Mesh(mandibleGeo, assets.enemyHeavyHull);
    leftMandible.scale.x = -1;
    leftMandible.position.set(-1.05, 0.28, 0.35);
    root.add(leftMandible);

    // Upper command bridge
    const bridgeGeo = track(new THREE.BoxGeometry(1.5, 0.65, 1.65));
    const bridge = new THREE.Mesh(bridgeGeo, assets.enemyArmorDark);
    bridge.position.set(0, 0.78, -0.35);
    root.add(bridge);

    // Broad wing sponsons
    const sponsonGeo = track(new THREE.BoxGeometry(1.4, 0.45, 2.0));
    const lSpon = new THREE.Mesh(sponsonGeo, assets.enemyArmorDark);
    lSpon.position.set(-1.95, 0, -0.2);
    root.add(lSpon);
    const rSpon = new THREE.Mesh(sponsonGeo, assets.enemyArmorDark);
    rSpon.position.set(1.95, 0, -0.2);
    root.add(rSpon);

    // Glowing plasma cannon core & vents
    const coreGeo = track(new THREE.OctahedronGeometry(0.62, 1));
    const core = new THREE.Mesh(coreGeo, assets.enemyCoreAmber);
    core.position.set(0, 0, 1.48);
    root.add(core);

    const ventGeo = track(new THREE.BoxGeometry(0.24, 0.14, 1.4));
    for (const sx of [-1.85, -1.25, 1.25, 1.85]) {
      const vent = new THREE.Mesh(ventGeo, assets.enemyCoreAmber);
      vent.position.set(sx, 0.26, 0.2);
      root.add(vent);
    }

    const ringGeo = track(new THREE.TorusGeometry(1.15, 0.06, 8, 28));
    const ring = new THREE.Mesh(ringGeo, assets.enemyCoreAmber);
    ring.position.set(0, 0, 1.2);
    root.add(ring);

    const spriteMat = trackMat(
      new THREE.SpriteMaterial({
        map: assets.glowAmberTex,
        transparent: true,
        opacity: 0.78,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        toneMapped: false,
      }),
    );
    const coreGlow = new THREE.Sprite(spriteMat);
    coreGlow.position.set(0, 0, 1.65);
    coreGlow.scale.set(2.9, 2.9, 1);
    root.add(coreGlow);
  }

  return {
    root,
    dispose: () => {
      disposables.forEach((g) => g.dispose());
      localMats.forEach((m) => m.dispose());
    },
  };
}

/**
 * Builds rotating luminous tech power-up beacons.
 */
export function buildPowerUpMesh(type: PowerUpType, assets: SharedGameAssets): {
  root: THREE.Group;
  inner: THREE.Group;
  dispose: () => void;
} {
  const disposables: THREE.BufferGeometry[] = [];
  const localMats: THREE.Material[] = [];
  const track = <T extends THREE.BufferGeometry>(g: T): T => {
    disposables.push(g);
    return g;
  };
  const trackMat = <T extends THREE.Material>(m: T): T => {
    localMats.push(m);
    return m;
  };

  const colorHex = type === 'shield' ? 0x22d3ee : type === 'rapidfire' ? 0xf59e0b : 0x10b981;
  const glowTex =
    type === 'shield'
      ? assets.glowCyanTex
      : type === 'rapidfire'
      ? assets.glowAmberTex
      : assets.glowEmeraldTex;

  const root = new THREE.Group();
  const inner = new THREE.Group();
  root.add(inner);

  const ringMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: colorHex,
      toneMapped: false,
    }),
  );
  const coreMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: colorHex,
      emissive: colorHex,
      emissiveIntensity: 1.5,
      roughness: 0.2,
      metalness: 0.85,
      toneMapped: false,
    }),
  );

  // Outer gyroscope ring
  const ringGeo = track(new THREE.TorusGeometry(0.92, 0.085, 8, 28));
  const ring = new THREE.Mesh(ringGeo, ringMat);
  inner.add(ring);

  const ring2Geo = track(new THREE.TorusGeometry(0.72, 0.055, 8, 24));
  const ring2 = new THREE.Mesh(ring2Geo, ringMat);
  ring2.rotation.x = Math.PI / 2;
  inner.add(ring2);

  if (type === 'life') {
    // 3D medical/repair plus emblem
    const barGeo1 = track(new THREE.BoxGeometry(0.28, 0.9, 0.24));
    const barGeo2 = track(new THREE.BoxGeometry(0.9, 0.28, 0.24));
    inner.add(new THREE.Mesh(barGeo1, coreMat));
    inner.add(new THREE.Mesh(barGeo2, coreMat));
  } else if (type === 'rapidfire') {
    // Twin energy bolts
    const boltGeo = track(new THREE.ConeGeometry(0.28, 0.85, 4));
    const b1 = new THREE.Mesh(boltGeo, coreMat);
    b1.position.set(-0.26, 0, 0);
    const b2 = new THREE.Mesh(boltGeo, coreMat);
    b2.position.set(0.26, 0, 0);
    inner.add(b1);
    inner.add(b2);
  } else {
    // Faceted shield crystal
    const crystalGeo = track(new THREE.OctahedronGeometry(0.54, 0));
    inner.add(new THREE.Mesh(crystalGeo, coreMat));
  }

  const spriteMat = trackMat(
    new THREE.SpriteMaterial({
      map: glowTex,
      transparent: true,
      opacity: 0.85,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      toneMapped: false,
    }),
  );
  const glow = new THREE.Sprite(spriteMat);
  glow.scale.set(3.1, 3.1, 1);
  root.add(glow);

  return {
    root,
    inner,
    dispose: () => {
      disposables.forEach((g) => g.dispose());
      localMats.forEach((m) => m.dispose());
    },
  };
}
