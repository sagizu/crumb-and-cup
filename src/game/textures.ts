import * as THREE from 'three';
import type { MenuItemKind, OrderEntry, PartyKind } from './types';

function createCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Failed to create 2D context for procedural texture');
  }
  return [canvas, ctx];
}

function finalizeTexture(
  canvas: HTMLCanvasElement,
  repeatX = 1,
  repeatY = 1,
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  if (repeatX > 1 || repeatY > 1) {
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(repeatX, repeatY);
  }
  tex.needsUpdate = true;
  return tex;
}

export function createGrassTexture(): THREE.CanvasTexture {
  const [canvas, ctx] = createCanvas(512, 512);
  // Deep Leafy Corner lush emerald-moss meadow ground
  ctx.fillStyle = '#5B7C47';
  ctx.fillRect(0, 0, 512, 512);

  // Soft sunlit & shaded botanical moss mottling
  const blotches = [
    ['#6B8E52', 90, 110, 130],
    ['#4D6B3C', 340, 160, 150],
    ['#759859', 240, 360, 145],
    ['#486538', 420, 410, 120],
    ['#688A50', 70, 420, 135],
    ['#7C9E5E', 410, 60, 110],
  ] as const;

  for (const [color, x, y, r] of blotches) {
    const grad = ctx.createRadialGradient(x, y, 8, x, y, r);
    grad.addColorStop(0, color);
    grad.addColorStop(1, 'rgba(91, 124, 71, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  // Rich painted meadow blade strokes
  ctx.lineCap = 'round';
  for (let i = 0; i < 560; i += 1) {
    const x = (i * 97) % 512;
    const y = (i * 193) % 512;
    ctx.strokeStyle =
      i % 3 === 0 ? 'rgba(54, 78, 42, 0.42)' : 'rgba(136, 174, 98, 0.36)';
    ctx.lineWidth = 1.7;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + ((i % 5) - 2) * 1.4, y - 6 - (i % 5));
    ctx.stroke();
  }

  return finalizeTexture(canvas, 5, 4);
}

/** Leafy Corner slate-grey cobblestone pavers with subtle tonal & moss variation */
export function createSlatePaverTexture(): THREE.CanvasTexture {
  const [canvas, ctx] = createCanvas(512, 512);
  // Deep mossy-charcoal mortar bed
  ctx.fillStyle = '#383F3E';
  ctx.fillRect(0, 0, 512, 512);

  const rows = 8;
  const cols = 6;
  const rowH = 512 / rows;
  const colW = 512 / cols;
  const tones = ['#5C6568', '#515A5D', '#666F70', '#4A5255', '#626A68', '#565F61'];

  for (let r = 0; r < rows; r += 1) {
    const offset = r % 2 === 0 ? 0 : colW * 0.5;
    for (let c = -1; c <= cols; c += 1) {
      const x = c * colW + offset + 3;
      const y = r * rowH + 3;
      const w = colW - 6;
      const h = rowH - 6;
      ctx.fillStyle = tones[(r * 7 + c * 3 + 12) % tones.length];
      ctx.beginPath();
      ctx.roundRect(x, y, w, h, 7);
      ctx.fill();

      // Top-left sunlit bevel highlight on each stone
      ctx.strokeStyle = 'rgba(220, 232, 228, 0.14)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(x + 2, y + 2, w - 4, h - 4, 5);
      ctx.stroke();

      // Subtle mineral speckling
      ctx.fillStyle = 'rgba(28, 34, 34, 0.14)';
      ctx.beginPath();
      ctx.arc(x + w * 0.35, y + h * 0.55, 3 + ((r + c) % 3), 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Subtle green moss tufts tucked into select mortar seams
  for (let i = 0; i < 42; i += 1) {
    const mx = (i * 113) % 512;
    const my = Math.floor(((i * 71) % 512) / rowH) * rowH;
    ctx.fillStyle = 'rgba(92, 128, 72, 0.34)';
    ctx.beginPath();
    ctx.ellipse(mx, my, 8 + (i % 6), 3, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  return finalizeTexture(canvas, 4, 2);
}

/** Grayscale bump map matching slate cobblestone joints */
export function createSlatePaverBumpTexture(): THREE.CanvasTexture {
  const [canvas, ctx] = createCanvas(512, 512);
  ctx.fillStyle = '#303030';
  ctx.fillRect(0, 0, 512, 512);

  const rows = 8;
  const cols = 6;
  const rowH = 512 / rows;
  const colW = 512 / cols;

  for (let r = 0; r < rows; r += 1) {
    const offset = r % 2 === 0 ? 0 : colW * 0.5;
    for (let c = -1; c <= cols; c += 1) {
      const x = c * colW + offset + 3;
      const y = r * rowH + 3;
      ctx.fillStyle = (r + c) % 2 === 0 ? '#D4D4D4' : '#C2C2C2';
      ctx.beginPath();
      ctx.roundRect(x, y, colW - 6, rowH - 6, 7);
      ctx.fill();
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(4, 2);
  tex.needsUpdate = true;
  return tex;
}

/** Leafy Corner iconic muted botanical sage-green plastered wall with subtle fern/pine mural */
export function createSagePlasterTexture(): THREE.CanvasTexture {
  const [canvas, ctx] = createCanvas(512, 256);
  const bg = ctx.createLinearGradient(0, 0, 0, 256);
  bg.addColorStop(0, '#5E7866');
  bg.addColorStop(0.55, '#556F5D');
  bg.addColorStop(1, '#496152');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 512, 256);

  // Soft mottled hand-painted plaster warmth
  for (let i = 0; i < 160; i += 1) {
    const x = (i * 89) % 512;
    const y = (i * 53) % 256;
    ctx.fillStyle =
      i % 2 === 0 ? 'rgba(218, 232, 212, 0.045)' : 'rgba(30, 44, 36, 0.055)';
    ctx.beginPath();
    ctx.arc(x, y, 10 + (i % 24), 0, Math.PI * 2);
    ctx.fill();
  }

  // Subtle decorative dark-botanical leaf sprig silhouettes (Leafy Corner accent!)
  ctx.strokeStyle = 'rgba(42, 62, 50, 0.28)';
  ctx.fillStyle = 'rgba(42, 62, 50, 0.22)';
  ctx.lineWidth = 3;
  for (const bx of [110, 390]) {
    ctx.beginPath();
    ctx.moveTo(bx, 230);
    ctx.quadraticCurveTo(bx - 12, 140, bx + 6, 68);
    ctx.stroke();
    for (let k = 0; k < 5; k += 1) {
      const ly = 200 - k * 28;
      const side = k % 2 === 0 ? -1 : 1;
      ctx.beginPath();
      ctx.ellipse(bx + side * 18, ly, 16, 7, side * -0.45, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  return finalizeTexture(canvas, 1, 1);
}

/** Rich rustic honey-walnut floorboards with distinct painted seams (Leafy Corner deck!) */
export function createPlankFloorTexture(): THREE.CanvasTexture {
  const [canvas, ctx] = createCanvas(512, 512);
  ctx.fillStyle = '#9C734B';
  ctx.fillRect(0, 0, 512, 512);

  const planks = 10;
  const ph = 512 / planks;
  const palette = ['#A67C52', '#956B45', '#AF855A', '#8D643E', '#A0764D'];

  for (let p = 0; p < planks; p += 1) {
    const y0 = p * ph;
    ctx.fillStyle = palette[p % palette.length];
    ctx.fillRect(0, y0 + 1, 512, ph - 2);

    // Subtle wood grain waves
    ctx.strokeStyle = 'rgba(66, 40, 20, 0.16)';
    ctx.lineWidth = 1.4;
    for (let g = 0; g < 4; g += 1) {
      const gy = y0 + 8 + g * ((ph - 16) / 3);
      ctx.beginPath();
      ctx.moveTo(0, gy);
      ctx.bezierCurveTo(170, gy + 2.5, 340, gy - 2.5, 512, gy);
      ctx.stroke();
    }

    // Staggered vertical plank end-joint
    const jx = ((p * 173 + 90) % 420) + 46;
    ctx.fillStyle = 'rgba(54, 34, 18, 0.34)';
    ctx.fillRect(jx, y0, 2, ph);

    // Horizontal dark plank groove
    ctx.fillStyle = 'rgba(48, 30, 16, 0.42)';
    ctx.fillRect(0, y0, 512, 2);
  }

  return finalizeTexture(canvas, 2, 1);
}

/** Framed Botanical Wall Art Print (Monstera or Fern illustration on warm cream cotton paper) */
export function createBotanicalPrintTexture(
  variant: 'monstera' | 'fern',
): THREE.CanvasTexture {
  const [canvas, ctx] = createCanvas(256, 320);
  ctx.fillStyle = '#F2E9D6';
  ctx.fillRect(0, 0, 256, 320);

  // Subtle cream mat border
  ctx.strokeStyle = 'rgba(92, 117, 100, 0.35)';
  ctx.lineWidth = 4;
  ctx.strokeRect(18, 18, 220, 284);

  if (variant === 'monstera') {
    ctx.strokeStyle = '#385C43';
    ctx.lineWidth = 7;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(128, 275);
    ctx.quadraticCurveTo(124, 195, 128, 118);
    ctx.stroke();

    ctx.fillStyle = '#4B7A54';
    ctx.beginPath();
    ctx.ellipse(128, 134, 62, 74, 0, 0, Math.PI * 2);
    ctx.fill();

    // Signature Monstera leaf fenestration cuts
    ctx.fillStyle = '#F2E9D6';
    for (const [lx, ly, rot] of [
      [82, 108, -0.35],
      [78, 146, -0.15],
      [174, 112, 0.35],
      [178, 150, 0.15],
    ]) {
      ctx.beginPath();
      ctx.ellipse(lx, ly, 24, 7, rot, 0, Math.PI * 2);
      ctx.fill();
    }
  } else {
    ctx.strokeStyle = '#426B4A';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(128, 272);
    ctx.quadraticCurveTo(118, 165, 134, 58);
    ctx.stroke();

    ctx.fillStyle = '#56875B';
    for (let i = 0; i < 8; i += 1) {
      const y = 236 - i * 22;
      const span = 52 - i * 4.5;
      ctx.beginPath();
      ctx.ellipse(128 - span * 0.65, y, span * 0.55, 7, -0.3, 0, Math.PI * 2);
      ctx.ellipse(128 + span * 0.65, y - 5, span * 0.55, 7, 0.3, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  return finalizeTexture(canvas, 1, 1);
}

/** Soft radial Contact Ambient Occlusion shadow texture for grounding props & characters */
export function createContactShadowTexture(): THREE.CanvasTexture {
  const [canvas, ctx] = createCanvas(128, 128);
  const grad = ctx.createRadialGradient(64, 64, 8, 64, 64, 62);
  grad.addColorStop(0, 'rgba(20, 28, 22, 0.52)');
  grad.addColorStop(0.55, 'rgba(20, 28, 22, 0.24)');
  grad.addColorStop(1, 'rgba(20, 28, 22, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);
  return finalizeTexture(canvas, 1, 1);
}

export function createGravelTexture(): THREE.CanvasTexture {
  const [canvas, ctx] = createCanvas(256, 256);
  ctx.fillStyle = '#E5D6BF';
  ctx.fillRect(0, 0, 256, 256);

  // Subtle warm sand variation
  for (let i = 0; i < 240; i += 1) {
    const x = (i * 73) % 256;
    const y = (i * 139) % 256;
    const rx = 2 + (i % 4);
    const ry = 1.5 + (i % 3);
    const palette = ['#D8C5A8', '#EFE3CE', '#CBB597', '#DFCEB4'];
    ctx.fillStyle = palette[i % palette.length];
    ctx.beginPath();
    ctx.ellipse(x, y, rx, ry, (i % 6) * 0.5, 0, Math.PI * 2);
    ctx.fill();
  }

  return finalizeTexture(canvas, 4, 2);
}

export function createWoodTexture(
  baseHex = '#C99A6B',
  grainHex = '#AD7D4F',
  planks = 6,
): THREE.CanvasTexture {
  const [canvas, ctx] = createCanvas(256, 256);
  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, 256, 256);

  const plankH = 256 / planks;

  for (let p = 0; p < planks; p += 1) {
    const y0 = p * plankH;
    // Slight per-plank tonal warmth
    ctx.fillStyle = p % 2 === 0 ? 'rgba(255, 245, 230, 0.06)' : 'rgba(72, 46, 24, 0.06)';
    ctx.fillRect(0, y0, 256, plankH);

    // Fine wood grain lines
    ctx.strokeStyle = grainHex;
    ctx.globalAlpha = 0.24;
    ctx.lineWidth = 1.2;
    for (let g = 0; g < 6; g += 1) {
      const gy = y0 + 5 + g * ((plankH - 10) / 5);
      ctx.beginPath();
      ctx.moveTo(0, gy);
      ctx.bezierCurveTo(85, gy + ((p + g) % 3 - 1) * 2.5, 170, gy - ((p + g) % 3 - 1) * 2.5, 256, gy);
      ctx.stroke();
    }

    // Subtle plank seam
    ctx.globalAlpha = 0.28;
    ctx.fillStyle = '#5E3D22';
    ctx.fillRect(0, y0, 256, 1.5);
    ctx.globalAlpha = 1;
  }

  return finalizeTexture(canvas, 1, 1);
}

/** Tactile grayscale height/bump map matching wood planks & fine grain for PBR relief */
export function createWoodBumpTexture(planks = 6): THREE.CanvasTexture {
  const [canvas, ctx] = createCanvas(256, 256);
  ctx.fillStyle = '#909090';
  ctx.fillRect(0, 0, 256, 256);
  const plankH = 256 / planks;
  for (let p = 0; p < planks; p += 1) {
    const y0 = p * plankH;
    ctx.strokeStyle = 'rgba(60, 60, 60, 0.35)';
    ctx.lineWidth = 1.2;
    for (let g = 0; g < 8; g += 1) {
      const gy = y0 + 3 + g * ((plankH - 6) / 7);
      ctx.beginPath();
      ctx.moveTo(0, gy);
      ctx.bezierCurveTo(
        85,
        gy + (((p + g) % 3) - 1) * 2.2,
        170,
        gy - (((p + g) % 3) - 1) * 2.2,
        256,
        gy,
      );
      ctx.stroke();
    }
    ctx.fillStyle = '#242424';
    ctx.fillRect(0, y0, 256, 2.5);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.needsUpdate = true;
  return tex;
}

/** Fine horizontal brushed stainless-steel micro-grain for close-up Espresso Machine & Grinder */
export function createBrushedMetalTexture(baseHex = '#D2D8DC'): THREE.CanvasTexture {
  const [canvas, ctx] = createCanvas(256, 256);
  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, 256, 256);

  for (let y = 0; y < 256; y += 1) {
    const shade = ((y * 37) % 19) - 9;
    ctx.fillStyle =
      shade > 0
        ? `rgba(255, 255, 255, ${(shade * 0.012).toFixed(3)})`
        : `rgba(40, 48, 56, ${(-shade * 0.014).toFixed(3)})`;
    ctx.fillRect(0, y, 256, 1);
  }

  for (let i = 0; i < 180; i += 1) {
    const x = (i * 53) % 256;
    const y = (i * 97) % 256;
    const w = 18 + (i % 48);
    ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.08)' : 'rgba(50,58,64,0.07)';
    ctx.fillRect(x, y, w, 1);
  }

  return finalizeTexture(canvas, 2, 2);
}

/** Subtle warm Carrara marble veining for café countertops */
export function createMarbleTexture(): THREE.CanvasTexture {
  const [canvas, ctx] = createCanvas(256, 256);
  ctx.fillStyle = '#F6EFE6';
  ctx.fillRect(0, 0, 256, 256);

  ctx.lineCap = 'round';
  for (let i = 0; i < 14; i += 1) {
    ctx.strokeStyle =
      i % 3 === 0 ? 'rgba(176, 162, 148, 0.22)' : 'rgba(202, 190, 176, 0.16)';
    ctx.lineWidth = 1.2 + (i % 3) * 0.9;
    ctx.beginPath();
    const x0 = (i * 41) % 256;
    const y0 = (i * 67) % 256;
    ctx.moveTo(x0, y0);
    ctx.bezierCurveTo(
      x0 + 45,
      y0 + ((i % 2 === 0 ? 1 : -1) * 28),
      x0 + 95,
      y0 + ((i % 2 === 0 ? -1 : 1) * 24),
      x0 + 145,
      y0 + 14,
    );
    ctx.stroke();
  }

  return finalizeTexture(canvas, 2, 1);
}

/** Artisan terracotta brick masonry texture for the close-up Stone Bakery Oven */
export function createBrickOvenTexture(): THREE.CanvasTexture {
  const [canvas, ctx] = createCanvas(256, 256);
  ctx.fillStyle = '#B89B82';
  ctx.fillRect(0, 0, 256, 256);

  const rows = 8;
  const cols = 4;
  const rh = 256 / rows;
  const cw = 256 / cols;
  const brickPalette = ['#C86B46', '#BE5F3C', '#D27750', '#B55736', '#CB6E49'];

  for (let r = 0; r < rows; r += 1) {
    const offset = r % 2 === 0 ? 0 : cw * 0.5;
    for (let c = -1; c <= cols; c += 1) {
      const x = c * cw + offset + 2.5;
      const y = r * rh + 2.5;
      ctx.fillStyle = brickPalette[(r * 5 + c + 12) % brickPalette.length];
      ctx.fillRect(x, y, cw - 5, rh - 5);
      ctx.fillStyle = 'rgba(255, 224, 192, 0.14)';
      ctx.fillRect(x, y, cw - 5, 3);
    }
  }

  return finalizeTexture(canvas, 2, 2);
}

/** Boutique vertical fluted oak slat paneling texture for modern specialty coffee counters */
export function createFlutedWoodTexture(): THREE.CanvasTexture {
  const [canvas, ctx] = createCanvas(512, 256);
  ctx.fillStyle = '#563720';
  ctx.fillRect(0, 0, 512, 256);

  const slats = 24;
  const sw = 512 / slats;
  for (let i = 0; i < slats; i += 1) {
    const x0 = i * sw;
    const grad = ctx.createLinearGradient(x0, 0, x0 + sw, 0);
    grad.addColorStop(0, '#6B462A');
    grad.addColorStop(0.18, '#BA8859');
    grad.addColorStop(0.45, '#CFA072');
    grad.addColorStop(0.78, '#AE7B4E');
    grad.addColorStop(0.92, '#6A4528');
    grad.addColorStop(1, '#3D2414');
    ctx.fillStyle = grad;
    ctx.fillRect(x0 + 1, 0, sw - 2, 256);

    // Subtle vertical wood grain streaks per slat
    ctx.fillStyle = 'rgba(72, 42, 20, 0.12)';
    for (let g = 0; g < 3; g += 1) {
      const gx = x0 + 4 + ((i * 7 + g * 5) % Math.max(4, Math.floor(sw - 6)));
      ctx.fillRect(gx, 0, 1.4, 256);
    }
  }
  return finalizeTexture(canvas, 2, 1);
}

/** Matching grayscale bump map for vertical fluted oak slats */
export function createFlutedWoodBumpTexture(): THREE.CanvasTexture {
  const [canvas, ctx] = createCanvas(512, 128);
  ctx.fillStyle = '#181818';
  ctx.fillRect(0, 0, 512, 128);

  const slats = 24;
  const sw = 512 / slats;
  for (let i = 0; i < slats; i += 1) {
    const x0 = i * sw;
    const grad = ctx.createLinearGradient(x0, 0, x0 + sw, 0);
    grad.addColorStop(0, '#141414');
    grad.addColorStop(0.22, '#CCCCCC');
    grad.addColorStop(0.5, '#FFFFFF');
    grad.addColorStop(0.78, '#C8C8C8');
    grad.addColorStop(1, '#141414');
    ctx.fillStyle = grad;
    ctx.fillRect(x0 + 1, 0, sw - 2, 128);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 1);
  tex.needsUpdate = true;
  return tex;
}

/** Rich tiger-striped golden-brown espresso crema texture */
export function createEspressoCremaTexture(): THREE.CanvasTexture {
  const [canvas, ctx] = createCanvas(256, 256);
  const grad = ctx.createRadialGradient(128, 128, 12, 128, 128, 128);
  grad.addColorStop(0, '#9B5A2E');
  grad.addColorStop(0.55, '#763E1C');
  grad.addColorStop(0.88, '#4E2610');
  grad.addColorStop(1, '#3B1B0A');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 256);

  // Authentic espresso crema tiger mottling swirls
  for (let i = 0; i < 42; i += 1) {
    const a = (i / 42) * Math.PI * 2;
    const r = 24 + (i % 5) * 18;
    ctx.fillStyle = i % 2 === 0 ? 'rgba(186, 120, 62, 0.28)' : 'rgba(62, 28, 10, 0.24)';
    ctx.beginPath();
    ctx.ellipse(
      128 + Math.cos(a) * r,
      128 + Math.sin(a) * r,
      16 + (i % 7) * 2,
      6 + (i % 4),
      a + 0.6,
      0,
      Math.PI * 2,
    );
    ctx.fill();
  }
  return finalizeTexture(canvas, 1, 1);
}

/** Velvety specialty latte art rosetta & heart poured into golden crema */
export function createLatteArtTexture(): THREE.CanvasTexture {
  const [canvas, ctx] = createCanvas(256, 256);
  const bg = ctx.createRadialGradient(128, 128, 18, 128, 128, 128);
  bg.addColorStop(0, '#C58A56');
  bg.addColorStop(0.7, '#A96B3A');
  bg.addColorStop(1, '#814C24');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 256, 256);

  // Creamy microfoam rosetta tulip leaves
  ctx.fillStyle = '#FFF9F0';
  const layers = [
    { y: 174, rx: 52, ry: 28 },
    { y: 138, rx: 44, ry: 24 },
    { y: 106, rx: 34, ry: 20 },
  ];
  for (const l of layers) {
    ctx.beginPath();
    ctx.ellipse(128, l.y, l.rx, l.ry, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#B87B49';
    ctx.beginPath();
    ctx.ellipse(128, l.y - 9, l.rx * 0.72, l.ry * 0.56, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#FFF9F0';
  }
  // Top foam heart
  ctx.beginPath();
  ctx.arc(116, 78, 16, 0, Math.PI * 2);
  ctx.arc(140, 78, 16, 0, Math.PI * 2);
  ctx.moveTo(101, 84);
  ctx.lineTo(128, 114);
  ctx.lineTo(155, 84);
  ctx.closePath();
  ctx.fill();

  // Center pull-through stem
  ctx.strokeStyle = '#FFF9F0';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(128, 72);
  ctx.lineTo(128, 198);
  ctx.stroke();

  return finalizeTexture(canvas, 1, 1);
}

/** Layered iced coffee or ceremonial iced matcha marbled milk swirl texture */
export function createIcedDrinkTexture(kind: 'latte' | 'matcha'): THREE.CanvasTexture {
  const [canvas, ctx] = createCanvas(256, 256);
  const grad = ctx.createLinearGradient(0, 0, 0, 256);
  if (kind === 'matcha') {
    grad.addColorStop(0, '#4F8F3F');
    grad.addColorStop(0.36, '#71AD57');
    grad.addColorStop(0.68, '#DDE8CF');
    grad.addColorStop(1, '#F8F4EA');
  } else {
    grad.addColorStop(0, '#5A311B');
    grad.addColorStop(0.34, '#8C5430');
    grad.addColorStop(0.66, '#D6B18D');
    grad.addColorStop(1, '#F7EFE2');
  }
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 256);

  // Soft swirling marble ribbons where espresso/matcha meets cold milk
  for (let i = 0; i < 16; i += 1) {
    ctx.strokeStyle =
      kind === 'matcha'
        ? i % 2 === 0
          ? 'rgba(82, 146, 62, 0.34)'
          : 'rgba(255, 252, 244, 0.42)'
        : i % 2 === 0
          ? 'rgba(104, 58, 30, 0.34)'
          : 'rgba(255, 248, 236, 0.42)';
    ctx.lineWidth = 8 + (i % 4) * 3;
    ctx.beginPath();
    const yBase = 76 + (i % 5) * 22;
    ctx.moveTo(0, yBase);
    ctx.bezierCurveTo(85, yBase + 28, 170, yBase - 24, 256, yBase + 8);
    ctx.stroke();
  }
  return finalizeTexture(canvas, 1, 1);
}

/** Artisan caramelized sourdough boule crust texture mapped to LatheGeometry UVs (bottom -> dome crown) */
export function createSourdoughCrustTexture(): THREE.CanvasTexture {
  const [canvas, ctx] = createCanvas(512, 512);
  // Vertical gradient matches LatheGeometry V: top of canvas (y=0) = dome crown, bottom (y=512) = hearth base
  const grad = ctx.createLinearGradient(0, 0, 0, 512);
  grad.addColorStop(0.0, '#7D3B14'); // deep caramelized mahogany crown
  grad.addColorStop(0.22, '#A45520'); // rich chestnut crust
  grad.addColorStop(0.55, '#C17635'); // warm golden-amber baked flanks
  grad.addColorStop(0.84, '#A86228'); // toasted lower crust
  grad.addColorStop(1.0, '#6A3818'); // dark hearth-baked base
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 512);

  // Subtle oven-baked blister bubbles & caramelized maillard speckling
  for (let i = 0; i < 650; i += 1) {
    const x = (i * 89) % 512;
    const y = (i * 157) % 512;
    const r = 1.5 + (i % 5);
    ctx.fillStyle =
      i % 3 === 0
        ? 'rgba(72, 30, 8, 0.24)'
        : i % 3 === 1
          ? 'rgba(224, 152, 78, 0.2)'
          : 'rgba(116, 54, 18, 0.18)';
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  // Delicate horizontal banneton proofing-basket flour rings ONLY along the upper-mid flanks (never burying the bread!)
  for (let ring = 0; ring < 5; ring += 1) {
    const ry = 135 + ring * 44;
    ctx.strokeStyle = `rgba(246, 235, 214, ${(0.24 - ring * 0.025).toFixed(3)})`;
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(0, ry);
    for (let x = 0; x <= 512; x += 32) {
      ctx.lineTo(x, ry + Math.sin(x * 0.05 + ring) * 2.5);
    }
    ctx.stroke();
  }

  return finalizeTexture(canvas, 1, 1);
}

/** Tactile blistered sourdough crust bump map */
export function createSourdoughBumpTexture(): THREE.CanvasTexture {
  const [canvas, ctx] = createCanvas(256, 256);
  ctx.fillStyle = '#808080';
  ctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 420; i += 1) {
    const x = (i * 67) % 256;
    const y = (i * 131) % 256;
    ctx.fillStyle = i % 2 === 0 ? 'rgba(220,220,220,0.3)' : 'rgba(40,40,40,0.28)';
    ctx.beginPath();
    ctx.arc(x, y, 1.8 + (i % 4), 0, Math.PI * 2);
    ctx.fill();
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.needsUpdate = true;
  return tex;
}

/** Densely packed glossy roasted Arabica coffee beans texture (true-scale beans with center clefts!) */
export function createCoffeeBeansTexture(): THREE.CanvasTexture {
  const [canvas, ctx] = createCanvas(256, 256);
  ctx.fillStyle = '#24130A';
  ctx.fillRect(0, 0, 256, 256);

  const tones = ['#3E2112', '#4D2B18', '#331A0D', '#5B341E', '#452614'];
  for (let i = 0; i < 240; i += 1) {
    const x = (i * 47 + (i % 7) * 11) % 256;
    const y = (i * 83 + (i % 5) * 13) % 256;
    const rot = ((i * 37) % 314) / 100;
    const rx = 5.5 + (i % 3) * 0.9;
    const ry = 3.8 + (i % 2) * 0.7;

    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rot);
    // Bean body
    ctx.fillStyle = tones[i % tones.length];
    ctx.beginPath();
    ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
    ctx.fill();
    // Subtle dark center cleft seam
    ctx.strokeStyle = '#1B0C05';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(-rx * 0.75, 0);
    ctx.quadraticCurveTo(0, 1.3, rx * 0.75, 0);
    ctx.stroke();
    // Warm roasted oil specular glint
    ctx.fillStyle = 'rgba(210, 155, 110, 0.22)';
    ctx.beginPath();
    ctx.ellipse(-rx * 0.2, -ry * 0.35, rx * 0.35, ry * 0.22, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  return finalizeTexture(canvas, 2, 2);
}

/** Bump map matching packed coffee beans */
export function createCoffeeBeansBumpTexture(): THREE.CanvasTexture {
  const [canvas, ctx] = createCanvas(256, 256);
  ctx.fillStyle = '#252525';
  ctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 240; i += 1) {
    const x = (i * 47 + (i % 7) * 11) % 256;
    const y = (i * 83 + (i % 5) * 13) % 256;
    const rot = ((i * 37) % 314) / 100;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rot);
    const g = ctx.createRadialGradient(0, 0, 1, 0, 0, 6);
    g.addColorStop(0, '#E8E8E8');
    g.addColorStop(1, '#303030');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.ellipse(0, 0, 6, 4, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 2);
  tex.needsUpdate = true;
  return tex;
}

/** Tightly coiled rattan / seagrass weave texture for proofing bannetons & woven mats */
export function createWovenRattanTexture(): THREE.CanvasTexture {
  const [canvas, ctx] = createCanvas(256, 256);
  ctx.fillStyle = '#C9A472';
  ctx.fillRect(0, 0, 256, 256);

  for (let y = 0; y < 256; y += 12) {
    ctx.fillStyle = y % 24 === 0 ? '#D8B685' : '#BD9461';
    ctx.fillRect(0, y, 256, 10);
    ctx.fillStyle = 'rgba(72, 46, 22, 0.35)';
    ctx.fillRect(0, y + 10, 256, 2);
    for (let x = (y % 24 === 0 ? 0 : 12); x < 256; x += 24) {
      ctx.fillStyle = 'rgba(92, 62, 32, 0.22)';
      ctx.fillRect(x, y, 2, 10);
    }
  }
  return finalizeTexture(canvas, 2, 2);
}

/** Crisp alpha-tested botanical leaf textures (Monstera splits, pinnate Fern, variegated Snake & Pothos!) */
export function createLeafTexture(
  species: 'monstera' | 'fern' | 'snake' | 'pothos',
): THREE.CanvasTexture {
  const [canvas, ctx] = createCanvas(256, 256);
  ctx.clearRect(0, 0, 256, 256);

  switch (species) {
    case 'monstera': {
      // Lush glossy dark-emerald heart silhouette with iconic fenestration splits & central vein!
      const grad = ctx.createLinearGradient(128, 240, 128, 16);
      grad.addColorStop(0, '#235232');
      grad.addColorStop(0.55, '#337044');
      grad.addColorStop(1, '#438452');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(128, 242);
      ctx.bezierCurveTo(32, 224, 14, 122, 54, 56);
      ctx.bezierCurveTo(84, 18, 114, 12, 128, 10);
      ctx.bezierCurveTo(142, 12, 172, 18, 202, 56);
      ctx.bezierCurveTo(242, 122, 224, 224, 128, 242);
      ctx.fill();

      // Cut transparent Monstera fenestration slits using destination-out!
      ctx.globalCompositeOperation = 'destination-out';
      for (const [cx, cy, rx, ry, rot] of [
        [52, 110, 42, 9, -0.32],
        [48, 152, 44, 9, -0.14],
        [62, 190, 32, 8, 0.08],
        [204, 110, 42, 9, 0.32],
        [208, 152, 44, 9, 0.14],
        [194, 190, 32, 8, -0.08],
      ]) {
        ctx.beginPath();
        ctx.ellipse(cx, cy, rx, ry, rot, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalCompositeOperation = 'source-over';

      // Pale botanical midrib & lateral veins
      ctx.strokeStyle = 'rgba(154, 206, 138, 0.52)';
      ctx.lineWidth = 4;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(128, 238);
      ctx.lineTo(128, 24);
      ctx.stroke();
      ctx.lineWidth = 2.2;
      for (const vy of [78, 132, 176]) {
        ctx.beginPath();
        ctx.moveTo(128, vy);
        ctx.lineTo(74, vy - 18);
        ctx.moveTo(128, vy);
        ctx.lineTo(182, vy - 18);
        ctx.stroke();
      }
      break;
    }

    case 'fern': {
      // Feathery pinnate Boston Fern frond with 11 opposing leaflet pairs!
      ctx.strokeStyle = '#386936';
      ctx.lineWidth = 5;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(128, 248);
      ctx.lineTo(128, 14);
      ctx.stroke();

      for (let i = 0; i < 11; i += 1) {
        const t = i / 10;
        const y = 232 - t * 204;
        const span = Math.sin(t * Math.PI * 0.92 + 0.18) * 92 + 16;
        ctx.fillStyle = i % 2 === 0 ? '#4B8544' : '#5B984E';
        // Left leaflet
        ctx.beginPath();
        ctx.ellipse(128 - span * 0.55, y, span * 0.52, 9.5 - t * 3.5, -0.28, 0, Math.PI * 2);
        ctx.fill();
        // Right leaflet
        ctx.beginPath();
        ctx.ellipse(128 + span * 0.55, y - 4, span * 0.52, 9.5 - t * 3.5, 0.28, 0, Math.PI * 2);
        ctx.fill();
      }
      break;
    }

    case 'snake': {
      // Variegated Sansevieria blade: golden-lime outer margin + dark emerald horizontal tiger bands!
      ctx.fillStyle = '#C6D46B'; // golden margin
      ctx.beginPath();
      ctx.moveTo(92, 254);
      ctx.quadraticCurveTo(72, 120, 128, 8);
      ctx.quadraticCurveTo(184, 120, 164, 254);
      ctx.closePath();
      ctx.fill();

      ctx.save();
      ctx.beginPath();
      ctx.moveTo(100, 254);
      ctx.quadraticCurveTo(84, 124, 128, 18);
      ctx.quadraticCurveTo(172, 124, 156, 254);
      ctx.closePath();
      ctx.clip();

      ctx.fillStyle = '#4B7B50';
      ctx.fillRect(72, 0, 112, 256);

      // Characteristic horizontal mottled dark-green tiger stripes
      ctx.fillStyle = '#2B5436';
      for (let y = 26; y < 250; y += 22) {
        ctx.beginPath();
        ctx.ellipse(128 + ((y % 44) - 22) * 0.3, y, 48, 7, 0.08, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
      break;
    }

    case 'pothos': {
      // Marble Queen heart-shaped trailing leaf with creamy-white variegation splashes!
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(128, 240);
      ctx.bezierCurveTo(36, 212, 28, 110, 74, 52);
      ctx.bezierCurveTo(100, 22, 120, 14, 128, 12);
      ctx.bezierCurveTo(136, 14, 156, 22, 182, 52);
      ctx.bezierCurveTo(228, 110, 220, 212, 128, 240);
      ctx.closePath();
      ctx.fillStyle = '#488446';
      ctx.fill();
      ctx.clip();

      // Creamy variegation marbling
      ctx.fillStyle = 'rgba(232, 242, 206, 0.62)';
      for (const [vx, vy, rx, ry, rot] of [
        [94, 96, 36, 16, -0.4],
        [156, 138, 42, 18, 0.35],
        [104, 174, 34, 14, -0.25],
        [144, 72, 24, 12, 0.5],
      ]) {
        ctx.beginPath();
        ctx.ellipse(vx, vy, rx, ry, rot, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.strokeStyle = 'rgba(222, 238, 194, 0.65)';
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.moveTo(128, 236);
      ctx.lineTo(128, 22);
      ctx.stroke();
      ctx.restore();
      break;
    }
  }

  return finalizeTexture(canvas, 1, 1);
}

/** Glossy salted-caramel lattice drizzle swirled across steamed microfoam for Caramel Latte */
export function createCaramelLatteArtTexture(): THREE.CanvasTexture {
  const [canvas, ctx] = createCanvas(256, 256);
  const bg = ctx.createRadialGradient(128, 128, 22, 128, 128, 126);
  bg.addColorStop(0, '#F8EFE2');
  bg.addColorStop(0.7, '#E6C8A2');
  bg.addColorStop(1, '#B37A48');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 256, 256);

  // Subtle steamed foam micro-bubbles
  ctx.fillStyle = 'rgba(255, 252, 245, 0.35)';
  for (let i = 0; i < 40; i += 1) {
    const a = (i * 2.3999) % (Math.PI * 2);
    const r = 18 + (i * 7) % 88;
    ctx.beginPath();
    ctx.arc(128 + Math.cos(a) * r, 128 + Math.sin(a) * r, 2.2 + (i % 3), 0, Math.PI * 2);
    ctx.fill();
  }

  // Glossy golden caramel crosshatch lattice + circular swirl
  ctx.lineCap = 'round';
  for (const [color, lw, ox, oy] of [
    ['rgba(128, 62, 14, 0.78)', 7.5, 1, 2],
    ['#C87222', 5.5, 0, 0],
    ['rgba(248, 198, 114, 0.7)', 2.2, -1, -1],
  ] as const) {
    ctx.strokeStyle = color;
    ctx.lineWidth = lw;
    for (let i = -2; i <= 2; i += 1) {
      const d = i * 32;
      ctx.beginPath();
      ctx.moveTo(42 + ox, 128 + d + oy);
      ctx.quadraticCurveTo(128 + ox, 120 + d + oy, 214 + ox, 128 + d + oy);
      ctx.stroke();

      ctx.beginPath();
      ctx.moveTo(128 + d + ox, 42 + oy);
      ctx.quadraticCurveTo(136 + d + ox, 128 + oy, 128 + d + ox, 214 + oy);
      ctx.stroke();
    }
    ctx.beginPath();
    ctx.arc(128 + ox, 128 + oy, 72, 0, Math.PI * 2);
    ctx.stroke();
  }

  return finalizeTexture(canvas, 1, 1);
}

/** Organic ribbed boutique kraft wrapping paper with fine botanical pulp fibers */
export function createKraftPaperTexture(): THREE.CanvasTexture {
  const [canvas, ctx] = createCanvas(256, 256);
  ctx.fillStyle = '#C9A276';
  ctx.fillRect(0, 0, 256, 256);

  // Fine vertical kraft ribbing
  for (let x = 0; x < 256; x += 4) {
    ctx.fillStyle = x % 8 === 0 ? 'rgba(92, 62, 34, 0.08)' : 'rgba(255, 240, 218, 0.07)';
    ctx.fillRect(x, 0, 2, 256);
  }
  // Natural pulp fibers & soft folds
  for (let i = 0; i < 240; i += 1) {
    const x = (i * 73) % 256;
    const y = (i * 107) % 256;
    ctx.fillStyle = i % 3 === 0 ? 'rgba(84, 54, 28, 0.16)' : 'rgba(246, 226, 198, 0.14)';
    ctx.fillRect(x, y, 3 + (i % 5), 1.4);
  }
  return finalizeTexture(canvas, 2, 1);
}

/** Cozy hand-lettered Café Chalkboard Menu mounted on the back wall */
export function createChalkboardMenuTexture(): THREE.CanvasTexture {
  const [canvas, ctx] = createCanvas(512, 320);
  ctx.fillStyle = '#252B27';
  ctx.fillRect(0, 0, 512, 320);

  // Soft chalk dust haze
  const haze = ctx.createRadialGradient(256, 160, 20, 256, 160, 280);
  haze.addColorStop(0, 'rgba(255, 255, 255, 0.06)');
  haze.addColorStop(1, 'rgba(0, 0, 0, 0.16)');
  ctx.fillStyle = haze;
  ctx.fillRect(0, 0, 512, 320);

  // Warm chalk double border
  ctx.strokeStyle = 'rgba(245, 232, 208, 0.52)';
  ctx.lineWidth = 3;
  ctx.strokeRect(16, 16, 480, 288);

  ctx.fillStyle = '#F7D08A';
  ctx.font = '700 28px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.fillText('— TODAY\'S MENU —', 256, 56);

  const lines = [
    ['Espresso · Latte · Caramel', '7 / 10 / 13'],
    ['Iced Latte · Matcha', '11 / 12'],
    ['Warm Croissant', '8'],
    ['Sourdough · Avo Toast', '14 / 13'],
    ['🪴 Monstera · Boston Fern', '18 / 16'],
  ];
  ctx.font = '600 21px "Nunito", sans-serif';
  for (let i = 0; i < lines.length; i += 1) {
    const y = 104 + i * 44;
    ctx.textAlign = 'left';
    ctx.fillStyle = i === 4 ? '#B7E2B0' : '#FAF3E8';
    ctx.fillText(lines[i][0], 40, y);
    ctx.textAlign = 'right';
    ctx.fillStyle = '#EBB96B';
    ctx.fillText(lines[i][1], 472, y);
  }

  return finalizeTexture(canvas, 1, 1);
}

/** Sunlit Mediterranean sky dome gradient with soft drifting clouds */
export function createSkyDomeTexture(): THREE.CanvasTexture {
  const [canvas, ctx] = createCanvas(1024, 512);
  const grad = ctx.createLinearGradient(0, 0, 0, 512);
  grad.addColorStop(0, '#5A9FD8'); // crisp sunlit Mediterranean zenith blue
  grad.addColorStop(0.32, '#8EC5EE');
  grad.addColorStop(0.49, '#DCEEF8'); // clear airy sky near horizon
  grad.addColorStop(0.56, '#F4EAD8'); // soft golden horizon warmth
  grad.addColorStop(0.7, '#DFD2B8');
  grad.addColorStop(1, '#9EB890');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 1024, 512);

  // Soft sunlit cumulus clouds above the horizon
  const clouds = [
    [140, 195, 110, 32],
    [390, 165, 140, 36],
    [680, 200, 125, 30],
    [910, 175, 115, 34],
    [250, 225, 90, 24],
    [790, 232, 95, 24],
  ];
  for (const [cx, cy, rx, ry] of clouds) {
    const cg = ctx.createRadialGradient(cx, cy - 6, 8, cx, cy, rx);
    cg.addColorStop(0, 'rgba(255, 252, 246, 0.82)');
    cg.addColorStop(0.55, 'rgba(255, 247, 236, 0.42)');
    cg.addColorStop(1, 'rgba(255, 247, 236, 0)');
    ctx.fillStyle = cg;
    ctx.beginPath();
    ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  return finalizeTexture(canvas, 1, 1);
}

export function createAwningTexture(): THREE.CanvasTexture {
  const [canvas, ctx] = createCanvas(512, 256);
  const stripes = 12;
  const sw = 512 / stripes;

  // Leafy Corner deep botanical forest green & warm linen fabric awning
  for (let i = 0; i < stripes; i += 1) {
    ctx.fillStyle = i % 2 === 0 ? '#3A5948' : '#ECE2CE';
    ctx.fillRect(i * sw, 0, sw + 1, 256);
  }

  // Subtle woven canvas cross-hatch
  ctx.fillStyle = 'rgba(28, 38, 32, 0.06)';
  for (let y = 0; y < 256; y += 6) {
    ctx.fillRect(0, y, 512, 1.5);
  }
  for (let x = 0; x < 512; x += 8) {
    ctx.fillRect(x, 0, 1, 256);
  }

  // Soft bottom hem shading
  const hem = ctx.createLinearGradient(0, 200, 0, 256);
  hem.addColorStop(0, 'rgba(24, 34, 28, 0)');
  hem.addColorStop(1, 'rgba(24, 34, 28, 0.24)');
  ctx.fillStyle = hem;
  ctx.fillRect(0, 200, 512, 56);

  return finalizeTexture(canvas, 1, 1);
}

export function createTerracottaTexture(): THREE.CanvasTexture {
  const [canvas, ctx] = createCanvas(256, 256);
  ctx.fillStyle = '#C96D4B';
  ctx.fillRect(0, 0, 256, 256);

  for (let i = 0; i < 180; i += 1) {
    const x = (i * 83) % 256;
    const y = (i * 151) % 256;
    ctx.fillStyle = i % 2 === 0 ? 'rgba(235, 165, 130, 0.14)' : 'rgba(110, 48, 28, 0.14)';
    ctx.beginPath();
    ctx.arc(x, y, 4 + (i % 10), 0, Math.PI * 2);
    ctx.fill();
  }

  return finalizeTexture(canvas, 1, 1);
}

export function createSignTexture(
  title: string,
  bgHex: string,
  textHex: string,
  subtitle?: string,
): THREE.CanvasTexture {
  const [canvas, ctx] = createCanvas(512, 160);
  ctx.fillStyle = bgHex;
  ctx.fillRect(0, 0, 512, 160);

  // Subtle cream border
  ctx.strokeStyle = textHex;
  ctx.globalAlpha = 0.45;
  ctx.lineWidth = 6;
  ctx.strokeRect(12, 12, 488, 136);
  ctx.globalAlpha = 1;

  ctx.fillStyle = textHex;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '700 58px Fredoka, Nunito, sans-serif';
  ctx.fillText(title, 256, subtitle ? 68 : 84);

  if (subtitle) {
    ctx.font = '600 24px Nunito, sans-serif';
    ctx.globalAlpha = 0.85;
    ctx.fillText(subtitle, 256, 118);
    ctx.globalAlpha = 1;
  }

  return finalizeTexture(canvas, 1, 1);
}

function drawRoundedBubble(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
): void {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x + w * 0.5 + 16, y + h, r);
  ctx.lineTo(x + w * 0.5 + 16, y + h);
  ctx.lineTo(x + w * 0.5, y + h + 22);
  ctx.lineTo(x + w * 0.5 - 16, y + h);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

export function createOrderBubbleTexture(
  kind: MenuItemKind | 'happy',
): THREE.CanvasTexture {
  const [canvas, ctx] = createCanvas(256, 200);
  ctx.clearRect(0, 0, 256, 200);

  // Leafy Corner serene translucent botanical dark-sage glass pill (zero heavy black comic outline!)
  ctx.save();
  ctx.fillStyle = 'rgba(18, 28, 24, 0.26)';
  drawRoundedBubble(ctx, 26, 22, 204, 144, 34);
  ctx.fill();
  ctx.restore();

  ctx.fillStyle = 'rgba(30, 44, 38, 0.88)';
  ctx.strokeStyle = 'rgba(220, 234, 216, 0.42)';
  ctx.lineWidth = 4;
  drawRoundedBubble(ctx, 26, 16, 204, 144, 34);
  ctx.fill();
  ctx.stroke();

  const cx = 128;
  const cy = 78;

  const iconMap: Record<MenuItemKind | 'happy', [string, string]> = {
    espresso_cup: ['☕', 'Espresso'],
    latte_cup: ['🥛', 'Latte'],
    caramel_latte: ['🍮', 'Caramel'],
    iced_latte: ['🧊', 'Iced Latte'],
    iced_matcha: ['🍵', 'Matcha'],
    croissant: ['🥐', 'Croissant'],
    sourdough_loaf: ['🍞', 'Sourdough'],
    avocado_toast: ['🥑', 'Avo Toast'],
    potted_monstera: ['🪴', 'Monstera'],
    potted_fern: ['🌿', 'Boston Fern'],
    happy: ['🌿', 'Lovely!'],
  };
  const [emoji, label] = iconMap[kind];

  ctx.font = '700 54px "Segoe UI Emoji", "Apple Color Emoji", Nunito, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(emoji, cx, cy - 4);

  ctx.fillStyle = '#F2ECDF';
  ctx.font = '700 24px Nunito, sans-serif';
  ctx.fillText(label, cx, 134);

  return finalizeTexture(canvas, 1, 1);
}

export function createGaugeDialTexture(): THREE.CanvasTexture {
  const [canvas, ctx] = createCanvas(128, 128);
  ctx.fillStyle = '#FFFBF2';
  ctx.beginPath();
  ctx.arc(64, 64, 58, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = '#B88940';
  ctx.lineWidth = 8;
  ctx.stroke();

  // Pressure dial tick marks
  ctx.strokeStyle = '#3B2A22';
  ctx.lineWidth = 4;
  for (let i = 0; i <= 8; i += 1) {
    const a = Math.PI * 0.75 + (i / 8) * Math.PI * 1.5;
    ctx.beginPath();
    ctx.moveTo(64 + Math.cos(a) * 38, 64 + Math.sin(a) * 38);
    ctx.lineTo(64 + Math.cos(a) * 48, 64 + Math.sin(a) * 48);
    ctx.stroke();
  }

  // Warm terracotta bar-pressure arc & needle
  ctx.strokeStyle = '#D97B59';
  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.arc(64, 64, 32, -Math.PI * 0.15, Math.PI * 0.25);
  ctx.stroke();

  ctx.strokeStyle = '#3B2A22';
  ctx.lineWidth = 5;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(64, 64);
  ctx.lineTo(88, 42);
  ctx.stroke();

  ctx.fillStyle = '#D97B59';
  ctx.beginPath();
  ctx.arc(64, 64, 7, 0, Math.PI * 2);
  ctx.fill();

  return finalizeTexture(canvas, 1, 1);
}

function drawMiniOrderIcon(
  ctx: CanvasRenderingContext2D,
  kind: MenuItemKind,
  cx: number,
  cy: number,
): void {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(0.76, 0.76);
  switch (kind) {
    case 'espresso_cup': {
      ctx.fillStyle = '#EFE3D1';
      ctx.strokeStyle = '#3B2A22';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.ellipse(0, 24, 40, 12, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.roundRect(-26, -12, 52, 36, [8, 8, 20, 20]);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#4B2B1A';
      ctx.beginPath();
      ctx.ellipse(0, -10, 22, 8, 0, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case 'latte_cup': {
      ctx.fillStyle = '#F6E5D4';
      ctx.strokeStyle = '#3B2A22';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.ellipse(0, 24, 42, 12, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#FAF3E8';
      ctx.beginPath();
      ctx.roundRect(-28, -16, 56, 40, [10, 10, 22, 22]);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#C79263';
      ctx.beginPath();
      ctx.ellipse(0, -13, 24, 9, 0, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case 'croissant': {
      ctx.fillStyle = '#E5A352';
      ctx.strokeStyle = '#3B2A22';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.ellipse(0, 2, 44, 23, -0.1, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(-16, -18);
      ctx.lineTo(-10, 20);
      ctx.moveTo(14, -18);
      ctx.lineTo(9, 20);
      ctx.stroke();
      break;
    }
    case 'sourdough_loaf': {
      ctx.fillStyle = '#C9874D';
      ctx.strokeStyle = '#3B2A22';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.ellipse(0, 4, 44, 29, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.strokeStyle = '#FAF3E8';
      ctx.lineWidth = 6;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(-14, -8);
      ctx.lineTo(-3, 12);
      ctx.moveTo(6, -8);
      ctx.lineTo(17, 12);
      ctx.stroke();
      break;
    }
  }
  ctx.restore();
}

function drawCheckBadge(ctx: CanvasRenderingContext2D, cx: number, cy: number): void {
  ctx.save();
  ctx.fillStyle = '#4A8B64';
  ctx.strokeStyle = '#FFFBF2';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(cx, cy, 20, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.strokeStyle = '#FFFBF2';
  ctx.lineWidth = 5;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(cx - 8, cy + 1);
  ctx.lineTo(cx - 2, cy + 8);
  ctx.lineTo(cx + 9, cy - 7);
  ctx.stroke();
  ctx.restore();
}

export function createPartyOrderBubbleTexture(
  partyKind: PartyKind,
  items: readonly OrderEntry[],
): THREE.CanvasTexture {
  const count = Math.max(2, Math.min(4, items.length));
  const width = count === 2 ? 340 : count === 3 ? 426 : 510;
  const height = 224;
  const [canvas, ctx] = createCanvas(width, height);
  ctx.clearRect(0, 0, width, height);

  const borderColor =
    partyKind === 'family'
      ? '#4F846E'
      : partyKind === 'couple'
        ? '#C86D78'
        : '#D97B59';
  const badgeText =
    partyKind === 'family'
      ? 'FAMILY +8'
      : partyKind === 'couple'
        ? 'COUPLE +4'
        : '★ COMBO +5';

  ctx.save();
  ctx.fillStyle = 'rgba(59, 42, 34, 0.16)';
  drawRoundedBubble(ctx, 16, 20, width - 32, 168, 38);
  ctx.fill();
  ctx.restore();

  ctx.fillStyle = '#FFFBF2';
  ctx.strokeStyle = borderColor;
  ctx.lineWidth = 7;
  drawRoundedBubble(ctx, 16, 12, width - 32, 168, 38);
  ctx.fill();
  ctx.stroke();

  // Party banner pill at top
  const pillW = 152;
  ctx.fillStyle = borderColor;
  ctx.beginPath();
  ctx.roundRect((width - pillW) * 0.5, 22, pillW, 28, 14);
  ctx.fill();
  ctx.fillStyle = '#FFFBF2';
  ctx.font = '800 16px Nunito, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(badgeText, width * 0.5, 42);

  // Evenly spaced item icons with green checkmarks for delivered items
  const usableW = width - 96;
  const step = count > 1 ? usableW / (count - 1) : 0;
  const startX = count > 1 ? 48 : width * 0.5;
  const iconScale = count >= 4 ? 0.86 : count === 3 ? 0.92 : 1.0;

  for (let i = 0; i < count; i += 1) {
    const entry = items[i];
    if (!entry) continue;
    const cx = startX + i * step;
    const cy = 110;

    ctx.save();
    if (entry.done) ctx.globalAlpha = 0.42;
    ctx.translate(cx, cy);
    ctx.scale(iconScale, iconScale);
    drawMiniOrderIcon(ctx, entry.item, 0, 0);
    ctx.restore();

    if (entry.done) {
      drawCheckBadge(ctx, cx + 22, cy - 22);
    }

    if (i < count - 1 && count === 2) {
      ctx.fillStyle = '#C99A6B';
      ctx.font = '700 30px Nunito, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('+', width * 0.5, 118);
    }
  }

  return finalizeTexture(canvas, 1, 1);
}

export function createOrderBoardScreenTexture(): THREE.CanvasTexture {
  const [canvas, ctx] = createCanvas(256, 160);
  // Warm slate screen with amber/mint cozy LED order lines
  ctx.fillStyle = '#242A2E';
  ctx.fillRect(0, 0, 256, 160);

  ctx.fillStyle = '#D97B59';
  ctx.fillRect(0, 0, 256, 34);
  ctx.fillStyle = '#FFFBF2';
  ctx.font = '800 18px Nunito, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('ORDERS LIVE', 128, 24);

  const rows = [
    { tag: '#1', color: '#8FD694', w: 150 },
    { tag: '#2', color: '#F5C96B', w: 122 },
    { tag: '#3', color: '#F2A384', w: 164 },
  ];
  for (let i = 0; i < rows.length; i += 1) {
    const y = 50 + i * 34;
    ctx.fillStyle = '#333C42';
    ctx.beginPath();
    ctx.roundRect(14, y, 228, 26, 7);
    ctx.fill();

    ctx.fillStyle = rows[i].color;
    ctx.font = '800 15px Nunito, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(rows[i].tag, 24, y + 18);

    ctx.fillStyle = 'rgba(255, 251, 242, 0.82)';
    ctx.beginPath();
    ctx.roundRect(58, y + 8, rows[i].w, 10, 5);
    ctx.fill();
  }

  return finalizeTexture(canvas, 1, 1);
}

export function createPoliteByeBubbleTexture(): THREE.CanvasTexture {
  const [canvas, ctx] = createCanvas(256, 224);
  ctx.clearRect(0, 0, 256, 224);

  ctx.fillStyle = '#FFFBF2';
  ctx.strokeStyle = '#7C9A6E';
  ctx.lineWidth = 7;
  drawRoundedBubble(ctx, 22, 12, 212, 168, 38);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#3B2A22';
  ctx.font = '700 44px Nunito, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('👋', 128, 86);
  ctx.font = '700 24px Nunito, sans-serif';
  ctx.fillText('Next time!', 128, 140);

  return finalizeTexture(canvas, 1, 1);
}

export interface ProgressRingTexture {
  texture: THREE.CanvasTexture;
  draw: (
    progress: number,
    color?: string,
    showSweetSpot?: boolean,
    inSweetSpot?: boolean,
  ) => void;
}

export function createProgressRingTexture(): ProgressRingTexture {
  const [canvas, ctx] = createCanvas(128, 128);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  let lastBucket = -1;
  let lastKey = '';

  const draw = (
    progress: number,
    color = '#D97B59',
    showSweetSpot = false,
    inSweetSpot = false,
  ) => {
    const clamped = Math.max(0, Math.min(1, progress));
    const bucket = Math.round(clamped * 40);
    const key = `${color}:${showSweetSpot ? 1 : 0}:${inSweetSpot ? 1 : 0}`;
    if (bucket === lastBucket && key === lastKey) return;
    lastBucket = bucket;
    lastKey = key;

    ctx.clearRect(0, 0, 128, 128);
    // Warm cream disc backdrop (glows soft gold when inside Barista/Chef Sweet Spot!)
    ctx.fillStyle = inSweetSpot
      ? 'rgba(255, 245, 206, 0.98)'
      : 'rgba(255, 251, 242, 0.94)';
    ctx.beginPath();
    ctx.arc(64, 64, 48, 0, Math.PI * 2);
    ctx.fill();

    if (inSweetSpot) {
      ctx.strokeStyle = '#EAB308';
      ctx.lineWidth = 5;
      ctx.stroke();
    }

    // Soft track ring
    ctx.strokeStyle = 'rgba(59, 42, 34, 0.18)';
    ctx.lineWidth = 12;
    ctx.beginPath();
    ctx.arc(64, 64, 34, 0, Math.PI * 2);
    ctx.stroke();

    // Visible Sweet Spot target arc (68%..96%) on eligible craft stations
    if (showSweetSpot) {
      ctx.strokeStyle = inSweetSpot ? 'rgba(56, 161, 105, 0.55)' : 'rgba(234, 179, 8, 0.42)';
      ctx.lineWidth = 14;
      ctx.lineCap = 'butt';
      ctx.beginPath();
      ctx.arc(
        64,
        64,
        34,
        -Math.PI * 0.5 + 0.68 * Math.PI * 2,
        -Math.PI * 0.5 + 0.96 * Math.PI * 2,
      );
      ctx.stroke();
    }

    // Active progress arc
    ctx.strokeStyle = inSweetSpot ? '#2F9E66' : color;
    ctx.lineWidth = 12;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(64, 64, 34, -Math.PI * 0.5, -Math.PI * 0.5 + clamped * Math.PI * 2);
    ctx.stroke();

    if (inSweetSpot) {
      ctx.fillStyle = '#D97B19';
      ctx.font = '900 32px Nunito, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('★', 64, 66);
    }

    texture.needsUpdate = true;
  };

  draw(0);
  return { texture, draw };
}
