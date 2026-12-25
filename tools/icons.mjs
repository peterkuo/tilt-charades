// Minimalist split-flap card + tilt cue emblem for Tilt Charades.
import { deflateSync, crc32 } from 'node:zlib';
import { mkdirSync, writeFileSync } from 'node:fs';

function u32(n) {
  const b = Buffer.alloc(4);
  b.writeUInt32BE(n >>> 0);
  return b;
}

function chunk(type, data) {
  const input = Buffer.concat([Buffer.from(type), data]);
  return Buffer.concat([u32(data.length), input, u32(crc32(input))]);
}

function clamp01(v) {
  return v < 0 ? 0 : v > 1 ? 1 : v;
}

function mix(a, b, t) {
  const k = clamp01(t);
  return [
    Math.round(a[0] + (b[0] - a[0]) * k),
    Math.round(a[1] + (b[1] - a[1]) * k),
    Math.round(a[2] + (b[2] - a[2]) * k)
  ];
}

// Signed distance to rounded rectangle centered at (0,0) with half-size (hw, hh) and radius r.
function sdRoundRect(px, py, hw, hh, r) {
  const qx = Math.abs(px) - hw + r;
  const qy = Math.abs(py) - hh + r;
  return Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) + Math.min(Math.max(qx, qy), 0) - r;
}

// Distance to segment AB.
function sdSegment(px, py, ax, ay, bx, by) {
  const pax = px - ax, pay = py - ay;
  const bax = bx - ax, bay = by - ay;
  const h = clamp01((pax * bax + pay * bay) / (bax * bax + bay * bay));
  return Math.hypot(pax - bax * h, pay - bay * h);
}

const bg = [0x1c, 0x20, 0x26];       // matte anodized slate
const card = [0xf5, 0xf2, 0xea];     // ivory flip card
const seam = [0xcf, 0xc9, 0xbc];     // subtle hinge groove
const green = [0x24, 0x8a, 0x5c];    // correct nod accent
const red = [0xc2, 0x4b, 0x43];      // skip tilt accent
const ink = [0x1c, 0x20, 0x26];      // hinge dots / text bar

mkdirSync('icons', { recursive: true });
for (const n of [180, 192, 512]) {
  const raw = Buffer.alloc((n * 3 + 1) * n);
  const aa = 1.25 / n;
  for (let y = 0; y < n; y++) {
    const row = y * (n * 3 + 1);
    raw[row] = 0;
    const ny = (y + 0.5) / n - 0.5;
    for (let x = 0; x < n; x++) {
      const nx = (x + 0.5) / n - 0.5;
      let col = bg;

      // Tilted card rotated slightly (-6 deg) for dynamic "tilt" character
      const ang = -0.105;
      const ca = Math.cos(ang), sa = Math.sin(ang);
      const rx = nx * ca - ny * sa;
      const ry = nx * sa + ny * ca;

      // Soft shadow card underneath
      const dShadow = sdRoundRect(rx - 0.015, ry - 0.025, 0.305, 0.215, 0.048);
      if (dShadow < aa) {
        col = mix(col, [0x0f, 0x12, 0x16], 0.55 * clamp01((aa - dShadow) / (2 * aa)));
      }

      // Main ivory split-flap card
      const dCard = sdRoundRect(rx, ry, 0.305, 0.215, 0.048);
      if (dCard < aa) {
        const a = clamp01((aa - dCard) / (2 * aa));
        let c = card;
        // Subtle top/bottom shade on flap halves
        if (ry > 0) c = [0xec, 0xe8, 0xde];
        // Horizontal split-flap seam
        const dSeam = Math.abs(ry);
        if (dSeam < 0.0085) c = mix(c, seam, clamp01((0.0085 - dSeam) / 0.004));
        // Left & right hinge notches
        if (Math.abs(rx) > 0.278 && Math.abs(ry) < 0.024) c = mix(c, bg, 0.85);
        // Word bar silhouette (two crisp balanced horizontal strokes)
        const dBar1 = sdRoundRect(rx, ry + 0.088, 0.14, 0.022, 0.01);
        const dBar2 = sdRoundRect(rx, ry - 0.088, 0.19, 0.022, 0.01);
        const dBar = Math.min(dBar1, dBar2);
        if (dBar < aa) c = mix(c, ink, clamp01((aa - dBar) / (2 * aa)));
        col = mix(col, c, a);
      }

      // Top upward chevron (pass / tilt back) in muted terracotta
      const dUp = Math.min(
        sdSegment(nx, ny, -0.055, -0.295, 0, -0.348),
        sdSegment(nx, ny, 0, -0.348, 0.055, -0.295)
      ) - 0.019;
      if (dUp < aa) col = mix(col, red, clamp01((aa - dUp) / (2 * aa)));

      // Bottom downward chevron (correct / nod forward) in emerald
      const dDown = Math.min(
        sdSegment(nx, ny, -0.055, 0.295, 0, 0.348),
        sdSegment(nx, ny, 0, 0.348, 0.055, 0.295)
      ) - 0.019;
      if (dDown < aa) col = mix(col, green, clamp01((aa - dDown) / (2 * aa)));

      const off = row + 1 + x * 3;
      raw[off] = col[0];
      raw[off + 1] = col[1];
      raw[off + 2] = col[2];
    }
  }
  const png = Buffer.concat([
    Buffer.from('89504e470d0a1a0a', 'hex'),
    chunk('IHDR', Buffer.concat([u32(n), u32(n), Buffer.from([8, 2, 0, 0, 0])])),
    chunk('IDAT', deflateSync(raw)),
    chunk('IEND', Buffer.alloc(0))
  ]);
  writeFileSync('icons/app-' + n + '.png', png);
}
console.log('Generated icons/app-180.png, app-192.png, app-512.png');
