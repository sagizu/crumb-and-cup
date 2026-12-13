import * as THREE from 'three';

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
  ctx.fillStyle = '#97B88B';
  ctx.fillRect(0, 0, 512, 512);

  // Soft sunlit organic mottling
  const blotches = [
    ['#A7C69B', 90, 110, 120],
    ['#89AC7E', 340, 160, 140],
    ['#B0CE9F', 240, 360, 150],
    ['#86A97B', 420, 410, 115],
    ['#A4C296', 70, 420, 130],
    ['#B5D1A6', 410, 60, 100],
  ] as const;

  for (const [color, x, y, r] of blotches) {
    const grad = ctx.createRadialGradient(x, y, 8, x, y, r);
    grad.addColorStop(0, color);
    grad.addColorStop(1, 'rgba(151, 184, 139, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  // Gentle grass blade strokes (deterministic pseudo-random)
  ctx.lineCap = 'round';
  for (let i = 0; i < 420; i += 1) {
    const x = (i * 97) % 512;
    const y = (i * 193) % 512;
    ctx.strokeStyle = i % 3 === 0 ? 'rgba(116, 152, 104, 0.35)' : 'rgba(195, 222, 178, 0.32)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + ((i % 5) - 2) * 1.4, y - 6 - (i % 5));
    ctx.stroke();
  }

  return finalizeTexture(canvas, 4, 3);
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

export function createAwningTexture(): THREE.CanvasTexture {
  const [canvas, ctx] = createCanvas(512, 256);
  const stripes = 12;
  const sw = 512 / stripes;

  for (let i = 0; i < stripes; i += 1) {
    ctx.fillStyle = i % 2 === 0 ? '#D47351' : '#FAF2E6';
    ctx.fillRect(i * sw, 0, sw + 1, 256);
  }

  // Subtle woven fabric cross-hatch
  ctx.fillStyle = 'rgba(75, 48, 32, 0.04)';
  for (let y = 0; y < 256; y += 6) {
    ctx.fillRect(0, y, 512, 1.5);
  }
  for (let x = 0; x < 512; x += 8) {
    ctx.fillRect(x, 0, 1, 256);
  }

  // Soft bottom hem shading
  const hem = ctx.createLinearGradient(0, 210, 0, 256);
  hem.addColorStop(0, 'rgba(59, 42, 34, 0)');
  hem.addColorStop(1, 'rgba(59, 42, 34, 0.14)');
  ctx.fillStyle = hem;
  ctx.fillRect(0, 210, 512, 46);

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
