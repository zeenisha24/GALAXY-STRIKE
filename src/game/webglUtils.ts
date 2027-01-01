import * as THREE from 'three';

let cachedSoftwareGl: boolean | null = null;

/**
 * Detects software WebGL renderers (SwiftShader, llvmpipe, softpipe, WARP)
 * from the GPU renderer string (never user agent).
 */
export function detectSoftwareWebGL(): boolean {
  if (cachedSoftwareGl !== null) return cachedSoftwareGl;
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2') || canvas.getContext('webgl');
    if (!gl) {
      cachedSoftwareGl = true;
      return true;
    }
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) || '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    cachedSoftwareGl = /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    cachedSoftwareGl = false;
  }
  return cachedSoftwareGl;
}

function seededRand(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

export function createGlowTexture(innerHex = '#ffffff', midHex = '#66ccff', size = 128): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const half = size / 2;
  const grad = ctx.createRadialGradient(half, half, 0, half, half, half);
  grad.addColorStop(0.0, innerHex);
  grad.addColorStop(0.18, midHex);
  grad.addColorStop(0.45, 'rgba(60, 120, 255, 0.22)');
  grad.addColorStop(1.0, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export function createStarTexture(size = 64): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const half = size / 2;
  const grad = ctx.createRadialGradient(half, half, 0, half, half, half);
  grad.addColorStop(0.0, 'rgba(255,255,255,1)');
  grad.addColorStop(0.2, 'rgba(235,245,255,0.9)');
  grad.addColorStop(0.5, 'rgba(180,210,255,0.22)');
  grad.addColorStop(1.0, 'rgba(0,0,0,0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export interface HullTextureSet {
  map: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
}

export function createHullTextures(
  baseColor: string,
  panelColor: string,
  stripeColor: string,
  seed: number,
  maxAnisotropy = 4,
): HullTextureSet {
  const size = 512;
  const rand = seededRand(seed);

  // Albedo map
  const cMap = document.createElement('canvas');
  cMap.width = size;
  cMap.height = size;
  const ctx = cMap.getContext('2d')!;

  ctx.fillStyle = baseColor;
  ctx.fillRect(0, 0, size, size);

  // Subtle metallic panel rectangles
  for (let i = 0; i < 42; i++) {
    const x = Math.floor(rand() * 8) * 64;
    const y = Math.floor(rand() * 8) * 64;
    const w = (1 + Math.floor(rand() * 3)) * 64;
    const h = (1 + Math.floor(rand() * 2)) * 64;
    ctx.fillStyle = panelColor;
    ctx.globalAlpha = 0.25 + rand() * 0.35;
    ctx.fillRect(x, y, w, h);
  }
  ctx.globalAlpha = 1;

  // Fine seam lines
  ctx.strokeStyle = 'rgba(10, 14, 24, 0.55)';
  ctx.lineWidth = 2;
  for (let g = 0; g <= size; g += 64) {
    ctx.beginPath();
    ctx.moveTo(g, 0);
    ctx.lineTo(g, size);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(0, g);
    ctx.lineTo(size, g);
    ctx.stroke();
  }

  // Accent racing stripe
  ctx.fillStyle = stripeColor;
  ctx.globalAlpha = 0.72;
  ctx.fillRect(0, size * 0.42, size, 18);
  ctx.globalAlpha = 0.35;
  ctx.fillRect(0, size * 0.42 + 24, size, 6);
  ctx.globalAlpha = 1;

  // Subtle rivet dots
  ctx.fillStyle = 'rgba(255,255,255,0.22)';
  for (let gx = 8; gx < size; gx += 64) {
    for (let gy = 8; gy < size; gy += 64) {
      ctx.fillRect(gx, gy, 3, 3);
      ctx.fillRect(gx + 46, gy, 3, 3);
      ctx.fillRect(gx, gy + 46, 3, 3);
      ctx.fillRect(gx + 46, gy + 46, 3, 3);
    }
  }

  // Roughness map (linear)
  const cRough = document.createElement('canvas');
  cRough.width = size;
  cRough.height = size;
  const rCtx = cRough.getContext('2d')!;
  rCtx.fillStyle = 'rgb(95,95,95)';
  rCtx.fillRect(0, 0, size, size);
  for (let i = 0; i < 40; i++) {
    const shade = 70 + Math.floor(rand() * 80);
    rCtx.fillStyle = `rgb(${shade},${shade},${shade})`;
    rCtx.fillRect(Math.floor(rand() * 8) * 64, Math.floor(rand() * 8) * 64, 128, 64);
  }
  // Brushed streaks
  rCtx.strokeStyle = 'rgba(130,130,130,0.35)';
  rCtx.lineWidth = 1;
  for (let y = 0; y < size; y += 3) {
    rCtx.beginPath();
    rCtx.moveTo(0, y);
    rCtx.lineTo(size, y);
    rCtx.stroke();
  }

  // Bump map (linear)
  const cBump = document.createElement('canvas');
  cBump.width = size;
  cBump.height = size;
  const bCtx = cBump.getContext('2d')!;
  bCtx.fillStyle = 'rgb(180,180,180)';
  bCtx.fillRect(0, 0, size, size);
  bCtx.strokeStyle = 'rgb(40,40,40)';
  bCtx.lineWidth = 3;
  for (let g = 0; g <= size; g += 64) {
    bCtx.beginPath();
    bCtx.moveTo(g, 0);
    bCtx.lineTo(g, size);
    bCtx.stroke();
    bCtx.beginPath();
    bCtx.moveTo(0, g);
    bCtx.lineTo(size, g);
    bCtx.stroke();
  }

  const map = new THREE.CanvasTexture(cMap);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.anisotropy = maxAnisotropy;

  const roughnessMap = new THREE.CanvasTexture(cRough);
  roughnessMap.wrapS = roughnessMap.wrapT = THREE.RepeatWrapping;
  roughnessMap.anisotropy = maxAnisotropy;

  const bumpMap = new THREE.CanvasTexture(cBump);
  bumpMap.wrapS = bumpMap.wrapT = THREE.RepeatWrapping;
  bumpMap.anisotropy = maxAnisotropy;

  return { map, roughnessMap, bumpMap };
}

export interface AsteroidTextureSet {
  map: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
}

export function createAsteroidTextures(maxAnisotropy = 4): AsteroidTextureSet {
  const size = 256;
  const rand = seededRand(90210);

  const cMap = document.createElement('canvas');
  cMap.width = size;
  cMap.height = size;
  const ctx = cMap.getContext('2d')!;

  ctx.fillStyle = '#4a4756';
  ctx.fillRect(0, 0, size, size);

  const cBump = document.createElement('canvas');
  cBump.width = size;
  cBump.height = size;
  const bCtx = cBump.getContext('2d')!;
  bCtx.fillStyle = '#909090';
  bCtx.fillRect(0, 0, size, size);

  // Rocky mottling patches
  for (let i = 0; i < 240; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const r = 4 + rand() * 20;
    const tone = 48 + Math.floor(rand() * 58);
    ctx.fillStyle = `rgba(${tone + 4},${tone},${tone + 12},0.35)`;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();

    const bt = 80 + Math.floor(rand() * 140);
    bCtx.fillStyle = `rgba(${bt},${bt},${bt},0.3)`;
    bCtx.beginPath();
    bCtx.arc(x, y, r * 0.9, 0, Math.PI * 2);
    bCtx.fill();
  }

  // Impact craters
  for (let i = 0; i < 28; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const r = 6 + rand() * 18;
    const cg = ctx.createRadialGradient(x, y, r * 0.2, x, y, r);
    cg.addColorStop(0, 'rgba(30, 26, 36, 0.72)');
    cg.addColorStop(0.75, 'rgba(58, 52, 70, 0.35)');
    cg.addColorStop(1, 'rgba(130, 124, 152, 0.38)');
    ctx.fillStyle = cg;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();

    const bg = bCtx.createRadialGradient(x, y, r * 0.2, x, y, r);
    bg.addColorStop(0, 'rgba(20, 20, 20, 0.85)');
    bg.addColorStop(0.8, 'rgba(110, 110, 110, 0.3)');
    bg.addColorStop(1, 'rgba(240, 240, 240, 0.65)');
    bCtx.fillStyle = bg;
    bCtx.beginPath();
    bCtx.arc(x, y, r, 0, Math.PI * 2);
    bCtx.fill();
  }

  const map = new THREE.CanvasTexture(cMap);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.anisotropy = maxAnisotropy;

  const bumpMap = new THREE.CanvasTexture(cBump);
  bumpMap.wrapS = bumpMap.wrapT = THREE.RepeatWrapping;
  bumpMap.anisotropy = maxAnisotropy;

  return { map, bumpMap };
}
