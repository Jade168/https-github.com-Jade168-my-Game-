import * as THREE from 'three';

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export interface ProceduralTextureSet {
  terrainAlbedo: THREE.CanvasTexture;
  terrainBump: THREE.CanvasTexture;
  stoneAlbedo: THREE.CanvasTexture;
  stoneBump: THREE.CanvasTexture;
  woodAlbedo: THREE.CanvasTexture;
  roofAlbedo: THREE.CanvasTexture;
  contactShadow: THREE.CanvasTexture;
  glowSprite: THREE.CanvasTexture;
  dispose: () => void;
}

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;
  return [c, ctx];
}

function configureTex(
  canvas: HTMLCanvasElement,
  {
    repeatX = 1,
    repeatY = 1,
    isColor = true,
    maxAniso = 4,
    wrap = THREE.RepeatWrapping,
  }: {
    repeatX?: number;
    repeatY?: number;
    isColor?: boolean;
    maxAniso?: number;
    wrap?: THREE.Wrapping;
  }
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = wrap;
  tex.wrapT = wrap;
  tex.repeat.set(repeatX, repeatY);
  tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.anisotropy = Math.min(maxAniso, 8);
  tex.needsUpdate = true;
  return tex;
}

export function createProceduralTextures(renderer: THREE.WebGLRenderer): ProceduralTextureSet {
  const maxAniso = renderer.capabilities.getMaxAnisotropy();

  // 1. Painterly Terrain Grain (neutral luminance so vertex colors drive biome tint cleanly)
  const [tAlbC, tAlb] = makeCanvas(512, 512);
  const rng1 = mulberry32(42);
  tAlb.fillStyle = '#dcdcdc';
  tAlb.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 6500; i++) {
    const x = rng1() * 512;
    const y = rng1() * 512;
    const r = 3 + rng1() * 14;
    const lum = 204 + Math.floor(rng1() * 44);
    tAlb.fillStyle = `rgba(${lum},${lum},${lum - 3},0.16)`;
    tAlb.beginPath();
    tAlb.ellipse(x, y, r * 1.4, r * 0.6, rng1() * Math.PI, 0, Math.PI * 2);
    tAlb.fill();
  }
  // Fine grass-stroke highlights
  for (let i = 0; i < 3200; i++) {
    const x = rng1() * 512;
    const y = rng1() * 512;
    const len = 4 + rng1() * 8;
    const ang = -Math.PI * 0.5 + (rng1() - 0.5) * 0.8;
    tAlb.strokeStyle = rng1() > 0.45 ? 'rgba(255,255,248,0.18)' : 'rgba(130,130,120,0.16)';
    tAlb.lineWidth = 1.2;
    tAlb.beginPath();
    tAlb.moveTo(x, y);
    tAlb.lineTo(x + Math.cos(ang) * len, y + Math.sin(ang) * len);
    tAlb.stroke();
  }
  const terrainAlbedo = configureTex(tAlbC, { repeatX: 7, repeatY: 7, isColor: true, maxAniso });

  // Terrain micro-bump
  const [tBumpC, tBump] = makeCanvas(256, 256);
  const rngB = mulberry32(99);
  tBump.fillStyle = '#808080';
  tBump.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 3400; i++) {
    const x = rngB() * 256;
    const y = rngB() * 256;
    const v = 90 + Math.floor(rngB() * 110);
    tBump.fillStyle = `rgba(${v},${v},${v},0.28)`;
    tBump.beginPath();
    tBump.arc(x, y, 1.5 + rngB() * 5.5, 0, Math.PI * 2);
    tBump.fill();
  }
  const terrainBump = configureTex(tBumpC, { repeatX: 10, repeatY: 10, isColor: false, maxAniso });

  // 2. Hand-carved Stone Masonry (for sanctuary dais, steps, bridges, walls)
  const [stC, st] = makeCanvas(256, 256);
  const rngS = mulberry32(137);
  st.fillStyle = '#9e978e';
  st.fillRect(0, 0, 256, 256);
  const rows = 8;
  const rowH = 256 / rows;
  for (let r = 0; r < rows; r++) {
    const offset = r % 2 === 0 ? 0 : 28;
    let x = -offset;
    while (x < 256) {
      const w = 42 + rngS() * 34;
      const shade = 198 + Math.floor((rngS() - 0.5) * 34);
      const warm = Math.floor(rngS() * 10);
      st.fillStyle = `rgb(${shade + warm},${shade + 2},${shade - 6})`;
      st.fillRect(x + 2, r * rowH + 2, w - 4, rowH - 4);
      st.strokeStyle = 'rgba(72,66,58,0.35)';
      st.lineWidth = 2;
      st.strokeRect(x + 2, r * rowH + 2, w - 4, rowH - 4);
      x += w;
    }
  }
  const stoneAlbedo = configureTex(stC, { repeatX: 2, repeatY: 2, isColor: true, maxAniso });

  const [sbC, sb] = makeCanvas(256, 256);
  sb.fillStyle = '#505050';
  sb.fillRect(0, 0, 256, 256);
  for (let r = 0; r < rows; r++) {
    const offset = r % 2 === 0 ? 0 : 28;
    let x = -offset;
    while (x < 256) {
      const w = 42 + ((r * 17 + x * 3) % 30);
      sb.fillStyle = '#c8c8c8';
      sb.fillRect(x + 3, r * rowH + 3, w - 6, rowH - 6);
      x += w;
    }
  }
  const stoneBump = configureTex(sbC, { repeatX: 2, repeatY: 2, isColor: false, maxAniso });

  // 3. Warm Timber Planks
  const [wC, wCtx] = makeCanvas(256, 256);
  const rngW = mulberry32(256);
  wCtx.fillStyle = '#8b623f';
  wCtx.fillRect(0, 0, 256, 256);
  for (let y = 0; y < 256; y += 32) {
    const tone = (rngW() - 0.5) * 20;
    wCtx.fillStyle = `rgb(${152 + tone},${108 + tone * 0.8},${68 + tone * 0.6})`;
    wCtx.fillRect(0, y + 1, 256, 30);
    for (let g = 0; g < 18; g++) {
      wCtx.strokeStyle = `rgba(60,36,16,${0.08 + rngW() * 0.14})`;
      wCtx.beginPath();
      const gy = y + 3 + rngW() * 26;
      wCtx.moveTo(0, gy);
      wCtx.bezierCurveTo(85, gy + (rngW() - 0.5) * 4, 170, gy + (rngW() - 0.5) * 4, 256, gy);
      wCtx.stroke();
    }
    wCtx.fillStyle = 'rgba(42,26,14,0.4)';
    wCtx.fillRect(0, y, 256, 1.5);
  }
  const woodAlbedo = configureTex(wC, { repeatX: 1, repeatY: 1, isColor: true, maxAniso });

  // 4. Stylized Roof Shingles (neutral tint multiplied by biome roofColor)
  const [rC, rCtx] = makeCanvas(256, 256);
  const rngR = mulberry32(312);
  rCtx.fillStyle = '#b4b4b4';
  rCtx.fillRect(0, 0, 256, 256);
  const tileH = 26;
  for (let row = 0; row < 11; row++) {
    const shift = row % 2 === 0 ? 0 : 16;
    for (let x = -shift; x < 280; x += 32) {
      const l = 192 + Math.floor((rngR() - 0.5) * 46);
      rCtx.fillStyle = `rgb(${l},${l},${l})`;
      rCtx.beginPath();
      rCtx.roundRect(x + 1, row * tileH - 2, 30, tileH + 2, [0, 0, 10, 10]);
      rCtx.fill();
      rCtx.strokeStyle = 'rgba(55,50,48,0.45)';
      rCtx.lineWidth = 2;
      rCtx.stroke();
    }
  }
  const roofAlbedo = configureTex(rC, { repeatX: 2, repeatY: 2, isColor: true, maxAniso });

  // 5. Soft Radial Contact Shadow Decal
  const [csC, cs] = makeCanvas(128, 128);
  const csGrad = cs.createRadialGradient(64, 64, 8, 64, 64, 62);
  csGrad.addColorStop(0, 'rgba(18, 22, 32, 0.55)');
  csGrad.addColorStop(0.55, 'rgba(18, 22, 32, 0.24)');
  csGrad.addColorStop(1, 'rgba(18, 22, 32, 0.0)');
  cs.fillStyle = csGrad;
  cs.fillRect(0, 0, 128, 128);
  const contactShadow = configureTex(csC, {
    repeatX: 1,
    repeatY: 1,
    isColor: true,
    maxAniso: 1,
    wrap: THREE.ClampToEdgeWrapping,
  });

  // 6. Soft Glow Sprite for particles/fireflies/muzzle sparks
  const [glC, gl] = makeCanvas(64, 64);
  const glGrad = gl.createRadialGradient(32, 32, 1, 32, 32, 31);
  glGrad.addColorStop(0, 'rgba(255,255,255,1.0)');
  glGrad.addColorStop(0.32, 'rgba(255,248,225,0.75)');
  glGrad.addColorStop(0.7, 'rgba(255,230,190,0.18)');
  glGrad.addColorStop(1, 'rgba(255,230,190,0.0)');
  gl.fillStyle = glGrad;
  gl.fillRect(0, 0, 64, 64);
  const glowSprite = configureTex(glC, {
    repeatX: 1,
    repeatY: 1,
    isColor: true,
    maxAniso: 1,
    wrap: THREE.ClampToEdgeWrapping,
  });

  return {
    terrainAlbedo,
    terrainBump,
    stoneAlbedo,
    stoneBump,
    woodAlbedo,
    roofAlbedo,
    contactShadow,
    glowSprite,
    dispose() {
      terrainAlbedo.dispose();
      terrainBump.dispose();
      stoneAlbedo.dispose();
      stoneBump.dispose();
      woodAlbedo.dispose();
      roofAlbedo.dispose();
      contactShadow.dispose();
      glowSprite.dispose();
    },
  };
}
