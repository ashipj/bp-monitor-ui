// Generates simple placeholder app icons (no dependencies):
//   assets/icons/<variant>/icon.png                1024x1024, coloured background + white heart
//   assets/icons/<variant>/adaptive-foreground.png 1024x1024, transparent + white heart (safe zone)
// Entry = teal, viewer = indigo. Run: npm run icons
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SIZE = 1024;
const VARIANTS = { entry: [0x0f, 0x76, 0x6e], viewer: [0x43, 0x38, 0xca] };

const CRC_TABLE = Array.from({ length: 256 }, (_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});
function crc32(buf) {
  let c = 0xffffffff;
  for (const b of buf) c = CRC_TABLE[(c ^ b) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}
function chunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length);
  const td = Buffer.concat([Buffer.from(type, 'ascii'), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(td));
  return Buffer.concat([len, td, crc]);
}
function png(width, height, rgba) {
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // RGBA
  const raw = Buffer.alloc((width * 4 + 1) * height);
  for (let y = 0; y < height; y++) {
    raw[y * (width * 4 + 1)] = 0;
    rgba.copy(raw, y * (width * 4 + 1) + 1, y * width * 4, (y + 1) * width * 4);
  }
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', ihdr),
    chunk('IDAT', zlib.deflateSync(raw, { level: 9 })),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

/** Heart curve: (x^2 + y^2 - 1)^3 - x^2 y^3 <= 0, scaled to `scale` of the image. */
function inHeart(px, py, scale) {
  const x = ((px - SIZE / 2) / (SIZE * scale)) * 2.6;
  const y = (-(py - SIZE / 2) / (SIZE * scale)) * 2.6 + 0.15;
  const a = x * x + y * y - 1;
  return a * a * a - x * x * y * y * y <= 0;
}

function render(color, background, scale) {
  const buf = Buffer.alloc(SIZE * SIZE * 4);
  const SS = 2; // 2x2 supersampling for smooth edges
  for (let py = 0; py < SIZE; py++) {
    for (let px = 0; px < SIZE; px++) {
      let hits = 0;
      for (let sy = 0; sy < SS; sy++)
        for (let sx = 0; sx < SS; sx++) if (inHeart(px + (sx + 0.5) / SS, py + (sy + 0.5) / SS, scale)) hits++;
      const a = hits / (SS * SS);
      const i = (py * SIZE + px) * 4;
      if (background) {
        buf[i] = Math.round(color[0] * (1 - a) + 255 * a);
        buf[i + 1] = Math.round(color[1] * (1 - a) + 255 * a);
        buf[i + 2] = Math.round(color[2] * (1 - a) + 255 * a);
        buf[i + 3] = 255;
      } else {
        buf[i] = buf[i + 1] = buf[i + 2] = 255;
        buf[i + 3] = Math.round(255 * a);
      }
    }
  }
  return png(SIZE, SIZE, buf);
}

for (const [variant, color] of Object.entries(VARIANTS)) {
  const dir = path.join(root, 'assets', 'icons', variant);
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, 'icon.png'), render(color, true, 0.62));
  // Adaptive icons crop to a circle/squircle: keep the heart inside the inner ~60%.
  fs.writeFileSync(path.join(dir, 'adaptive-foreground.png'), render(color, false, 0.42));
  console.log(`icons written: assets/icons/${variant}/`);
}
