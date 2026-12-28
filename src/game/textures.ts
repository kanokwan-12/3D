import * as THREE from 'three';

export interface ProceduralTextureSet {
  asphaltEW: THREE.CanvasTexture;
  asphaltNS: THREE.CanvasTexture;
  asphaltCross: THREE.CanvasTexture;
  asphaltBump: THREE.CanvasTexture;
  permeable: THREE.CanvasTexture;
  sidewalk: THREE.CanvasTexture;
  grass: THREE.CanvasTexture;
  concreteWall: THREE.CanvasTexture;
  cautionStripe: THREE.CanvasTexture;
  contactShadow: THREE.CanvasTexture;
  waterNormalTint: THREE.CanvasTexture;
  dispose: () => void;
}

function makeCanvas(size: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;
  return [c, ctx];
}

function seededRand(seed: number): () => number {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

function drawAsphaltBase(ctx: CanvasRenderingContext2D, size: number, seed: number) {
  ctx.fillStyle = '#333b45';
  ctx.fillRect(0, 0, size, size);
  const rand = seededRand(seed);
  for (let i = 0; i < 4200; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const v = 38 + Math.floor(rand() * 34);
    ctx.fillStyle = `rgb(${v},${v + 4},${v + 9})`;
    ctx.fillRect(x, y, 2, 2);
  }
}

export function createProceduralTextures(maxAnisotropy: number): ProceduralTextureSet {
  const aniso = Math.max(1, Math.min(maxAnisotropy, 8));
  const created: THREE.Texture[] = [];

  const finalize = (canvas: HTMLCanvasElement, isColor: boolean, repeat = false): THREE.CanvasTexture => {
    const tex = new THREE.CanvasTexture(canvas);
    if (isColor) tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = aniso;
    if (repeat) {
      tex.wrapS = THREE.RepeatWrapping;
      tex.wrapT = THREE.RepeatWrapping;
    }
    tex.needsUpdate = true;
    created.push(tex);
    return tex;
  };

  // 1. Asphalt EW
  const [ewC, ewCtx] = makeCanvas(256);
  drawAsphaltBase(ewCtx, 256, 101);
  // Subtle shoulder lines
  ewCtx.fillStyle = '#cbd5e1';
  ewCtx.fillRect(0, 10, 256, 5);
  ewCtx.fillRect(0, 241, 256, 5);
  // Dashed center line
  ewCtx.fillStyle = '#facc15';
  for (let x = 8; x < 256; x += 48) {
    ewCtx.fillRect(x, 124, 28, 8);
  }
  const asphaltEW = finalize(ewC, true);

  // 2. Asphalt NS
  const [nsC, nsCtx] = makeCanvas(256);
  drawAsphaltBase(nsCtx, 256, 202);
  nsCtx.fillStyle = '#cbd5e1';
  nsCtx.fillRect(10, 0, 5, 256);
  nsCtx.fillRect(241, 0, 5, 256);
  nsCtx.fillStyle = '#facc15';
  for (let y = 8; y < 256; y += 48) {
    nsCtx.fillRect(124, y, 8, 28);
  }
  const asphaltNS = finalize(nsC, true);

  // 3. Asphalt Intersection / Crosswalk
  const [crC, crCtx] = makeCanvas(256);
  drawAsphaltBase(crCtx, 256, 303);
  crCtx.fillStyle = '#e2e8f0';
  for (let i = 28; i < 228; i += 32) {
    crCtx.fillRect(i, 6, 16, 18);
    crCtx.fillRect(i, 232, 16, 18);
    crCtx.fillRect(6, i, 18, 16);
    crCtx.fillRect(232, i, 18, 16);
  }
  const asphaltCross = finalize(crC, true);

  // 4. Asphalt Bump Map (linear)
  const [bpC, bpCtx] = makeCanvas(256);
  bpCtx.fillStyle = '#808080';
  bpCtx.fillRect(0, 0, 256, 256);
  const bRand = seededRand(404);
  for (let i = 0; i < 6500; i++) {
    const v = 90 + Math.floor(bRand() * 80);
    bpCtx.fillStyle = `rgb(${v},${v},${v})`;
    bpCtx.fillRect(bRand() * 256, bRand() * 256, 2, 2);
  }
  const asphaltBump = finalize(bpC, false, true);

  // 5. Permeable Engineering Road (porous interlocking blocks)
  const [prC, prCtx] = makeCanvas(256);
  prCtx.fillStyle = '#1f3636';
  prCtx.fillRect(0, 0, 256, 256);
  const pRand = seededRand(505);
  const cell = 16;
  for (let y = 0; y < 256; y += cell) {
    for (let x = 0; x < 256; x += cell) {
      const shade = 70 + Math.floor(pRand() * 35);
      prCtx.fillStyle = `rgb(${shade - 10}, ${shade + 22}, ${shade + 28})`;
      prCtx.fillRect(x + 2, y + 2, cell - 4, cell - 4);
      // Dark porous drainage seam dot
      prCtx.fillStyle = '#0f1f24';
      prCtx.fillRect(x + 6, y + 6, 4, 4);
    }
  }
  // Teal engineering border
  prCtx.strokeStyle = '#14b8a6';
  prCtx.lineWidth = 5;
  prCtx.strokeRect(3, 3, 250, 250);
  const permeable = finalize(prC, true);

  // 6. Sidewalk Concrete Pavers
  const [swC, swCtx] = makeCanvas(256);
  swCtx.fillStyle = '#9aa5b1';
  swCtx.fillRect(0, 0, 256, 256);
  const sRand = seededRand(606);
  for (let y = 0; y < 256; y += 64) {
    for (let x = 0; x < 256; x += 64) {
      const v = 164 + Math.floor(sRand() * 26);
      swCtx.fillStyle = `rgb(${v},${v + 2},${v + 5})`;
      swCtx.fillRect(x + 2, y + 2, 60, 60);
    }
  }
  for (let i = 0; i < 1200; i++) {
    const v = 140 + Math.floor(sRand() * 45);
    swCtx.fillStyle = `rgba(${v},${v},${v},0.35)`;
    swCtx.fillRect(sRand() * 256, sRand() * 256, 2, 2);
  }
  const sidewalk = finalize(swC, true);

  // 7. Park Grass Turf
  const [grC, grCtx] = makeCanvas(256);
  grCtx.fillStyle = '#4e7c44';
  grCtx.fillRect(0, 0, 256, 256);
  const gRand = seededRand(707);
  for (let i = 0; i < 3800; i++) {
    const r = 64 + Math.floor(gRand() * 34);
    const g = 108 + Math.floor(gRand() * 48);
    const b = 56 + Math.floor(gRand() * 28);
    grCtx.fillStyle = `rgb(${r},${g},${b})`;
    grCtx.fillRect(gRand() * 256, gRand() * 256, 3, 3);
  }
  const grass = finalize(grC, true, true);

  // 8. Concrete Embankment Wall
  const [cwC, cwCtx] = makeCanvas(256);
  cwCtx.fillStyle = '#6b7785';
  cwCtx.fillRect(0, 0, 256, 256);
  const cRand = seededRand(808);
  for (let y = 0; y < 256; y += 32) {
    cwCtx.fillStyle = 'rgba(30,41,59,0.28)';
    cwCtx.fillRect(0, y, 256, 3);
  }
  // Waterline moss near bottom
  const grad = cwCtx.createLinearGradient(0, 140, 0, 256);
  grad.addColorStop(0, 'rgba(38, 66, 52, 0)');
  grad.addColorStop(1, 'rgba(26, 52, 40, 0.72)');
  cwCtx.fillStyle = grad;
  cwCtx.fillRect(0, 140, 256, 116);
  for (let i = 0; i < 1600; i++) {
    const v = 80 + Math.floor(cRand() * 60);
    cwCtx.fillStyle = `rgba(${v},${v},${v},0.25)`;
    cwCtx.fillRect(cRand() * 256, cRand() * 256, 2, 2);
  }
  const concreteWall = finalize(cwC, true, true);

  // 9. Engineering Caution Stripe
  const [csC, csCtx] = makeCanvas(128);
  csCtx.fillStyle = '#f8fafc';
  csCtx.fillRect(0, 0, 128, 128);
  csCtx.fillStyle = '#ea580c';
  for (let i = -128; i < 256; i += 32) {
    csCtx.beginPath();
    csCtx.moveTo(i, 0);
    csCtx.lineTo(i + 16, 0);
    csCtx.lineTo(i - 112, 128);
    csCtx.lineTo(i - 128, 128);
    csCtx.closePath();
    csCtx.fill();
  }
  const cautionStripe = finalize(csC, true, true);

  // 10. Soft Radial Contact Shadow
  const [shC, shCtx] = makeCanvas(128);
  const sGrad = shCtx.createRadialGradient(64, 64, 6, 64, 64, 60);
  sGrad.addColorStop(0, 'rgba(2, 6, 23, 0.55)');
  sGrad.addColorStop(0.55, 'rgba(2, 6, 23, 0.25)');
  sGrad.addColorStop(1, 'rgba(2, 6, 23, 0)');
  shCtx.fillStyle = sGrad;
  shCtx.fillRect(0, 0, 128, 128);
  const contactShadow = finalize(shC, true);

  // 11. Subtle animated water ripple tint
  const [wtC, wtCtx] = makeCanvas(256);
  wtCtx.fillStyle = '#24668a';
  wtCtx.fillRect(0, 0, 256, 256);
  const wRand = seededRand(909);
  for (let i = 0; i < 42; i++) {
    const x = wRand() * 256;
    const y = wRand() * 256;
    const rx = 18 + wRand() * 32;
    const ry = 4 + wRand() * 8;
    wtCtx.fillStyle = i % 2 === 0 ? 'rgba(125,211,252,0.18)' : 'rgba(14,74,110,0.22)';
    wtCtx.beginPath();
    wtCtx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
    wtCtx.fill();
  }
  const waterNormalTint = finalize(wtC, true, true);

  return {
    asphaltEW,
    asphaltNS,
    asphaltCross,
    asphaltBump,
    permeable,
    sidewalk,
    grass,
    concreteWall,
    cautionStripe,
    contactShadow,
    waterNormalTint,
    dispose: () => {
      created.forEach((t) => t.dispose());
    },
  };
}
