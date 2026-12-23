import type { OrbMark, OrbType } from '../core/board';

export const ORB_COLOR: Record<OrbType, [light: string, base: string, dark: string]> = {
  fire: ['#ff9a76', '#e0432f', '#7d1518'],
  water: ['#8ed0ff', '#2f7fe0', '#143a86'],
  wind: ['#a6f0a8', '#2fae5b', '#0f5a35'],
  light: ['#fff3b0', '#e8b92e', '#8a5f0c'],
  dark: ['#d9a8ff', '#8a45d0', '#3f1773'],
  heart: ['#ffd0e2', '#f0709f', '#93305c'],
};

/** 24×24 圖示，讓各屬性不只靠顏色區分 */
export const GLYPH: Record<OrbType, string> = {
  fire: 'M12 2c1 4 6 6 6 12a6 6 0 0 1-12 0c0-2 1-4 2-5 0 2 1 3 2 3 1-3 0-6 2-10z',
  water: 'M12 2c4 6 7 9 7 13a7 7 0 0 1-14 0c0-4 3-7 7-13z',
  wind: 'M4 20C3 10 9 4 21 4c0 11-6 17-14 15l6-8-8 7z',
  light: 'M12 1l2.6 6.8L21.5 5l-2.8 6.9L23 14l-6.3 1.700L17 23l-5-4.500L7 23l.3-7.300L1 14l4.3-2.100L2.5 5l6.9 2.800z',
  dark: 'M15 2a10 10 0 1 0 7 15A9 9 0 0 1 15 2z',
  heart: 'M12 21C5 15 2 12 2 8a5 5 0 0 1 10-1.500A5 5 0 0 1 22 8c0 4-3 7-10 13z',
};

const cache = new Map<string, HTMLCanvasElement>();

export function orbSprite(type: OrbType, size: number): HTMLCanvasElement {
  const px = Math.max(8, Math.round(size));
  const key = `${type}:${px}`;
  const hit = cache.get(key);
  if (hit) return hit;
  const cv = document.createElement('canvas');
  cv.width = cv.height = px;
  const g = cv.getContext('2d')!;
  const [light, base, dark] = ORB_COLOR[type];
  const r = px / 2;
  const fill = g.createRadialGradient(r * 0.7, r * 0.6, r * 0.1, r, r, r);
  fill.addColorStop(0, light);
  fill.addColorStop(0.55, base);
  fill.addColorStop(1, dark);
  g.fillStyle = fill;
  g.beginPath();
  g.arc(r, r, r * 0.92, 0, Math.PI * 2);
  g.fill();
  g.strokeStyle = light;
  g.globalAlpha = 0.6;
  g.lineWidth = px * 0.03;
  g.stroke();
  g.globalAlpha = 0.92;
  g.translate(r * 0.46, r * 0.46);
  g.scale((r * 1.08) / 24, (r * 1.08) / 24);
  g.fillStyle = '#fffaf0';
  g.fill(new Path2D(GLYPH[type]));
  cache.set(key, cv);
  return cv;
}

/** 強化珠：金圈與右下角的加號 */
export function drawPlus(g: CanvasRenderingContext2D, x: number, y: number, size: number) {
  g.save();
  g.translate(x, y);
  g.scale(size / 24, size / 24);
  g.strokeStyle = '#ffe58a';
  g.lineWidth = 1.6;
  g.beginPath();
  g.arc(12, 12, 10.6, 0, Math.PI * 2);
  g.stroke();
  g.fillStyle = '#ffe58a';
  g.beginPath();
  g.arc(18.6, 18.6, 4.6, 0, Math.PI * 2);
  g.fill();
  g.strokeStyle = '#5a3a00';
  g.lineWidth = 1.8;
  g.stroke(new Path2D('M18.6 15.8v5.6M15.8 18.6h5.6'));
  g.restore();
}

/** 珠上的狀態標記：鎖頭、毒泡、裂紋 */
export function drawMark(g: CanvasRenderingContext2D, mark: OrbMark, x: number, y: number, cell: number) {
  g.save();
  g.translate(x, y);
  g.scale(cell / 24, cell / 24);
  g.lineCap = 'round';
  if (mark === 'lock') {
    g.strokeStyle = '#d5dbf0';
    g.lineWidth = 2.4;
    g.strokeRect(2, 2, 20, 20);
    g.lineWidth = 1.8;
    g.beginPath();
    g.arc(18, 16, 2.4, Math.PI, 0);
    g.stroke();
    g.fillStyle = '#d5dbf0';
    g.fillRect(14.5, 16, 7, 6);
  } else if (mark === 'poison') {
    g.strokeStyle = '#9dff57';
    g.lineWidth = 2;
    g.beginPath();
    g.arc(12, 12, 10.5, 0, Math.PI * 2);
    g.stroke();
    g.fillStyle = '#5fbf1f';
    for (const [cx, cy, r] of [[18, 18, 4], [13.5, 20.5, 2], [21, 13, 1.8]]) {
      g.beginPath();
      g.arc(cx, cy, r, 0, Math.PI * 2);
      g.fill();
    }
  } else {
    g.fillStyle = '#8d7a5caa';
    g.beginPath();
    g.arc(12, 12, 11, 0, Math.PI * 2);
    g.fill();
    g.strokeStyle = '#2a2115';
    g.lineWidth = 1.3;
    g.stroke(new Path2D('M6 4l4 6-4 4 5 7M17 3l-3 6 5 4-3 7M10 10l4-1'));
  }
  g.restore();
}
