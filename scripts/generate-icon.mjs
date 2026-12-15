// Generates a 1024x1024 RGBA PNG app icon for Daymark.
// Pure Node.js: no image dependencies. Usage: node scripts/generate-icon.mjs
import { deflateSync } from "node:zlib";
import { writeFileSync } from "node:fs";

const SIZE = 1024;
const SS = 2; // supersampling factor
const S = SIZE * SS;

const pixels = new Uint8Array(S * S * 4); // transparent

const lerp = (a, b, t) => a + (b - a) * t;

function roundedRectAlpha(x, y, left, top, right, bottom, radius) {
  const cx = Math.min(Math.max(x, left + radius), right - radius);
  const cy = Math.min(Math.max(y, top + radius), bottom - radius);
  const dx = x - cx;
  const dy = y - cy;
  const dist = Math.hypot(dx, dy);
  return dist <= radius ? 1 : 0;
}

function capsuleAlpha(x, y, x1, y1, x2, y2, width) {
  const vx = x2 - x1;
  const vy = y2 - y1;
  const wx = x - x1;
  const wy = y - y1;
  const len2 = vx * vx + vy * vy;
  const t = Math.min(1, Math.max(0, (wx * vx + wy * vy) / len2));
  const px = x1 + vx * t;
  const py = y1 + vy * t;
  return Math.hypot(x - px, y - py) <= width / 2 ? 1 : 0;
}

// Colors
const topColor = [96, 139, 255];
const bottomColor = [62, 99, 221];
const white = [255, 255, 255];

for (let y = 0; y < S; y++) {
  for (let x = 0; x < S; x++) {
    const i = (y * S + x) * 4;
    // rounded square body (inset from canvas)
    const inset = 0.035 * S;
    const body = roundedRectAlpha(
      x,
      y,
      inset,
      inset,
      S - inset,
      S - inset,
      0.235 * S,
    );
    if (body) {
      const t = y / S;
      let r = Math.round(lerp(topColor[0], bottomColor[0], t));
      let g = Math.round(lerp(topColor[1], bottomColor[1], t));
      let b = Math.round(lerp(topColor[2], bottomColor[2], t));
      // check mark
      const c1 = capsuleAlpha(x, y, 0.30 * S, 0.52 * S, 0.45 * S, 0.67 * S, 0.105 * S);
      const c2 = capsuleAlpha(x, y, 0.45 * S, 0.67 * S, 0.71 * S, 0.35 * S, 0.105 * S);
      if (c1 || c2) {
        r = white[0];
        g = white[1];
        b = white[2];
      }
      pixels[i] = r;
      pixels[i + 1] = g;
      pixels[i + 2] = b;
      pixels[i + 3] = 255;
    }
  }
}

// Downsample with box filter
const out = new Uint8Array(SIZE * SIZE * 4);
for (let y = 0; y < SIZE; y++) {
  for (let x = 0; x < SIZE; x++) {
    let r = 0, g = 0, b = 0, a = 0;
    for (let sy = 0; sy < SS; sy++) {
      for (let sx = 0; sx < SS; sx++) {
        const i = ((y * SS + sy) * S + (x * SS + sx)) * 4;
        const alpha = pixels[i + 3] / 255;
        r += pixels[i] * alpha;
        g += pixels[i + 1] * alpha;
        b += pixels[i + 2] * alpha;
        a += alpha;
      }
    }
    const o = (y * SIZE + x) * 4;
    out[o] = a ? Math.round(r / a) : 0;
    out[o + 1] = a ? Math.round(g / a) : 0;
    out[o + 2] = a ? Math.round(b / a) : 0;
    out[o + 3] = Math.round((a / (SS * SS)) * 255);
  }
}

// PNG encoding
function crc32(buf) {
  let table = crc32.table;
  if (!table) {
    table = crc32.table = new Int32Array(256);
    for (let n = 0; n < 256; n++) {
      let c = n;
      for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
      table[n] = c;
    }
  }
  let c = -1;
  for (let i = 0; i < buf.length; i++) c = table[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  return (c ^ -1) >>> 0;
}

function chunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length);
  const typeBuf = Buffer.from(type, "ascii");
  const crcBuf = Buffer.alloc(4);
  crcBuf.writeUInt32BE(crc32(Buffer.concat([typeBuf, data])));
  return Buffer.concat([len, typeBuf, data, crcBuf]);
}

const ihdr = Buffer.alloc(13);
ihdr.writeUInt32BE(SIZE, 0);
ihdr.writeUInt32BE(SIZE, 4);
ihdr[8] = 8; // bit depth
ihdr[9] = 6; // color type RGBA
ihdr[10] = 0;
ihdr[11] = 0;
ihdr[12] = 0;

const raw = Buffer.alloc((SIZE * 4 + 1) * SIZE);
for (let y = 0; y < SIZE; y++) {
  raw[y * (SIZE * 4 + 1)] = 0; // filter: none
  Buffer.from(out.buffer, y * SIZE * 4, SIZE * 4).copy(raw, y * (SIZE * 4 + 1) + 1);
}

const png = Buffer.concat([
  Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
  chunk("IHDR", ihdr),
  chunk("IDAT", deflateSync(raw, { level: 9 })),
  chunk("IEND", Buffer.alloc(0)),
]);

writeFileSync("app-icon.png", png);
console.log("wrote app-icon.png", png.length, "bytes");
