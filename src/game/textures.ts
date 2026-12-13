import * as THREE from 'three';
import type { MenuItemKind } from './types';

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
  const [canvas, ctx] = createCanvas(256, 224);
  ctx.clearRect(0, 0, 256, 224);

  // Soft drop shadow
  ctx.save();
  ctx.fillStyle = 'rgba(59, 42, 34, 0.16)';
  drawRoundedBubble(ctx, 22, 20, 212, 168, 38);
  ctx.fill();
  ctx.restore();

  // Warm cream speech bubble
  ctx.fillStyle = '#FFFBF2';
  ctx.strokeStyle = '#3B2A22';
  ctx.lineWidth = 7;
  drawRoundedBubble(ctx, 22, 12, 212, 168, 38);
  ctx.fill();
  ctx.stroke();

  const cx = 128;
  const cy = 84;

  switch (kind) {
    case 'espresso_cup': {
      // Saucer
      ctx.fillStyle = '#EFE3D1';
      ctx.strokeStyle = '#3B2A22';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.ellipse(cx, cy + 28, 44, 13, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      // Cup
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.roundRect(cx - 28, cy - 12, 56, 40, [8, 8, 22, 22]);
      ctx.fill();
      ctx.stroke();
      // Handle
      ctx.beginPath();
      ctx.arc(cx + 30, cy + 6, 12, -Math.PI * 0.5, Math.PI * 0.5);
      ctx.stroke();
      // Rich espresso top
      ctx.fillStyle = '#4B2B1A';
      ctx.beginPath();
      ctx.ellipse(cx, cy - 10, 24, 9, 0, 0, Math.PI * 2);
      ctx.fill();
      // Gentle steam lines
      ctx.strokeStyle = '#C99A6B';
      ctx.lineWidth = 4;
      ctx.lineCap = 'round';
      for (const ox of [-10, 8]) {
        ctx.beginPath();
        ctx.moveTo(cx + ox, cy - 26);
        ctx.quadraticCurveTo(cx + ox - 5, cy - 36, cx + ox + 2, cy - 44);
        ctx.stroke();
      }
      ctx.fillStyle = '#3B2A22';
      ctx.font = '700 24px Nunito, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('Espresso', cx, 158);
      break;
    }

    case 'latte_cup': {
      // Tall warm mug
      ctx.fillStyle = '#F6E5D4';
      ctx.strokeStyle = '#3B2A22';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.ellipse(cx, cy + 28, 46, 13, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#FAF3E8';
      ctx.beginPath();
      ctx.roundRect(cx - 32, cy - 18, 64, 46, [10, 10, 24, 24]);
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(cx + 34, cy + 4, 13, -Math.PI * 0.5, Math.PI * 0.5);
      ctx.stroke();
      // Creamy latte foam + heart
      ctx.fillStyle = '#C79263';
      ctx.beginPath();
      ctx.ellipse(cx, cy - 15, 28, 10, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#FFFBF2';
      ctx.beginPath();
      ctx.arc(cx - 5, cy - 16, 5, 0, Math.PI * 2);
      ctx.arc(cx + 5, cy - 16, 5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#3B2A22';
      ctx.font = '700 24px Nunito, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('Latte', cx, 158);
      break;
    }

    case 'croissant': {
      ctx.fillStyle = '#E5A352';
      ctx.strokeStyle = '#3B2A22';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.ellipse(cx, cy + 2, 48, 25, -0.1, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      // Flaky pastry creases
      ctx.beginPath();
      ctx.moveTo(cx - 18, cy - 20);
      ctx.lineTo(cx - 12, cy + 22);
      ctx.moveTo(cx + 16, cy - 20);
      ctx.lineTo(cx + 10, cy + 22);
      ctx.stroke();
      ctx.fillStyle = '#3B2A22';
      ctx.font = '700 24px Nunito, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('Croissant', cx, 158);
      break;
    }

    case 'sourdough_loaf': {
      ctx.fillStyle = '#C9874D';
      ctx.strokeStyle = '#3B2A22';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.ellipse(cx, cy + 4, 48, 32, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      // Artisan flour scores
      ctx.strokeStyle = '#FAF3E8';
      ctx.lineWidth = 6;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(cx - 18, cy - 10);
      ctx.lineTo(cx - 4, cy + 14);
      ctx.moveTo(cx + 6, cy - 10);
      ctx.lineTo(cx + 20, cy + 14);
      ctx.stroke();
      ctx.fillStyle = '#3B2A22';
      ctx.font = '700 23px Nunito, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('Sourdough', cx, 158);
      break;
    }

    case 'happy': {
      ctx.fillStyle = '#E37A7A';
      ctx.strokeStyle = '#3B2A22';
      ctx.lineWidth = 5;
      const s = 34;
      ctx.beginPath();
      ctx.moveTo(cx, cy + s);
      ctx.bezierCurveTo(cx - s * 1.6, cy - s * 0.1, cx - s * 0.9, cy - s * 1.4, cx, cy - s * 0.35);
      ctx.bezierCurveTo(cx + s * 0.9, cy - s * 1.4, cx + s * 1.6, cy - s * 0.1, cx, cy + s);
      ctx.fill();
      ctx.stroke();
      break;
    }
  }

  return finalizeTexture(canvas, 1, 1);
}

export interface ProgressRingTexture {
  texture: THREE.CanvasTexture;
  draw: (progress: number, color?: string) => void;
}

export function createProgressRingTexture(): ProgressRingTexture {
  const [canvas, ctx] = createCanvas(128, 128);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  let lastBucket = -1;
  let lastColor = '';

  const draw = (progress: number, color = '#D97B59') => {
    const clamped = Math.max(0, Math.min(1, progress));
    const bucket = Math.round(clamped * 40);
    if (bucket === lastBucket && color === lastColor) return;
    lastBucket = bucket;
    lastColor = color;

    ctx.clearRect(0, 0, 128, 128);
    // Warm cream disc backdrop
    ctx.fillStyle = 'rgba(255, 251, 242, 0.94)';
    ctx.beginPath();
    ctx.arc(64, 64, 48, 0, Math.PI * 2);
    ctx.fill();

    // Soft track ring
    ctx.strokeStyle = 'rgba(59, 42, 34, 0.18)';
    ctx.lineWidth = 12;
    ctx.beginPath();
    ctx.arc(64, 64, 34, 0, Math.PI * 2);
    ctx.stroke();

    // Active progress arc
    ctx.strokeStyle = color;
    ctx.lineWidth = 12;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(64, 64, 34, -Math.PI * 0.5, -Math.PI * 0.5 + clamped * Math.PI * 2);
    ctx.stroke();

    texture.needsUpdate = true;
  };

  draw(0);
  return { texture, draw };
}
