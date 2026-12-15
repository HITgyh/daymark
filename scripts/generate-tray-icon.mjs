// Generates the macOS menu bar (template) tray icons for Daymark.
// Template images are black glyphs with an alpha channel; macOS recolors them
// automatically for light and dark menu bars.
// Pure Node.js: no image dependencies. Usage: node scripts/generate-tray-icon.mjs
import { deflateSync } from "node:zlib";
import { writeFileSync } from "node:fs";

const SS = 4; // supersampling factor for anti-aliased edges
const CAPSULE_WIDTH = 0.16; // stroke thickness as a fraction of the canvas

function clamp01(value) {
  return Math.min(1, Math.max(0, value));
}

function distanceToSegment(px, py, x1, y1, x2, y2) {
  const vx = x2 - x1;
  const vy = y2 - y1;
  const wx = px - x1;
  const wy = py - y1;
  const len2 = vx * vx + vy * vy;
  const t = len2 === 0 ? 0 : clamp01((wx * vx + wy * vy) / len2);
  return Math.hypot(px - (x1 + vx * t), py - (y1 + vy * t));
}

function capsuleCoverage(px, py, a, b, width) {
  return distanceToSegment(px, py, a[0], a[1], b[0], b[1]) <= width / 2;
}

function renderIcon(size) {
  const out = new Uint8Array(size * size * 4);

  // Check mark geometry in normalized coordinates, matching the app icon's
  // check mark proportions with a little padding for the menu bar.
  const a = [0.14, 0.52];
  const b = [0.39, 0.75];
  const c = [0.86, 0.25];

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      let covered = 0;
      for (let sy = 0; sy < SS; sy++) {
        for (let sx = 0; sx < SS; sx++) {
          const px = (x + (sx + 0.5) / SS) / size;
          const py = (y + (sy + 0.5) / SS) / size;
          if (
            capsuleCoverage(px, py, a, b, CAPSULE_WIDTH) ||
            capsuleCoverage(px, py, b, c, CAPSULE_WIDTH)
          ) {
            covered++;
          }
        }
      }
      const i = (y * size + x) * 4;
      // Black glyph; only alpha matters for a template image.
      out[i] = 0;
      out[i + 1] = 0;
      out[i + 2] = 0;
      out[i + 3] = Math.round((covered / (SS * SS)) * 255);
    }
  }
  return out;
}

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

function encodePng(size, pixels) {
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0);
  ihdr.writeUInt32BE(size, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // color type RGBA
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;

  const raw = Buffer.alloc((size * 4 + 1) * size);
  for (let y = 0; y < size; y++) {
    raw[y * (size * 4 + 1)] = 0; // filter: none
    Buffer.from(pixels.buffer, y * size * 4, size * 4).copy(
      raw,
      y * (size * 4 + 1) + 1,
    );
  }

  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk("IHDR", ihdr),
    chunk("IDAT", deflateSync(raw, { level: 9 })),
    chunk("IEND", Buffer.alloc(0)),
  ]);
}

for (const { file, size } of [
  { file: "src-tauri/icons/tray-template.png", size: 22 },
  { file: "src-tauri/icons/tray-template@2x.png", size: 44 },
]) {
  const png = encodePng(size, renderIcon(size));
  writeFileSync(file, png);
  console.log(`wrote ${file} (${size}x${size}, ${png.length} bytes)`);
}
